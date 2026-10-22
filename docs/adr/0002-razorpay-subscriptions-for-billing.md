# 0002. Razorpay Subscriptions for Platform Billing

We decided to adopt **Razorpay Subscriptions** as the primary recurring payment gateway for the WhatsApp SaaS Portal, utilizing domestic UPI Autopay and tokenized card e-mandates in Indian Rupees (INR).

## Context
The platform's tenant base operates primarily in the Indian market, where default pricing is in INR. In India, recurring credit/debit card debits are strictly regulated under Reserve Bank of India (RBI) e-mandate directives (mandating Additional Factor of Authentication / OTP registration, 24-hour pre-debit notifications, and ₹15,000 transaction caps). Global providers like Stripe have significantly lower authorization rates on domestic Indian cards, whereas Razorpay provides native UPI Autopay (NPCI) and card tokenization with 85%+ recurring payment success rates.

## Decision
1. Implement Razorpay Subscriptions as the primary billing engine for all software platform plans.
2. Synchronize internal `plans` records with Razorpay Plan entities (`plan_id`).
3. Leverage Razorpay Checkout to register recurring mandates (UPI Autopay and tokenized cards).
4. Process Razorpay subscription webhooks (`subscription.authenticated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`) with cryptographic HMAC-SHA256 signature verification and atomic database idempotency.
5. Keep software platform billing strictly separated from Meta WhatsApp messaging costs (which remain directly billed to tenant credit cards inside Meta Business Manager).

## Consequences
- Maximized recurring payment collection rates for Indian business tenants via UPI Autopay.
- Requires compliance with RBI pre-debit webhook notifications and tokenization requirements managed by Razorpay.
- International non-INR billing will require adding a secondary gateway (e.g., Stripe) via a gateway adapter in a future phase.
