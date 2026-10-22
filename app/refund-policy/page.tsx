import { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { REFUND_POLICY_CONFIG, formatRefundAmountPaise } from "@/lib/billing/refund-policy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy - Chatify WhatsApp Cloud API SaaS",
  description:
    "Comprehensive Refund, Cancellation, Free Trial, and Mandate Authorization policies for Chatify WhatsApp Cloud API and Meta Marketing SaaS portal.",
};

export default async function RefundPolicyPage() {
  const user = await getCurrentUser();
  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800 selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Document Content */}
      <main className="flex-1 pt-28 pb-16 sm:pt-36 sm:pb-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb Navigation */}
          <nav className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-6">
            <Link href="/" className="hover:text-emerald-700 transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-semibold">Refund &amp; Cancellation Policy</span>
          </nav>

          {/* Document Header */}
          <header className="mb-8 pb-6 border-b border-slate-200">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-xs font-semibold mb-3">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[#008069]">
                <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
              </svg>
              <span>Official Platform Policy</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">
              Refund &amp; Cancellation Policy
            </h1>
            <p className="text-sm text-slate-500">
              Last revised: October 21, 2026 &bull; Effective for all tenants across Chatify
            </p>
          </header>

          {/* Document Body */}
          <article className="text-slate-600 text-sm sm:text-base leading-relaxed space-y-8">
            {/* 1. Introduction & Overview */}
            <section id="introduction" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                1. Introduction &amp; Platform Architecture
              </h2>
              <p>
                {REFUND_POLICY_CONFIG.platformName} (operated by {REFUND_POLICY_CONFIG.entityName}, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) provides a multi-tenant B2B SaaS platform enabling businesses to integrate with the official Meta WhatsApp Business Cloud API, execute broadcast marketing campaigns, manage multi-agent live chat inboxes, and sync commerce catalogs.
              </p>
              <p>
                This Refund and Cancellation Policy outlines the conditions under which subscription payments, recurring mandates, trial authorizations, and billing transactions may be canceled, refunded, or adjusted. By subscribing to any paid plan or registering a recurring mandate on {REFUND_POLICY_CONFIG.platformName}, you acknowledge and accept these terms.
              </p>
            </section>

            <hr className="border-slate-200" />

            {/* 2. Free Trial & Mandate Authorization */}
            <section id="free-trial-mandate" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                2. Free Trial &amp; Mandate Authorization Fee
              </h2>
              <p>
                To provide a friction-free evaluation experience, {REFUND_POLICY_CONFIG.platformName} offers designated subscription tiers with an unrestricted <strong>7-Day or 14-Day Free Trial</strong>.
              </p>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs sm:text-sm">
                <p className="font-semibold text-slate-900">
                  Refundable Token Charge ({formatRefundAmountPaise(REFUND_POLICY_CONFIG.mandateVerificationFeePaise)}):
                </p>
                <p>
                  In compliance with Reserve Bank of India (RBI) e-Mandate directives and Razorpay recurring payment regulations, an upfront verification charge of <strong>{formatRefundAmountPaise(REFUND_POLICY_CONFIG.mandateVerificationFeePaise)}</strong> is processed during checkout to register your recurring mandate (via UPI Autopay, tokenized credit/debit card, or net banking).
                </p>
                <p className="text-emerald-800 font-medium">
                  &bull; This {formatRefundAmountPaise(REFUND_POLICY_CONFIG.mandateVerificationFeePaise)} token verification fee is completely refundable and will be automatically reversed or credited back to your original payment source upon successful mandate registration.
                </p>
              </div>
              <p>
                During the active free trial window, you will <strong>not</strong> be billed the recurring plan subscription amount. If you cancel your subscription at any time prior to the trial expiration, your account transitions to a canceled state with <strong>zero subscription fee debited</strong>.
              </p>
            </section>

            <hr className="border-slate-200" />

            {/* 3. Initial 7-Day Satisfaction Guarantee */}
            <section id="satisfaction-guarantee" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                3. Initial 7-Day Satisfaction Guarantee
              </h2>
              <p>
                We stand behind the quality and reliability of our platform. For first-time paid plan activations:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">7-Day Refund Window:</strong> If you experience persistent technical defects, service interruptions, or an inability to link your verified Meta WhatsApp Business Account (WABA) that our technical engineering team cannot resolve, you may request a <strong>100% full refund</strong> within <strong>{REFUND_POLICY_CONFIG.satisfactionGuaranteeDays} calendar days</strong> of your initial billing charge.
                </li>
                <li>
                  <strong className="text-slate-900">Eligibility:</strong> The request must be submitted from your registered account email to{" "}
                  <a href={`mailto:${REFUND_POLICY_CONFIG.supportEmail}`} className="text-emerald-700 font-semibold hover:underline">
                    {REFUND_POLICY_CONFIG.supportEmail}
                  </a>{" "}
                  within {REFUND_POLICY_CONFIG.satisfactionGuaranteeDays} days of the billing timestamp.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 4. Cancellation Policy & Self-Service Mechanism */}
            <section id="cancellation" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                4. Cancellation Policy &amp; Self-Service Mechanism
              </h2>
              <p>
                We believe in complete tenant autonomy with zero lock-in or cancellation friction:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Instant Self-Service:</strong> You may cancel your subscription at any time directly through your dashboard under <strong>Billing &amp; Subscription Settings</strong>. No phone calls or manual retention steps are required.
                </li>
                <li>
                  <strong className="text-slate-900">End-of-Period Cancellation:</strong> When you cancel an active subscription, the cancellation is scheduled for the end of your current prepaid billing cycle (<code>current_period_end</code>).
                </li>
                <li>
                  <strong className="text-slate-900">Continuous Access:</strong> You retain complete, unrestricted access to your WhatsApp connections, broadcast campaigns, contact database, and template library until the conclusion of the paid billing period.
                </li>
                <li>
                  <strong className="text-slate-900">No Subsequent Billing:</strong> Once canceled, the automated recurring mandate is paused with {REFUND_POLICY_CONFIG.gateway}, ensuring no further automatic renewals will occur.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 5. Recurring Subscriptions & Renewal Charges */}
            <section id="renewals" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                5. Recurring Subscriptions &amp; Renewal Charges
              </h2>
              <p>
                Subscription plans (Starter Growth, Professional Pro, Enterprise Elite) are billed in advance on a recurring monthly or annual schedule as selected during plan activation:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Subsequent Recurring Renewals:</strong> Once an automatic renewal has been processed, the renewal charge is generally non-refundable, as platform resources, server allocations, and message queuing quotas are committed for the entire cycle.
                </li>
                <li>
                  <strong className="text-slate-900">Duplicate Billing Protections:</strong> In the rare event of an administrative or gateway anomaly resulting in a duplicate debit for the same cycle, we will issue an immediate 100% refund for the duplicate transaction upon verification.
                </li>
                <li>
                  <strong className="text-slate-900">Dunning &amp; Grace Period:</strong> If a scheduled renewal payment fails, we provide a <strong>7-day dunning grace period</strong> during which your live chat and inbound messaging remain functional while you update your payment mandate.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 6. Meta Cloud API WhatsApp Conversation Charges */}
            <section id="meta-conversation-charges" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                6. Meta WhatsApp Conversation Fees (Pass-Through)
              </h2>
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2 text-xs sm:text-sm text-amber-950">
                <p className="font-semibold text-amber-900">
                  Critical Distinctions Regarding Meta Messaging Charges:
                </p>
                <p>
                  WhatsApp Business Platform conversation fees (for Marketing, Utility, Authentication, and Service conversation categories) are determined and billed directly by <strong>Meta Platforms, Inc.</strong> according to their country-specific rate card.
                </p>
                <p>
                  &bull; {REFUND_POLICY_CONFIG.platformName} charges <strong>zero markup (0%)</strong> on official Meta WhatsApp conversation costs.
                </p>
                <p>
                  &bull; Payments made directly to Meta for message delivery, credit lines, or ad spend are governed exclusively by Meta&apos;s Commercial Terms and are <strong>strictly non-refundable by {REFUND_POLICY_CONFIG.platformName}</strong>.
                </p>
              </div>
            </section>

            <hr className="border-slate-200" />

            {/* 7. Non-Refundable Items & Circumstances */}
            <section id="non-refundable" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                7. Non-Refundable Items &amp; Policy Violations
              </h2>
              <p>
                Refunds will not be approved under the following conditions:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-slate-900">Meta Policy Violations:</strong> Accounts suspended, banned, or quality-degraded by Meta for sending unsolicited spam, high user block rates, or violating the WhatsApp Business Messaging Policy or Meta Commerce Policy.
                </li>
                <li>
                  <strong className="text-slate-900">Requests Beyond 7 Days:</strong> Refund claims submitted after the 7-day initial satisfaction guarantee window has elapsed.
                </li>
                <li>
                  <strong className="text-slate-900">Plan Downgrades:</strong> When switching to a lower tier mid-cycle, the lower tier becomes active at the start of the next cycle; no pro-rata cash refunds are issued for the remaining period.
                </li>
                <li>
                  <strong className="text-slate-900">Exhausted Quotas:</strong> Accounts where monthly broadcast quotas or message limits have been substantially consumed prior to requesting a refund.
                </li>
              </ul>
            </section>

            <hr className="border-slate-200" />

            {/* 8. Refund Processing Timeline & Method */}
            <section id="processing" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                8. Refund Processing Timeline &amp; Methods
              </h2>
              <p>
                Once an authorized refund request is verified and approved by our billing department:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm pt-1">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="font-semibold text-slate-900 block">Processing Speed</span>
                  <p className="text-slate-500">Initiated via {REFUND_POLICY_CONFIG.gateway} within <strong>24 to 48 hours</strong> of verification.</p>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="font-semibold text-slate-900 block">Settlement Window</span>
                  <p className="text-slate-500">Funds reflect in your bank account within <strong>{REFUND_POLICY_CONFIG.processingTimeframeDays}</strong> depending on card issuer or UPI bank.</p>
                </div>
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <span className="font-semibold text-slate-900 block">Payment Source</span>
                  <p className="text-slate-500">Credits return strictly to the original payment method used (UPI VPA, Debit/Credit Card, Net Banking).</p>
                </div>
              </div>
            </section>

            <hr className="border-slate-200" />

            {/* 9. How to Submit a Refund Claim */}
            <section id="how-to-request" className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                9. How to Submit a Refund Request
              </h2>
              <p>
                To file a refund inquiry or billing clarification, please contact our dedicated billing desk:
              </p>
              <div className="p-5 rounded-xl bg-slate-50/75 border border-slate-200 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">Email:</span>
                  <a
                    href={`mailto:${REFUND_POLICY_CONFIG.supportEmail}`}
                    className="text-emerald-700 font-semibold hover:underline"
                  >
                    {REFUND_POLICY_CONFIG.supportEmail}
                  </a>
                </div>
                <p>
                  <strong>Subject Line:</strong> Refund Request &mdash; [Your Registered Business Email]
                </p>
                <div className="pt-2 text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-800">Please include the following details in your email:</p>
                  <ul className="list-disc pl-5 space-y-1 text-xs">
                    <li>Registered account email address</li>
                    <li>Razorpay Payment ID or Subscription ID (e.g., <code>sub_...</code> / <code>pay_...</code>)</li>
                    <li>Date and amount of the transaction</li>
                    <li>Detailed reason for the refund request (including screenshots if technical defects were encountered)</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* Document Signoff */}
            <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
              <span>&copy; {new Date().getFullYear()} {REFUND_POLICY_CONFIG.platformName}. All rights reserved.</span>
              <div className="flex items-center gap-4">
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-slate-600 hover:text-emerald-700 transition-colors"
                >
                  Privacy Policy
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
