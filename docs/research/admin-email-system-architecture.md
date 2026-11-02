# B2B SaaS Admin Email Infrastructure: Industry Research & Technical Architecture

**Target System:** WhatsApp SaaS Portal (Next.js 16 App Router, PostgreSQL, Drizzle ORM, BullMQ, Redis, Tailwind CSS)  
**Primary Sources:** Official Stripe Billing Documentation & Dunning Architecture, Zendesk & Intercom Email Threading Specs (RFC 2822/5322), Postmark Message Streams & Deliverability Guidelines, Google & Yahoo 2024–2026 Sender Requirements (RFC 8058), Resend / React Email Specs, and AWS SES Operational Guides.  
**Target File Location:** `docs/research/admin-email-system-architecture.md`  
**Status:** Comprehensive Technical Research & System Design Specification  

---

## Executive Summary

To scale the WhatsApp SaaS Portal into an enterprise-grade communications platform, administrative operators and automated systems require a unified, resilient **Email Orchestration Subsystem**.

In production B2B SaaS applications, email is not a single feature—it is divided into **three fundamentally distinct operational pillars**:

1. **Subscription & Billing Automation (Financial / Transactional):** Invoices, receipts, failed payment alerts (dunning sequences), trial expiration warnings, mandatory pre-debit notices (RBI e-mandate / SEPA regulations), and card expiry alerts.
2. **Support Ticket & Helpdesk Messaging (Conversational / Threaded):** Inbound reply-by-email parsing, outbound agent replies, assignment alerts, ticket status updates, internal vs. public comment safety walls, and CSAT customer satisfaction surveys.
3. **Administrative Broadcast & Ad-hoc Communications (Operational / Governance):** Manual 1:1 emails to tenants, system downtime and maintenance announcements, security incidents (2FA resets, suspicious logins), terms-of-service updates, and account suspension or reactivation notices.

Failing to properly architect this subsystem results in severe business consequences: transactional receipts landing in spam due to low-reputation marketing blasts, customer support email reply loops ("storming"), and compliance penalties under anti-spam regulations (CAN-SPAM, GDPR, Google/Yahoo bulk sender mandates).

This document analyzes how industry leaders (**Stripe, Zendesk, Intercom, Postmark, Linear, and Resend**) structure, queue, thread, deliver, and administratively manage outbound email, culminating in a concrete, production-ready implementation plan tailored for this repository's PostgreSQL, Drizzle ORM, BullMQ, and Next.js 16 architecture.

---

## 1. Industry Benchmarking: How Top Platforms Architect Email

### 1.1 Stripe & Chargebee: Subscription & Dunning Email Architecture

