# 0004. Upfront Mandate Registration for 7-Day Free Trials

We decided to require an upfront recurring mandate authorization (via a ₹2 refundable verification charge through Razorpay Checkout) when a business tenant activates the 7-day free trial on any subscription plan, with automated billing conversion at trial conclusion.

## Context
When offering free SaaS evaluation periods, platforms must choose between "no credit card required" (low friction, high drop-off at trial end) and "upfront mandate registration" (higher barrier to entry, but near-100% conversion of active trialists into paying customers). Because the WhatsApp SaaS Portal interfaces directly with Meta's official WhatsApp Business Cloud API and provides high-value marketing and CRM tooling, ensuring tenant intent and filtering non-serious spam registrations is critical to protecting IP reputation and messaging quality tiers.

## Decision
1. Every subscription plan offered on the platform bundles a 7-day free trial window.
2. Starting a trial requires completing a Razorpay Checkout session to register a recurring mandate (UPI Autopay or tokenized card) with an initial ₹2 refundable authorization charge.
3. Razorpay schedules the first recurring subscription billing cycle to debit automatically on Day 7.
4. Tenants retain full access during the 7 days and can cancel anytime from the dashboard before Day 7 without incurring the plan's subscription charge.
5. If the mandate cannot be charged on Day 7, the subscription enters the 7-day `past_due` grace period before transitioning to soft suspension.

## Consequences
- Filters out non-serious registrations and minimizes abuse of trial messaging capacities.
- Delivers frictionless, automated trial-to-paid conversion without requiring tenants to re-enter payment details at day 7.
- Tenants must have a compliant payment method (UPI app or domestic card) at initial onboarding.
