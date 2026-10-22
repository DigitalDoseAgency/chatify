import { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy - Chatify WhatsApp Cloud API SaaS Portal",
  description:
    "Privacy Policy, Meta WhatsApp Cloud API compliance standards, data protection roles, security controls, and Meta user data deletion instructions for Chatify.",
};

export default async function PrivacyPolicyPage() {
  const user = await getCurrentUser();
  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Document Content */}
      <main className="flex-1 pt-28 pb-16 sm:pt-36 sm:pb-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-6">
            <Link href="/" className="hover:text-emerald-700 transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-semibold">Privacy Policy</span>
          </nav>

          {/* Document Header */}
          <header className="mb-8 pb-6 border-b border-slate-200">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">
              Privacy Policy
            </h1>
            <p className="text-sm text-slate-500">
              Last revised: September 15, 2026
            </p>
          </header>

          {/* Document Body */}
          <article className="text-slate-600 text-sm sm:text-base leading-relaxed space-y-8">
            {/* 1. Introduction */}
            <section id="introduction" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                1. Introduction
              </h2>
              <p>
                Chatify (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) provides a multi-tenant WhatsApp Business Cloud API and Meta Marketing SaaS portal. This Privacy Policy explains how we collect, use, disclose, and safeguard your personal information when you access or use our platform, including our web dashboard, messaging services, API integrations, and related tools.
              </p>
              <p>
                By accessing or using Chatify, you acknowledge that you have read, understood, and agree to the practices described in this Privacy Policy.
              </p>
            </section>

            <hr className="border-slate-200" />

            {/* 2. Roles and Responsibilities */}
            <section id="roles" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                2. Roles and Responsibilities
              </h2>
              <p>
                Under applicable data protection regulations (including the GDPR, CCPA, and Meta Developer Platform Terms):
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Business Tenant (Data Controller):</strong>{" "}
                  You, the business account holder, act as the Data Controller regarding customer contact lists, message content, and marketing campaigns you manage through the platform.
                </li>
                <li>
                  <strong className="text-slate-900">Chatify (Data Processor):</strong>{" "}
                  We act as the Data Processor, transmitting, queueing, and processing data on your behalf according to your instructions and Meta Cloud API protocols.
                </li>
                <li>
                  <strong className="text-slate-900">End Customer (Data Subject):</strong>{" "}
                  The individual recipients who receive messages or initiate conversations with business phone numbers via WhatsApp.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 3. Information We Collect */}
            <section id="data-collected" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                3. Information We Collect
              </h2>
              <p>
                We collect information that you provide directly to us, as well as data received automatically through our integrations:
              </p>

              <div className="space-y-4 pt-1">
                <div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    A. Account &amp; Identity Information
                  </h3>
                  <p>
                    When you register for Chatify, we collect your business name, account holder email address, username, role designations, and cryptographically hashed passwords. We do not store raw, unencrypted passwords.
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    B. Meta WhatsApp Cloud API Credentials
                  </h3>
                  <p>
                    To enable messaging functionality, you configure Meta credentials, including your WhatsApp Business Account ID (WABA ID), Phone Number ID, Meta System User permanent access tokens, Facebook Page ID, Ad Account ID, and Meta Dataset (Pixel) ID. All access tokens are securely stored and encrypted at rest.
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    C. Audience Contacts &amp; Recipient Directories
                  </h3>
                  <p>
                    Contacts uploaded by the business tenant, including standard E.164 phone numbers, contact names, business-defined tags, and demographic snapshots captured during marketing campaign dispatches for reporting and delivery verification.
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    D. Communication Content &amp; Media
                  </h3>
                  <p>
                    Inbound and outbound WhatsApp message content, message delivery receipts (sent, delivered, read, failed), WhatsApp Message IDs (<code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono">wamid</code>) for deduplication, and media files (images, documents, voice notes).
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    E. Advertising &amp; Referral Metadata
                  </h3>
                  <p>
                    Contextual referral payloads from Click to WhatsApp (CTWA) ads (such as source ID and headline) and server-to-server Conversions API (CAPI) events for ad attribution.
                  </p>
                </div>
              </div>
            </section>

            <hr className="border-slate-200" />

            {/* 4. How We Use Information */}
            <section id="how-we-use" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                4. How We Use Information
              </h2>
              <p>
                We process collected data exclusively for legitimate operational purposes:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  Facilitating two-way customer communication via Meta Graph API v26.0 endpoints.
                </li>
                <li>
                  Managing broadcast queues and message dispatch throttling through background worker processes.
                </li>
                <li>
                  Executing automated conversational flows and interactive messaging.
                </li>
                <li>
                  Attributing ad interactions and delivering conversion events via Meta Conversions API.
                </li>
                <li>
                  Maintaining system health, error telemetry, and preventing spam or abuse.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 5. WhatsApp & Meta Compliance Standards */}
            <section id="compliance" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                5. WhatsApp &amp; Meta Compliance Standards
              </h2>
              <p>
                Chatify enforces strict compliance with Meta Developer Policies and WhatsApp Business Terms:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">24-Hour Customer Care Window:</strong>{" "}
                  Businesses may send free-form messages only within 24 hours of an inbound customer message. Outside this window, only pre-approved Meta Message Templates can be dispatched.
                </li>
                <li>
                  <strong className="text-slate-900">72-Hour Free Conversation Window:</strong>{" "}
                  Conversations initiated via Click to WhatsApp ads benefit from Meta fee waivers; referral data is strictly isolated to tenant routing.
                </li>
                <li>
                  <strong className="text-slate-900">Automated Opt-Out Processing:</strong>{" "}
                  If an end contact sends standard opt-out keywords (including <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-mono text-xs">STOP</code> or <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800 font-mono text-xs">UNSUBSCRIBE</code>), our system immediately marks the recipient as opted out and prevents further marketing broadcast messages to that number.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 6. Multi-Tenant Security & Data Isolation */}
            <section id="security" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                6. Multi-Tenant Security &amp; Data Isolation
              </h2>
              <p>
                We implement comprehensive security measures to safeguard your information:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Row-Level Security (RLS):</strong>{" "}
                  All database records (contacts, conversations, messages, campaigns) are partitioned by tenant account ID. No business tenant can access another tenant&rsquo;s data.
                </li>
                <li>
                  <strong className="text-slate-900">Webhook Authentication:</strong>{" "}
                  Incoming Meta webhooks are authenticated via HMAC-SHA256 signature verification using your registered app secret.
                </li>
                <li>
                  <strong className="text-slate-900">Encryption:</strong>{" "}
                  All data is encrypted in transit using TLS 1.3, and sensitive tokens and credentials are encrypted at rest.
                </li>
                <li>
                  <strong className="text-slate-900">Queue Throttling:</strong>{" "}
                  Asynchronous message dispatches enforce rate limits to protect sender phone number reputation and prevent account suspension.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 7. Third-Party Sub-processors */}
            <section id="subprocessors" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                7. Third-Party Sub-processors
              </h2>
              <p>
                To provide our platform services, we engage trusted infrastructure providers:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Meta Platforms, Inc.</strong> &ndash; WhatsApp Cloud API &amp; Advertising Infrastructure (Location: United States / Global)
                </li>
                <li>
                  <strong className="text-slate-900">Supabase / PostgreSQL</strong> &ndash; Cloud Database &amp; Authentication Storage (Location: SOC2 / ISO Compliant Regions)
                </li>
                <li>
                  <strong className="text-slate-900">Redis</strong> &ndash; In-Memory Job Queuing &amp; Pub/Sub Streaming (Location: Encrypted Server Infrastructure)
                </li>
                <li>
                  <strong className="text-slate-900">OpenAI LLC</strong> &ndash; Optional AI Flow Node Processing, if enabled (Location: United States)
                </li>
              </ul>
              <p className="pt-2 text-xs sm:text-sm text-slate-500 italic">
                We never sell, rent, or trade personal data or customer contacts to third-party data brokers or advertisers.
              </p>
            </section>

            <hr className="border-slate-200" />

            {/* 8. Data Retention */}
            <section id="retention" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                8. Data Retention
              </h2>
              <p>
                We retain personal data only as long as necessary to fulfill the purposes described in this policy:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Contact Directories:</strong> Maintained for the duration of the tenant&rsquo;s active subscription or until deleted by the tenant.
                </li>
                <li>
                  <strong className="text-slate-900">Message Logs &amp; Receipts:</strong> Retained for 12 months for delivery analytics, troubleshooting, and support audit trails, after which they are archived or deleted.
                </li>
                <li>
                  <strong className="text-slate-900">Temporary Media Files:</strong> Purged after 90 days unless archived.
                </li>
                <li>
                  <strong className="text-slate-900">Conversions API Telemetry:</strong> Kept for 30 days locally for debugging delivery status.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 9. Data Subject Rights & Meta Data Deletion */}
            <section id="deletion" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                9. Data Subject Rights &amp; Meta Data Deletion
              </h2>
              <p>
                Depending on your jurisdiction, you and your contacts have the right to access, rectify, restrict, or request the permanent deletion of personal data.
              </p>

              <div className="pt-2 space-y-2">
                <h3 className="font-semibold text-slate-900">
                  Meta User Data Deletion Instructions
                </h3>
                <p>
                  If you connected Chatify via Meta Login or Meta Embedded Signup and wish to delete your platform data, you can initiate a deletion request through your Facebook settings:
                </p>
                <ol className="list-decimal pl-6 space-y-1.5">
                  <li>
                    Navigate to your Facebook Profile &gt; <strong className="text-slate-900">Settings &amp; Privacy</strong> &gt; <strong className="text-slate-900">Settings</strong>.
                  </li>
                  <li>
                    Go to <strong className="text-slate-900">Apps and Websites</strong> and find <strong className="text-slate-900">Chatify</strong>.
                  </li>
                  <li>
                    Click <strong className="text-slate-900">Remove</strong> and select the option to request deletion of your information.
                  </li>
                  <li>
                    Alternatively, email us at{" "}
                    <a
                      href="mailto:privacy@chatify.io"
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      privacy@chatify.io
                    </a>{" "}
                    with your WABA ID or registered phone number.
                  </li>
                </ol>
                <p className="text-xs sm:text-sm text-slate-500 pt-1">
                  Upon confirmation, all associated contact lists, messages, and credentials will be permanently erased from our databases within 30 days.
                </p>
              </div>
            </section>

            <hr className="border-slate-200" />

            {/* 10. Contact Us */}
            <section id="contact" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                10. Contact Us
              </h2>
              <p>
                If you have any questions, comments, or data privacy requests regarding this Privacy Policy, please contact our compliance office:
              </p>
              <div className="pt-1 space-y-1 text-slate-700">
                <p className="font-semibold text-slate-900">
                  Chatify Data Protection Office
                </p>
                <p>
                  Email:{" "}
                  <a
                    href="mailto:privacy@chatify.io"
                    className="text-emerald-700 font-semibold hover:underline"
                  >
                    privacy@chatify.io
                  </a>
                </p>
                <p>
                  Subject Line: Privacy Policy &amp; Data Subject Rights
                </p>
              </div>
            </section>

            {/* Document Signoff */}
            <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <span>&copy; {new Date().getFullYear()} Chatify. All rights reserved.</span>
              <div className="flex items-center gap-4">
                <Link
                  href="/refund-policy"
                  className="font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
                >
                  Refund Policy
                </Link>
                <Link
                  href="/"
                  className="font-semibold text-emerald-700 hover:text-emerald-800 transition-colors"
                >
                  &larr; Return to Home
                </Link>
              </div>
            </div>
          </article>
        </div>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
