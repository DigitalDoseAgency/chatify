# 0005. Nodemailer and Gmail SMTP for Outbound Admin Notifications

We decided to use Nodemailer configured with Gmail SMTP and a Google App Password for outbound email dispatch (plan expiry alerts, ticket notifications, and admin alerts), rather than integrating a third-party paid transactional email provider (such as Resend or Postmark).

## Context
The WhatsApp SaaS Portal requires notification capabilities for subscription plan expiry warnings, support ticket updates, and direct administrative alerts to tenants. While dedicated transactional email APIs (e.g., Resend, Postmark, AWS SES) provide managed IP pools and webhook-driven deliverability metrics, they introduce monthly recurring subscription tiers, external SDK dependencies, and DNS verification overhead that exceed current operational scale requirements.

## Decision
1. Implement a lightweight **System Mailer** in [lib/email/mailer.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/email/mailer.ts) using `nodemailer` backed by Gmail SMTP (`smtp.gmail.com`, port 465 SSL or 587 STARTTLS) and authenticated via environment variables (`GMAIL_USER` and `GMAIL_APP_PASSWORD`).
2. Maintain clean, pre-rendered responsive HTML email templates in codebase modules with consistent branding, typography, and portal action links, avoiding external template engines or database-backed template tables.
3. Keep notifications strictly one-way (`Reply-To` directed to business support address or portal dashboard links), directing customers to review and respond to tickets directly inside the web application.
4. Record every outbound email attempt in a lightweight `email_logs` table for administrative delivery auditing and troubleshooting, accessible via the dedicated `app/admin/email-logs` dashboard route.
5. Dispatch emails synchronously via direct `nodemailer.sendMail()` invocations, avoiding separate worker queue layers for mail dispatch.
6. Schedule the daily Plan Expiry Monitor as a repeatable BullMQ cron job inside [scripts/worker.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/scripts/worker.ts), running once daily to evaluate 3-day, 1-day, and expiration milestones against `email_logs`.
7. Provide manual email alert triggers with pre-configured milestone templates directly inside the Subscriptions management surface ([components/admin/AdminSubscriptionsView.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/admin/AdminSubscriptionsView.tsx)).

## Consequences
- Eliminates external SaaS subscription costs and simplifies developer setup.
- Direct sending keeps execution straightforward without additional queue workers, though calls will await Gmail SMTP responses.
- Gmail SMTP daily sending limits (500 recipients/day for standard Gmail accounts, 2,000/day for Google Workspace) must be respected; high-volume marketing broadcasts cannot use this channel.
- Requires generating and securely storing a 16-character Google App Password with 2-Step Verification enabled on the sender Google account.
- The mailer abstraction preserves a clean interface so transport can be migrated to Amazon SES, Postmark, or Resend in the future if volume dictates.