* **Primary Sources:** [Stripe Billing Documentation](https://stripe.com/docs/billing), [Stripe Smart Retries & Revenue Recovery](https://stripe.com/docs/billing/revenue-recovery), [Chargebee Dunning Management](https://www.chargebee.com/docs/2.0/dunning_management.html).

#### Key Architectural Patterns:
1. **Event-Driven Automated Triggers:**
   * `invoice.created` / `invoice.finalized`: Dispatches invoice PDF and a secure payment link if payment is pending.
   * `invoice.payment_succeeded`: Sends tax-compliant receipt with PDF attachment and breakdown of platform base fee vs. metered WhatsApp usage.
   * `invoice.payment_failed`: Initiates the **Dunning Sequence**. Rather than an immediate hard stop, industry standard grants a **3 to 14-day grace period** (in our system, 7 days is configured in `subscriptions.dunningGracePeriodEndsAt`).
   * `customer.subscription.trial_will_end`: Dispatched 3 days prior to trial expiration warning that card authorization or payment will occur.
   * `subscription.renewing_soon`: Required by banking regulators (such as RBI 24–48h e-mandate pre-debit notifications in India).

2. **Dunning Retries & Smart Links:**
   * Top platforms execute a cadence of 4 automated dunning notices: **Day 1 (Immediate notification), Day 3 (Gentle reminder), Day 5 (Urgent warning), and Day 7 (Final notice prior to account suspension)**.
   * Every dunning email contains an ephemeral, single-click authentication link (`hosted_invoice_url` or authenticated customer portal session) allowing the user to update their card or retry payment without logging into complex dashboards.

3. **Admin Dashboard Controls:**
   * Admins have dedicated UI actions on subscription and invoice inspection panels:
     * **"Resend Invoice / Receipt"**: Triggers immediate synchronous re-dispatch to customer's billing email or a secondary address.
     * **"Send Payment Reminder"**: Manually triggers a dunning alert with a personalized note from the admin.
     * **"Send Custom Billing Notice"**: Used for disputed charges, enterprise wire-transfer instructions, or refund acknowledgments.

---

### 1.2 Zendesk, Intercom & Linear: Support Ticket Threading & Reply-by-Email

* **Primary Sources:** [Zendesk Email Architecture & Threading](https://support.zendesk.com), [RFC 5322 Internet Message Format](https://datatracker.ietf.org/doc/html/rfc5322), [RFC 2822 Message-ID Specifications](https://datatracker.ietf.org/doc/html/rfc2822).

#### Key Architectural Patterns:
1. **Standard RFC Header Threading (The Primary Layer):**
   * Every outbound email generated for a ticket is tagged with three critical internet message headers:
     * `Message-ID`: Globally unique identifier generated by the platform (e.g., `<ticket-{id}-msg-{seq}@mail.domain.com>`).
     * `In-Reply-To`: Contains the `Message-ID` of the immediate previous message in the ticket chain.
     * `References`: Space-separated list of all preceding `Message-ID`s in chronological order.
   * When an end-user clicks "Reply" in Gmail, Outlook, or Apple Mail, the mail client automatically sets `In-Reply-To` and `References`. Upon receiving the inbound reply via inbound webhook (e.g., SendGrid Inbound Parse, Postmark Inbound, or AWS SES Inbound), the backend looks up the referenced `Message-ID` in the database and automatically binds the reply to the exact ticket.

2. **Secondary Redundancy & Delimiters (Header Stripping Protection):**
   * Corporate email proxies or web clients frequently strip headers when users forward or reply. Zendesk and Linear employ two fail-safes:
     * **Body Delimiter Lines:** Outbound emails place a standardized header:  
       `##- Please type your reply above this line -##`  
       followed by an encrypted or hashed tracking token `[#TCK-2026-AB12:auth_hash]`.
     * **Sub-Address / Plus-Addressing:** Outbound notification sets `Reply-To: support+tck_AB12_verifytoken@mail.domain.com`. Even if the message body and headers are scrambled, the inbound mail routing engine inspects the recipient address alias and maps it directly to Ticket `#TCK-2026-AB12`.

3. **Strict Separation of Internal Notes vs. Public Replies:**
   * In Zendesk and Intercom, the agent UI has a strict, colored state toggle:
     * **Public Reply (Yellow/White):** Delivered immediately to the user via email and displayed in their portal.
     * **Internal Note (Pale Gold/Amber):** Persisted in database for admin/staff view only; **never dispatched via email** and excluded from customer portals.
   * Accidentally emailing internal diagnostic notes, customer credit ratings, or API tokens to the client is catastrophic. This must be enforced at both the UI layer (visual distinction) and database/action layer.

4. **Loop & Storm Prevention:**
   * When an automated system (vacation out-of-office autoreply, bounce daemon, or another ticketing system) replies, it can trigger an infinite email loop.
   * Top systems parse incoming headers before dispatching an automated "Ticket Created" acknowledgment:
     * Ignore if `Auto-Submitted` contains `auto-generated` or `auto-replied`.
     * Ignore if `Precedence` is `bulk`, `junk`, or `list`.
     * Ignore if `X-Autoreply` or `X-Autorespond` is set.
     * Rate-limit auto-acknowledgments to 1 per user per 10 minutes.

---

### 1.3 Postmark & Resend: Delivery Streams, Deliverability & Google/Yahoo Mandates

* **Primary Sources:** [Postmark Message Streams Documentation](https://postmarkapp.com/why/message-streams), [Google & Yahoo 2024 Bulk Sender Guidelines](https://blog.google/products/workspace/new-email-features-to-protect-you-from-spam/), [RFC 8058 One-Click Unsubscribe](https://datatracker.ietf.org/doc/html/rfc8058).

#### Key Architectural Patterns:
1. **Message Stream Isolation (Transactional vs. Broadcast):**
   * **Rule 1 of Deliverability:** Never mix billing receipts or ticket replies with bulk system announcements.
   * Postmark and Resend enforce separate IP pools and domain reputations:
     * **Transactional Pool:** High priority, near-zero spam complaints, strict deliverability SLA (<3s delivery). Used for: password reset, ticket notification, invoice receipt, payment failed.
     * **Broadcast / Marketing Pool:** Slower pacing, handles unsubscriptions, accepts marketing bounce risks. Used for: product newsletters, scheduled downtime alerts, bulk feature announcements.
   * If an admin broadcasts an announcement to 5,000 users and 20 users mark it as spam, using a shared channel will cause subsequent password resets and invoice receipts to be routed directly to the Spam folder by Gmail and Microsoft Defender.

2. **Authentication Standards (Mandatory in 2024–2026):**
   * **SPF (Sender Policy Framework):** Authorizes sending servers via DNS TXT.
   * **DKIM (DomainKeys Identified Mail):** 2048-bit cryptographic signature verifying email integrity.
   * **DMARC (Domain-based Message Authentication, Reporting, and Conformance):** Strict policy (`p=quarantine` or `p=reject`) with `rua` reporting.
   * **Google/Yahoo Bulk Sender Requirements:** Spam rate must stay **under 0.1%** and **never exceed 0.3%**. All non-transactional emails must support **RFC 8058 1-click List-Unsubscribe** headers (`List-Unsubscribe: <https://...>, <mailto:...>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`).

3. **Real-time Webhook Ingestion & Suppression Lists:**
   * When an email hard bounces (invalid address, domain does not exist) or triggers a spam complaint, the provider sends a webhook (`Bounce` or `SpamComplaint`).
   * The application must store the address in an `email_suppressions` table.
   * **Pre-flight Check:** Prior to enqueueing or dispatching any email, the engine checks `email_suppressions`. If the recipient is suppressed, the send is cancelled immediately with status `suppressed` to protect the domain's reputation.

---

### 1.4 Intercom, HubSpot & Slack: Admin Broadcast & Ad-hoc Email Workflows

* **Primary Sources:** [Intercom Series & Outbound Architecture](https://www.intercom.com/help), [HubSpot Marketing & Transactional Email API](https://developers.hubspot.com/).

#### Key Architectural Patterns:
1. **Decoupled Architecture: Shell Layout vs. Payload Content:**
   * Top applications maintain a clean separation between:
     * **The Structural Shell (Template):** Corporate header logo, typography, responsive card container, footer address, and unsubscribe tokens.
     * **The Dynamic Payload (Body Content):** The message composed by the administrator, which supports rich formatting, call-to-action buttons, and dynamic variables.
2. **Variable Interpolation Engine:**
   * Admins compose templates using safe template tokens:
     * User context: `{{user.name}}`, `{{user.email}}`, `{{user.company}}`
     * Subscription context: `{{subscription.plan_name}}`, `{{subscription.amount}}`, `{{subscription.renewal_date}}`, `{{subscription.invoice_url}}`
     * Ticket context: `{{ticket.number}}`, `{{ticket.subject}}`, `{{ticket.status}}`, `{{ticket.url}}`
   * Variables must be evaluated with defensive fallbacks (e.g. `{{user.name | default: 'Valued Customer'}}`).
3. **Admin UI Safety Workflows:**
   * **Live Desktop / Mobile Preview:** Side-by-side rendering before dispatch.
   * **Send Test Email Modal:** One-click send to the logged-in admin's personal inbox to inspect formatting in real email clients.
   * **Audience Filtering & Dry Run:** For broadcast emails, showing a preview count (e.g. *"This announcement will reach 142 Active Tenants"*).
   * **Audit Log & Traceability:** Every email sent records `admin_id`, timestamp, template slug, recipient, and provider message ID.

---

## 2. Comparative Synthesis: Top Industry Solutions vs. Our Stack

| Capability | Zendesk | Stripe Billing | Intercom | Recommended for WhatsApp Portal |
| :--- | :--- | :--- | :--- | :--- |
| **Email Provider / Transport** | Proprietary MTA clusters | Amazon SES & Internal MTAs | SendGrid / AWS SES | **Resend (Primary) with Postmark / AWS SES / SMTP fallback** |
| **Template Engine** | Liquid Templates + HTML | Static React Email + MJML | Visual Canvas + Liquid | **React Email (TSX components) + Handlebars / Variable String Parser** |
| **Queueing Mechanism** | Distributed Kafka / Delayed Workers | Asynchronous Event Pipeline | Microservice Task Queues | **BullMQ on Redis (Priority Queues: Transactional vs. Bulk)** |
| **Threading Logic** | Message-ID + Body Token + Plus Addressing | Single-direction notifications | Intercom Conversation ID in Reply-To | **Message-ID + References + Plus-Address Sub-alias fallback** |
| **Dunning Automation** | N/A (Integrated with Zuora/Stripe) | 4-step smart retry + Customer Portal link | In-app push + Email series | **BullMQ billing worker trigger + 4-step email cadence** |
| **Unsubscribe Handling** | Ticket CC opt-out | Portal preferences | Granular topic subscription centers | **RFC 8058 1-Click Header + Email Suppression Table** |
| **Audit & Delivery Trail** | Comprehensive Ticket Audit Events | Invoice & Customer Event Logs | Message Delivery Log & Analytics | **`email_logs` table + Admin Delivery Status Explorer** |

---

## 3. Finite State Machine & Delivery Lifecycle

A production email engine cannot simply fire an unmonitored API request. It must track the delivery lifecycle deterministically through database state transitions backed by webhook reconciliation.

### 3.1 Email Dispatch State Diagram

```mermaid
stateDiagram-v2
    [*] --> Draft: Admin drafts / System triggers
    Draft --> Pending: Enqueued in BullMQ
    Pending --> Suppressed: Pre-flight check (Recipient in email_suppressions)
    Suppressed --> [*]

    Pending --> Sending: Worker dequeues & formats
    Sending --> Failed: Provider API error (Rate limit / Invalid Auth)
    Failed --> Pending: Retry with exponential backoff (Max 3)
    Failed --> PermanentlyFailed: Max retries exceeded
    PermanentlyFailed --> [*]

    Sending --> Sent: Provider accepted (200 OK + Message-ID)
    
    Sent --> Delivered: Webhook: delivered
    Sent --> SoftBounced: Webhook: soft_bounce (Mailbox full / Greylist)
    SoftBounced --> Pending: Retry delayed by 4 hours
    
    Sent --> HardBounced: Webhook: hard_bounce (Invalid recipient)
    HardBounced --> Suppressed: Add to email_suppressions
    
    Sent --> Complained: Webhook: spam_complaint
    Complained --> Suppressed: Add to email_suppressions
    
    Delivered --> Opened: Tracking pixel loaded (optional)
    Delivered --> Clicked: Tracking redirect triggered (optional)
    Delivered --> [*]
```

### 3.2 State Definitions

* **`pending`**: Email job persisted in PostgreSQL and pushed to BullMQ Redis queue.
* **`suppressed`**: Send blocked prior to network call because the email address is listed on the suppression registry (hard bounce, spam report, or user unsubscribe).
* **`sending`**: Job currently being processed by the worker; payload compiled and sent to provider API.
* **`sent`**: Successfully handed off to the provider MTA (provider returns a unique Message ID).
* **`delivered`**: Destination mail server acknowledged receipt (via webhook).
* **`soft_bounced`**: Transient delivery failure (mailbox full, DNS timeout). Eligible for retry.
* **`hard_bounced`**: Permanent delivery failure (no such mailbox). Address immediately added to `email_suppressions`.
* **`complained`**: Recipient clicked "Mark as Spam". Recipient immediately added to `email_suppressions`.
* **`failed`**: Application or API configuration failure.

---

## 4. Technical Architecture for WhatsApp Portal

### 4.1 System Topology

```mermaid
graph TD
    subgraph Trigger Sources
        A1[Billing Worker / BullMQ<br/>payment.failed, invoice.paid]
        A2[Admin Ticket View<br/>Agent Reply, Status Change]
        A3[Admin Subscription View<br/>Resend Invoice, Payment Reminder]
        A4[Admin Users / Broadcast<br/>Ad-hoc Mail, System Announcement]
    end

    subgraph Core Email Subsystem
        B[Email Dispatcher Service<br/>lib/email/dispatcher.ts]
        C[(PostgreSQL Database<br/>email_templates, email_logs,<br/>email_suppressions, email_settings)]
        D[Priority BullMQ Queue<br/>high: transactional, low: broadcast]
        E[BullMQ Email Worker<br/>scripts/email-worker.ts]
    end

    subgraph Template & Rendering Engine
        F[React Email Components<br/>components/emails/*]
        G[Variable Interpolation & HTML Inlining]
    end

    subgraph Delivery & Provider Gateway
        H{Active Provider Adapter}
        H1[Resend API]
        H2[Postmark API]
        H3[AWS SES / SMTP]
    end

    subgraph Feedback & Inbound Webhooks
        I[API Webhook Route<br/>app/api/webhooks/email/route.ts]
    end

    A1 -->|Enqueue| B
    A2 -->|Enqueue| B
    A3 -->|Enqueue| B
    A4 -->|Enqueue| B

    B -->|Check Suppression| C
    B -->|Create Log 'pending'| C
    B -->|Push Job| D

    D --> E
    E --> F
    F --> G
    G --> H
    H --> H1
    H --> H2
    H --> H3

    H1 -.->|Webhook: Delivered, Bounced, Complained| I
    H2 -.->|Webhook: Delivered, Bounced, Complained| I
    I -->|Update Status & Append Suppression| C
```

---

### 4.2 Database Schema Specification (Drizzle ORM)

The following schema provides complete data modeling for templates, logs, suppressions, and settings. It should be added to `lib/db/schema/emails.ts` and exported in `lib/db/schema/index.ts`.

```typescript
import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  boolean,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export type EmailDeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "delivered"
  | "soft_bounced"
  | "hard_bounced"
  | "complained"
  | "suppressed"
  | "failed";

export type EmailCategory =
  | "billing"          // Invoices, payment failed, renewals, receipts
  | "ticket"           // Ticket updates, agent replies, resolution notices
  | "administrative"   // Password resets, 2FA, security notices
  | "broadcast"        // Downtime notices, feature updates, policy changes
  | "adhoc";           // Direct 1:1 message sent by admin from UI

export type EmailProviderType = "resend" | "postmark" | "smtp" | "ses";

/**
 * 1. Email Templates Table
 * Stores customizable email templates with dynamic variable definitions.
 */
export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 100 }).notNull().unique(), // e.g. 'invoice-receipt', 'ticket-reply', 'dunning-warning'
    name: varchar("name", { length: 255 }).notNull(),
    category: varchar("category", { length: 50 }).$type<EmailCategory>().notNull(),
    subjectTemplate: varchar("subject_template", { length: 255 }).notNull(), // e.g. "Payment Receipt: Invoice #{{invoice.number}}"
    bodyHtml: text("body_html").notNull(),
    bodyText: text("body_text"),
    
    // JSON schema or list of supported tokens: e.g. ["user.name", "invoice.amount", "invoice.pdf_url"]
    supportedVariables: jsonb("supported_variables").$type<string[]>().default([]).notNull(),
    
    isActive: boolean("is_active").default(true).notNull(),
    isSystem: boolean("is_system").default(false).notNull(), // System templates cannot be deleted, only edited

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
  },
  (table) => [
    index("email_templates_category_idx").on(table.category),
    uniqueIndex("email_templates_slug_idx").on(table.slug),
  ]
);

/**
 * 2. Email Delivery Logs Table
 * Comprehensive audit trail of every email initiated, queued, and dispatched.
 */
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    
    // Target Recipient
    recipientEmail: varchar("recipient_email", { length: 255 }).notNull(),
    recipientUserId: uuid("recipient_user_id").references(() => users.id, { onDelete: "set null" }),
    
    // Initiator (nullable if triggered by automated system/cron)
    senderAdminId: uuid("sender_admin_id").references(() => users.id, { onDelete: "set null" }),

    category: varchar("category", { length: 50 }).$type<EmailCategory>().notNull(),
    templateSlug: varchar("template_slug", { length: 100 }),
    
    subject: varchar("subject", { length: 255 }).notNull(),
    renderedHtml: text("rendered_html"),
    
    // Status & Delivery Tracking
    status: varchar("status", { length: 50 }).$type<EmailDeliveryStatus>().default("pending").notNull(),
    
    // RFC 2822 / 5322 Threading References
    messageId: varchar("message_id", { length: 255 }),        // Outbound Message-ID header
    inReplyTo: varchar("in_reply_to", { length: 255 }),        // Immediate parent Message-ID
    references: text("references"),                            // References chain
    
    // Provider Metadata
    provider: varchar("provider", { length: 50 }).$type<EmailProviderType>().default("resend").notNull(),
    providerMessageId: varchar("provider_message_id", { length: 255 }), // ID returned by Resend/Postmark/SendGrid
    
    attemptCount: integer("attempt_count").default(0).notNull(),
    errorMessage: text("error_message"),
    
    // Contextual references (e.g. { ticketId: '...', invoiceId: '...', subscriptionId: '...' })
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),

    sentAt: timestamp("sent_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    bouncedAt: timestamp("bounced_at", { withTimezone: true }),
    
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
  },
  (table) => [
    index("email_logs_recipient_idx").on(table.recipientEmail),
    index("email_logs_status_idx").on(table.status),
    index("email_logs_category_idx").on(table.category),
    index("email_logs_provider_msg_idx").on(table.providerMessageId),
    index("email_logs_created_at_idx").on(table.createdAt),
    index("email_logs_message_id_idx").on(table.messageId),
  ]
);

/**
 * 3. Email Suppressions Table
 * Prevents reputational damage by blocking sends to hard-bounced or unsubscribed addresses.
 */
export const emailSuppressions = pgTable(
  "email_suppressions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    reason: varchar("reason", { length: 50 }).notNull(), // 'hard_bounce', 'spam_complaint', 'manual_suppression', 'unsubscribed'
    source: varchar("source", { length: 100 }),          // e.g. 'resend_webhook', 'admin_ui', 'one_click_unsubscribe'
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("email_suppressions_email_idx").on(table.email),
    index("email_suppressions_reason_idx").on(table.reason),
  ]
);

/**
 * 4. Email Settings / Configurations Table
 * Centralizes SMTP credentials, sender profiles, and delivery configurations.
 */
export const emailSettings = pgTable(
  "email_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    defaultProvider: varchar("default_provider", { length: 50 }).$type<EmailProviderType>().default("resend").notNull(),
    
    // Sender Identities
    fromName: varchar("from_name", { length: 100 }).default("WhatsApp Portal").notNull(),
    fromEmail: varchar("from_email", { length: 255 }).notNull(), // e.g. "notifications@yourdomain.com"
    replyToEmail: varchar("reply_to_email", { length: 255 }),    // e.g. "support@yourdomain.com"
    
    // Billing Dedicated Sender (Reputation separation)
    billingFromEmail: varchar("billing_from_email", { length: 255 }), // e.g. "billing@yourdomain.com"
    
    // Ticketing Inbound Domain
    ticketInboundDomain: varchar("ticket_inbound_domain", { length: 255 }), // e.g. "tickets.yourdomain.com"

    // Sensitive Configuration Tokens (Encrypted or managed via environment variables)
    resendApiKey: text("resend_api_key"),
    postmarkServerToken: text("postmark_server_token"),
    
    // SMTP Fallback
    smtpHost: varchar("smtp_host", { length: 255 }),
    smtpPort: integer("smtp_port").default(587),
    smtpUser: varchar("smtp_user", { length: 255 }),
    smtpPassword: text("smtp_password"),
    smtpSecure: boolean("smtp_secure").default(true),

    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
  }
);
```

---

## 5. Primary Use Cases & Concrete Implementation Specs

### 5.1 Use Case 1: Subscription & Billing Management

#### Event Triggers & Cadence

```mermaid
sequenceDiagram
    autonumber
    participant Razorpay/Gateway as Payment Gateway
    participant Worker as BullMQ Billing Worker
    participant DB as PostgreSQL (Subscriptions & Invoices)
    participant EmailQueue as BullMQ Email Queue
    participant Resend as Resend / Postmark
    participant Customer as Customer Mailbox

    Razorpay/Gateway->>Worker: Webhook: payment.failed
    Worker->>DB: Update subscription status = 'past_due'
    Worker->>DB: Calculate dunningGracePeriodEndsAt (Now + 7 Days)
    Worker->>EmailQueue: Enqueue Job: 'dunning-payment-failed'
    EmailQueue->>Resend: Send Dunning Email with 1-Click Update Link
    Resend->>Customer: Delivers "Urgent: Payment Failed for WhatsApp Portal"
    
    Note over Customer,Worker: If unaddressed for 3 days:
    Worker->>EmailQueue: Enqueue Job: 'dunning-reminder-2'
    EmailQueue->>Resend: Send 2nd Dunning Warning
    Resend->>Customer: Delivers "Action Required: Subscription Suspends in 4 Days"
```

#### Templates & Content Requirements:
1. **Invoice & Payment Receipt (`billing-receipt`):**
   * *Subject:* `Receipt for Your WhatsApp Portal Subscription (Invoice #{{invoice.number}})`
   * *Variables:* `{{user.name}}`, `{{invoice.number}}`, `{{invoice.amount}}`, `{{invoice.currency}}`, `{{plan.name}}`, `{{billing.period_start}}`, `{{billing.period_end}}`, `{{invoice.pdf_url}}`, `{{invoice.hosted_url}}`.
   * *Required Attachments:* Official PDF invoice with GST/Tax ID, line-item breakdown (Software plan + WhatsApp template usage credits).

2. **Dunning & Payment Failed Warning (`billing-payment-failed`):**
   * *Subject:* `[Action Required] Payment failed for your WhatsApp Portal account`
   * *Call to Action:* High-visibility button leading to `/billing` or direct payment gateway hosted portal.
   * *Grace Period Alert:* Explicitly states: *"Your WhatsApp broadcast automations and live chat will remain active until {{grace_period_end_date}}. Update your card details to prevent service interruption."*

3. **Advance Renewal / Pre-debit Notice (`billing-upcoming-renewal`):**
   * *Regulatory Mandate:* Required 24–48 hours prior to debit under Indian RBI e-mandate regulations.
   * *Subject:* `Notice of upcoming subscription renewal for WhatsApp Portal`
   * *Content:* Informs the user of the scheduled debit date, debit amount, card last 4 digits, and instructions to modify or cancel their plan.

---

### 5.2 Use Case 2: Support Ticket & Helpdesk Messaging

#### Outbound Agent Reply & Delimiter Architecture

When an admin or support agent types a reply in the Admin Ticket UI (`app/admin/tickets/[id]`):

```typescript
// Example RFC 2822 Email Headers generated for a Ticket Reply
const headers = {
  // Unique Message-ID for this specific reply
  "Message-ID": `<tck-${ticket.id}-msg-${message.id}@mail.whatsappportal.com>`,
  
  // In-Reply-To points to the last customer email Message-ID
  "In-Reply-To": lastCustomerMessage.messageId || `<tck-${ticket.id}-root@mail.whatsappportal.com>`,
  
  // References contains all prior email Message-IDs in the chain
  "References": previousMessageIds.join(" "),
  
  // Direct reply goes to ticket sub-address with validation hash
  "Reply-To": `support+tck_${ticket.ticketNumber}_${authHash}@mail.whatsappportal.com`,
};
```

#### Outbound Body Template Design:
```html
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
  <!-- Standardized Delimiter for Inbound Parsing -->
  <p style="color: #94a3b8; font-size: 11px; text-align: center; border-bottom: 1px dashed #cbd5e1; padding-bottom: 8px;">
    ##- Please type your reply above this line -##
  </p>

  <p>Hello <strong>{{user.name}}</strong>,</p>

  <div style="background-color: #f8fafc; border-left: 4px solid #2563eb; padding: 12px 16px; margin: 16px 0;">
    {{agent.reply_content}}
  </div>

  <p style="font-size: 13px; color: #64748b;">
    <strong>Ticket Ref:</strong> #{{ticket.ticketNumber}}<br/>
    <strong>Status:</strong> {{ticket.status}}<br/>
    <strong>Category:</strong> {{ticket.category}}
  </p>

  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />

  <p style="font-size: 12px; color: #94a3b8; text-align: center;">
    You can also view this ticket and reply directly in the <a href="{{ticket.portal_url}}" style="color: #2563eb;">Customer Portal</a>.
  </p>
</div>
```

#### Safety Wall: Preventing Internal Note Leaks
In `app/admin/tickets/_actions/send-ticket-reply.ts`:
```typescript
export async function submitTicketReply(ticketId: string, reply: string, isInternalNote: boolean) {
  // 1. Insert into database
  const [createdMessage] = await db.insert(ticketMessages).values({
    ticketId,
    senderId: session.userId,
    senderRole: "admin",
    message: reply,
    isInternalNote,
  }).returning();

  // 2. CRITICAL SAFETY GUARD: Never enqueue emails for internal notes!
  if (isInternalNote) {
    return { success: true, noteOnly: true };
  }

  // 3. Enqueue public reply email
  await emailQueue.add("send-ticket-reply", {
    ticketId,
    messageId: createdMessage.id,
  }, { priority: 1 }); // Highest priority
  
  return { success: true, noteOnly: false };
}
```

---

### 5.3 Use Case 3: Administrative Broadcast & Ad-hoc Communications

#### Scenarios & Controls
1. **Ad-hoc 1:1 Email to Specific Tenant (from `app/admin/users/[id]`):**
   * *Use Cases:* Custom onboarding help, manual contract negotiations, account security alerts, WhatsApp Business verification assistance.
   * *UI Component:* "Send Direct Email" modal with template selection, subject line, WYSIWYG/Markdown body editor, variable substitution preview, and "Send Test to Me" button.
2. **System Maintenance & Service Outages (Broadcast):**
   * *Use Cases:* Meta WhatsApp Cloud API maintenance, scheduled database upgrades, scheduled server migrations.
   * *Delivery Rule:* Enqueued with `priority: 3` (Low Priority) in BullMQ and throttled at 20 emails/second to prevent provider API rate-limiting or reputation spikes.
3. **Legal, Security & Terms of Service Updates:**
   * *Compliance Note:* Sent with `X-Entity-Ref-Type: Transactional` to override marketing unsubscribes, as regulatory terms updates are legally required communications.

---

## 6. Email Provider Selection Matrix

Selecting the right delivery transport is crucial for Next.js and BullMQ environments:

| Evaluation Criteria | Resend | Postmark | AWS SES | Nodemailer (Self-hosted SMTP) |
| :--- | :--- | :--- | :--- | :--- |
| **Developer Ergonomics** | **Outstanding** (First-party React Email support, TypeScript SDK) | Excellent (Clean REST API & Webhooks) | Complex (Requires AWS SDK, IAM permissions) | Low (Raw SMTP, manual socket & TLS configuration) |
| **Inbox Deliverability** | Excellent | **Best in Class** (Zero-tolerance spam reputation) | High (Requires dedicated IP & warmup) | Poor (Spam filters distrust custom host IPs) |
| **Message Stream Separation** | Yes (Domains/Projects) | **Native First-Class Concept** (Transactional vs Broadcast) | Manual Configuration (Configuration Sets) | None (Manual routing) |
| **Bounce Webhooks** | Yes (Signed JSON payloads) | **Yes (Detailed categorization)** | Yes (via SNS + SQS/Webhook) | None (Requires parsing bounce POP/IMAP inboxes) |
| **Pricing** | Free tier: 3,000/mo. Paid: $20 for 50,000/mo | Free tier: 100/mo. Paid: $15 for 10,000/mo | $0.10 per 1,000 emails (Cheapest at high volume) | Cost of VPS |
| **Recommended Verdict** | **Primary Choice for UI & React Email** | **Top Choice for Bulletproof Deliverability** | **Enterprise Scale Alternative (>500k/mo)** | **Development / Local Test Fallback Only** |

### Recommended Hybrid Strategy:
* **Production Engine:** Use **Resend** as the primary driver due to seamless native integration with React 19 / Next.js 16 (`@react-email/components`), clean TypeScript APIs, and automated domain DKIM setup.
* **Architecture Seam:** Wrap the sending logic in an abstraction layer (`EmailProviderAdapter` interface). If email volume exceeds 200,000/mo, swap to AWS SES or Postmark without changing application business logic.

---

## 7. Delivery Queueing & Concurrency Engine (BullMQ)

### 7.1 Queue Priority Tiers
Emails cannot be treated equally in the Redis queue:

```typescript
// bullmq/email-queue.ts
export const EMAIL_QUEUE_NAME = "email-dispatch";

export enum EmailPriority {
  CRITICAL = 1,     // 2FA codes, password resets, ticket agent replies (< 3s target)
  TRANSACTIONAL = 2, // Invoice receipts, dunning payment failure alerts (< 30s target)
  BATCH_MARKETING = 3 // System announcements, feature broadcasts, digest summaries
}
```

### 7.2 Worker Implementation Pattern

```typescript
// bullmq/email-worker.ts
import { Worker, type Job } from "bullmq";
import { getRedisConfig } from "./redis";
import { EMAIL_QUEUE_NAME, type EmailJobPayload } from "./email-queue";
import { db } from "@/lib/db";
import { emailLogs, emailSuppressions } from "@/lib/db/schema/emails";
import { eq } from "drizzle-orm";
import { sendViaResend } from "@/lib/email/adapters/resend";

export const emailWorker = new Worker<EmailJobPayload>(
  EMAIL_QUEUE_NAME,
  async (job: Job<EmailJobPayload>) => {
    const { logId, recipientEmail, subject, htmlContent, category } = job.data;

    // 1. Pre-flight Suppression Check
    const [suppressed] = await db
      .select()
      .from(emailSuppressions)
      .where(eq(emailSuppressions.email, recipientEmail))
      .limit(1);

    if (suppressed) {
      console.warn(`[EmailWorker] Recipient ${recipientEmail} is suppressed (${suppressed.reason}). Aborting send.`);
      await db
        .update(emailLogs)
        .set({ status: "suppressed", errorMessage: `Suppressed: ${suppressed.reason}` })
        .where(eq(emailLogs.id, logId));
      return { success: false, reason: "suppressed" };
    }

    // 2. Mark log as sending
    await db
      .update(emailLogs)
      .set({ status: "sending", attemptCount: job.attemptsMade + 1 })
      .where(eq(emailLogs.id, logId));

    try {
      // 3. Dispatch via Provider Adapter
      const result = await sendViaResend({
        to: recipientEmail,
        subject,
        html: htmlContent,
        category,
      });

      // 4. Update Log on Hand-off Success
      await db
        .update(emailLogs)
        .set({
          status: "sent",
          providerMessageId: result.providerMessageId,
          sentAt: new Date(),
        })
        .where(eq(emailLogs.id, logId));

      return { success: true, messageId: result.providerMessageId };
    } catch (error: any) {
      console.error(`[EmailWorker] Send failed for log ${logId}:`, error);

      const isFinalAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 3);

      await db
        .update(emailLogs)
        .set({
          status: isFinalAttempt ? "failed" : "pending",
          errorMessage: error?.message || "Unknown provider error",
        })
        .where(eq(emailLogs.id, logId));

      throw error; // Rethrow to let BullMQ trigger exponential backoff retry
    }
  },
  {
    connection: getRedisConfig(),
    concurrency: 10, // Max concurrent outbound HTTP requests
    limiter: {
      max: 50,       // Max 50 emails
      duration: 1000 // Per 1000ms (50/sec rate limit ceiling)
    }
  }
);
```

---

## 8. Webhook Ingestion & Bounce Reconciliation

Industry best practice requires an unauthenticated, HMAC-verified webhook endpoint to listen to provider events:

```mermaid
sequenceDiagram
    autonumber
    participant MailServer as Destination Mail Server (Gmail/Yahoo)
    participant Provider as Resend / Postmark
    participant WebhookRoute as /api/webhooks/email
    participant DB as PostgreSQL (email_logs & email_suppressions)

    MailServer->>Provider: 550 5.1.1 User Unknown (Hard Bounce)
    Provider->>WebhookRoute: HTTP POST /api/webhooks/email (Signed payload)
    
    Note over WebhookRoute: Verify Webhook Signature (Svix / Secret)
    WebhookRoute->>DB: Query email_logs by providerMessageId
    
    alt Event is 'email.bounced' (Hard)
        WebhookRoute->>DB: Update email_logs status = 'hard_bounced'
        WebhookRoute->>DB: Insert into email_suppressions (email, reason='hard_bounce')
    else Event is 'email.complained' (Spam)
        WebhookRoute->>DB: Update email_logs status = 'complained'
        WebhookRoute->>DB: Insert into email_suppressions (email, reason='spam_complaint')
    else Event is 'email.delivered'
        WebhookRoute->>DB: Update email_logs status = 'delivered', deliveredAt = Now()
    end

    WebhookRoute-->>Provider: 200 OK (Acknowledge)
```

---

## 9. Admin UI / UX Design Specifications

To empower administrators while maintaining security and consistency, the admin interface should implement four dedicated surfaces:

### 9.1 Contextual Quick-Send Modals (In Existing Admin Routes)

1. **In `app/admin/tickets/[id]` (Ticket Details):**
   * Rich reply box with toggle: `[ Public Email Reply ]` vs `[ Internal Private Note (Staff Only) ]`.
   * Live preview banner showing recipient name and email: *"Sending public reply to user@company.com"*.
   * Dropdown of standard macros/canned responses (e.g. "Request WhatsApp Screenshots", "WABA Verification Steps", "Escalated to Engineering").

2. **In `app/admin/subscriptions/[id]` (Subscription Details):**
   * Action buttons:
     * `[ Resend Invoice Receipt ]`: Opens modal confirming recipient billing email.
     * `[ Send Payment Warning ]`: Previews the 7-day dunning notice with dynamic payment link.
     * `[ Send Custom Billing Notice ]`: Free-form message modal wrapped in official billing shell.

3. **In `app/admin/users/[id]` (User Profile):**
   * Action button: `[ Send Direct Email ]`.
   * Template selector dropdown (`Account Suspension`, `Password Reset Link`, `Custom Notice`).
   * Rich editor for body with chip tags for dynamic variable insertion (`{{user.name}}`, `{{user.company}}`).

### 9.2 Dedicated Email Management Section (`app/admin/emails/*`)

1. **`app/admin/emails/logs` (Delivery Audit & Explorer):**
   * Filterable data table: Recipient, Category (Billing, Ticket, Ad-hoc, Broadcast), Subject, Status badge (`Delivered`, `Sent`, `Pending`, `Bounced`, `Suppressed`), Sent Timestamp.
   * Drawer / Slide-over modal on row click: Inspects rendered HTML preview, error trace, provider Message-ID, and an immediate **"Retry Send"** button.

2. **`app/admin/emails/templates` (Template Studio):**
   * List of all system and custom templates.
   * Split-screen editor: Code/HTML on the left, live desktop/mobile preview on the right.
   * Variable autocomplete chips (`{{user.name}}`, `{{invoice.amount}}`).
   * **"Send Test to My Inbox"** button: Sends the rendered template with dummy data to the current admin's email.

3. **`app/admin/emails/suppressions` (Suppression List Manager):**
   * Displays all suppressed emails, reason (`hard_bounce`, `spam_complaint`, `unsubscribe`), date added.
   * Action to manually add or remove an email (e.g., if a customer fixes their mailbox and requests unblocking).

4. **`app/admin/emails/settings` (Provider & Domain Settings):**
   * Provider selection (`Resend`, `Postmark`, `SMTP`).
   * API Key input and "Test Connection" button.
   * Sender identity configuration (`From Name`, `From Email`, `Reply-To`).
   * DNS verification status check (SPF, DKIM, DMARC badge).

---

## 10. Step-by-Step Implementation Roadmap

```mermaid
gantt
    title Admin Email System Implementation Plan
    dateFormat  YYYY-MM-DD
    section Phase 1: Database & Core Queue
    Drizzle Email Schema (logs, templates, suppressions) :p1_1, 2026-10-27, 2d
    Database Migrations & Seed Default Templates         :p1_2, after p1_1, 1d
    BullMQ Email Queue & Worker Setup                    :p1_3, after p1_2, 2d

    section Phase 2: Provider & Rendering
    Resend / Postmark Adapter & Transport Interface       :p2_1, after p1_3, 2d
    React Email Shell Templates (Billing, Ticket, Ad-hoc) :p2_2, after p2_1, 2d
    Webhook Route for Delivery & Bounce Ingestion        :p2_3, after p2_2, 2d

    section Phase 3: Domain Hooks
    Billing Worker Integration (Dunning & Invoices)      :p3_1, after p2_3, 2d
    Ticket Reply Integration (Public vs Internal Notes)  :p3_2, after p3_1, 2d

    section Phase 4: Admin UI
    Contextual Action Modals (Tickets, Subscriptions, Users) :p4_1, after p3_2, 3d
    Email Logs Explorer & Template Studio               :p4_2, after p4_1, 3d
    Verification, Testing & DMARC/SPF DNS Deployment    :p4_3, after p4_2, 2d
```

### Phase Breakdown

1. **Phase 1: Database & Queue Infrastructure**
   * Create `lib/db/schema/emails.ts` with `emailTemplates`, `emailLogs`, `emailSuppressions`, `emailSettings`.
   * Create migration script `scripts/migrate-email-schema.ts` and run it via Drizzle.
   * Seed standard system templates (Billing receipt, dunning payment failed, ticket customer reply, ticket resolved, administrative announcement).
   * Initialize BullMQ `email-queue.ts` and `email-worker.ts` with Redis connection pooling.

2. **Phase 2: Delivery Gateway & Template Engine**
   * Install dependencies: `resend` and `@react-email/components`.
   * Build `lib/email/dispatcher.ts` providing typed helper functions:
     * `sendTransactionalEmail(options)`
     * `sendTicketEmail(ticket, message, recipient)`
     * `sendBillingEmail(invoice, subscription, recipient)`
     * `sendAdhocAdminEmail(adminId, recipient, subject, body)`
   * Build base email layouts using React Email with branded headers and responsive cards.
   * Implement webhook handler in `app/api/webhooks/email/route.ts` with Svix signature validation.

3. **Phase 3: Domain Workflow Integration**
   * Wire `bullmq/billing-worker.ts`: dispatch `billing-receipt` on `subscription.charged`, and dispatch `billing-payment-failed` on `payment.failed`.
   * Wire `app/admin/tickets`: update reply action to enqueue outbound email for public responses while suppressing internal staff notes.

4. **Phase 4: Admin Management Interface**
   * Build reusable modal component `components/admin/emails/SendEmailModal.tsx`.
   * Mount quick-send triggers in `app/admin/users`, `app/admin/subscriptions`, and `app/admin/tickets`.
   * Build audit log explorer in `app/admin/emails/logs` with real-time status badges and delivery logs.
   * Deploy DNS records (`v=spf1 include:... ~all`, DKIM CNAMEs, `v=DMARC1; p=quarantine`).

---

## 11. Conclusion & Recommendations

Adding an administrative email system to the WhatsApp SaaS Portal transforms customer operations from manual, error-prone messaging into a synchronized, auditable communication engine.

By adhering to top industry standards:
1. **Separating Transactional from Broadcast streams** to protect critical billing and ticket delivery from being blacklisted.
2. **Standardizing RFC 2822 email threading and sub-addressing** to enable seamless two-way customer communication without lost tickets.
3. **Automating 4-stage dunning retries** to recover subscription revenue before accounts enter delinquency.
4. **Enforcing hard suppression lists** to satisfy Google and Yahoo 2024–2026 bulk sender regulations and keep domain spam rates below 0.1%.

This architecture integrates cleanly into this repository's Next.js 16, PostgreSQL (Drizzle ORM), BullMQ, and Redis foundation.
