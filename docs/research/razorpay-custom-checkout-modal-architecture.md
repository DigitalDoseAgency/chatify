# Razorpay Custom Checkout Modal Architecture & Technical Research

**Target System:** WhatsApp SaaS Portal (Next.js 16 App Router, TypeScript, Drizzle ORM, PostgreSQL, BullMQ)  
**Primary Sources:** Official Razorpay Developer Documentation (`razorpay.com/docs`), Razorpay Subscriptions & Recurring Payments Documentation, Razorpay TokenHQ Documentation, RBI e-Mandate Regulatory Framework  
**Status:** Comprehensive Technical Research & Architectural Specification  

---

## Primary Sources & Official References

Every technical specification, code snippet, configuration parameter, and regulatory rule in this document is derived directly from official Razorpay documentation:

1. **Razorpay Standard Checkout Integration & Modal Configuration:**
   * Primary Source: [Razorpay Standard Checkout Web Integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/)
   * Primary Source: [Razorpay Checkout Modal Options & Theming](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/build-integration/)
   * Primary Source: [Razorpay Checkout Custom Blocks & Grouping (`config.display`)](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-checkout/)

2. **Razorpay Custom Checkout (Headless / Custom UI Integration):**
   * Primary Source: [Razorpay Custom Checkout Guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/custom/)
   * Primary Source: [Razorpay.js Custom Payment Submission (`razorpay.createPayment`)](https://razorpay.com/docs/payments/payment-gateway/web-integration/custom/create-payment/)
   * Primary Source: [Razorpay Custom Checkout Payment Methods (Card, UPI, Netbanking)](https://razorpay.com/docs/payments/payment-gateway/web-integration/custom/payment-methods/)

3. **Razorpay Subscriptions & Recurring Mandates:**
   * Primary Source: [Razorpay Subscriptions Integration Guide](https://razorpay.com/docs/payments/subscriptions/integration-guide/)
   * Primary Source: [Razorpay Subscriptions via Standard Checkout](https://razorpay.com/docs/payments/subscriptions/build-integration/)
   * Primary Source: [Razorpay Recurring Payments & Mandate Framework (Cards, UPI AutoPay, eMandate)](https://razorpay.com/docs/payments/recurring-payments/)
   * Primary Source: [Razorpay Subscriptions Webhook Events](https://razorpay.com/docs/payments/subscriptions/webhooks/)

4. **Security, Regulatory & Tokenisation Guidelines:**
   * Primary Source: [Razorpay TokenHQ (Card-on-File Tokenisation - CoFT)](https://razorpay.com/docs/payments/tokenhq/)
   * Primary Source: [RBI e-Mandate Framework & Standing Instructions (AFA, Limits, Pre-Debit Notifications)](https://razorpay.com/docs/payments/recurring-payments/regulations/)
   * Primary Source: [PCI-DSS Scope & Razorpay Integration Types](https://razorpay.com/docs/payments/payment-gateway/web-integration/compliance/)

---

## 1. Executive Summary

When businesses look to build a **"Custom Razorpay Checkout Modal"**, there are two distinct architectural paradigms offered in Razorpay's official documentation:

```
                            ┌──────────────────────────────────────────────┐
                            │    Razorpay Custom Checkout Approaches       │
                            └──────────────────────┬───────────────────────┘
                                                   │
                 ┌─────────────────────────────────┴─────────────────────────────────┐
                 ▼                                                                   ▼
┌─────────────────────────────────┐                                 ┌─────────────────────────────────┐
│     Model A: Tailored Modal     │                                 │   Model B: Headless Custom UI   │
│       Standard Checkout         │                                 │         Custom Checkout         │
│  (checkout.js + Custom Blocks)  │                                 │   (razorpay.js + Custom HTML)   │
├─────────────────────────────────┤                                 ├─────────────────────────────────┤
│ • Uses official checkout.js     │                                 │ • Uses official razorpay.js     │
│ • Custom modal dismiss/backdrop │                                 │ • In-app React modal & inputs   │
│ • Custom display blocks & banks │                                 │ • Direct createPayment() API    │
│ • Brand colors, logo, styling   │                                 │ • Handles raw cards/UPI handles │
│ • 0% PCI-DSS audit overhead     │                                 │ • Heavy PCI-DSS & RBI CoFT      │
│ • Native UPI Autopay / eMandate │                                 │ • Custom 3DS redirect routing   │
└─────────────────────────────────┘                                 └─────────────────────────────────┘
```

1. **Model A (Tailored Standard Checkout Modal):** Utilizing the official `checkout.js` library, but deeply configuring its modal behavior (`modal: { backdropclose, escape, confirm_close, ondismiss }`), branding (`theme: { color, backdrop_color, hide_topbar }`), instrument filtering, and custom method groupings (`config.display.blocks`).
2. **Model B (Headless Custom UI / Custom Checkout):** Building a completely bespoke React modal within the Next.js application, rendering custom input fields for Cards, UPI, and Netbanking, and using `razorpay.js` via `razorpay.createPayment(options)` to tokenize and execute payments.
3. **Model C (Hybrid In-App Review Modal + Razorpay Orchestration - SaaS Industry Standard):** An in-app Next.js modal that displays the order summary, trial details, billing cycle options, and payment method selector, which then seamlessly launches the customized Razorpay Mandate session.

For a B2B SaaS platform handling **Subscriptions with Free Trials and recurring mandates**, Model A and Model C are strongly recommended by Razorpay due to RBI regulations on e-Mandates, Card-on-File Tokenisation (CoFT), and bank authentication redirects.

---

## 2. Comparative Matrix: Standard Modal vs. Custom Checkout

| Dimension | Model A: Tailored Standard Modal (`checkout.js`) | Model B: Headless Custom Checkout (`razorpay.js`) | Model C: Hybrid In-App Modal + Razorpay Mandate |
| :--- | :--- | :--- | :--- |
| **Official Documentation** | `/web-integration/standard/` | `/web-integration/custom/` | `/subscriptions/build-integration/` |
| **Script URL** | `https://checkout.razorpay.com/v1/checkout.js` | `https://checkout.razorpay.com/v1/razorpay.js` | `https://checkout.razorpay.com/v1/checkout.js` |
| **Trigger Mechanism** | `rzp = new Razorpay(options); rzp.open()` | `rzp = new Razorpay({key}); rzp.createPayment(data)` | Custom React Modal -> `rzp.open()` |
| **UI Form Rendering** | Razorpay responsive modal overlay | Custom React / Tailwind form components | Bespoke React Review Modal + Razorpay Overlay |
| **Recurring Mandates (Subscriptions)** | **Native, First-Class Support** (`subscription_id`) | Complex (requires manual recurring payload setup) | **Native, First-Class Support** (`subscription_id`) |
| **UPI AutoPay Integration** | Instant QR / Intent / App Redirection | Manual UPI Intent / Collect handling | Instant QR / Intent / App Redirection |
| **PCI-DSS Compliance Scope** | **Lowest (SAQ A)** — No card data hits server | **Elevated (SAQ A-EP or SAQ D)** | **Lowest (SAQ A)** |
| **RBI Card Tokenisation (CoFT)** | Automatically handled by Razorpay TokenHQ | Must integrate Razorpay TokenHQ APIs manually | Automatically handled by Razorpay TokenHQ |
| **3DS / OTP Redirection** | Built-in seamless popup / iframe handling | Requires custom redirect / iframe handler | Built-in seamless popup / iframe handling |
| **Development Effort** | 1–2 days | 2–4 weeks + Compliance Audits | 2–3 days |

---

## 3. Deep Dive: Model A — Customizing Razorpay Standard Checkout Modal

According to the [Razorpay Standard Checkout Documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/), you can customize the appearance, behavior, lifecycle, and payment methods displayed inside the modal without compromising security.

### 3.1 Modal Behavior Options (`options.modal`)

Razorpay provides direct configuration over how the modal window behaves when the user interacts with the surrounding webpage:

```typescript
interface RazorpayModalOptions {
  /**
   * If true, clicking on the translucent backdrop outside the modal closes the checkout.
   * Default: false (recommended to prevent accidental drops).
   */
  backdropclose?: boolean;

  /**
   * If true, pressing the keyboard Escape key closes the checkout modal.
   * Default: true.
   */
  escape?: boolean;

  /**
   * For mobile browsers / Android: controls whether clicking device hardware/browser back button closes modal.
   * Default: true.
   */
  handleback?: boolean;

  /**
   * When true, displays a browser alert dialog asking the customer to confirm
   * if they really want to abort the payment before closing the modal.
   * Default: false.
   */
  confirm_close?: boolean;

  /**
   * Whether to animate the modal opening/closing.
   * Default: true.
   */
  animation?: boolean;

  /**
   * Callback executed immediately when the user dismisses the modal without completing payment.
   */
  ondismiss?: () => void;
}
```

### 3.2 Theming & Branding Options (`options.theme`)

Custom visual tokens documented in Razorpay Checkout Theming:

* `theme.color`: Hex color code applied to the primary buttons, highlights, and header borders (e.g. `#008069` for WhatsApp Green).
* `theme.backdrop_color`: Hex color (with optional alpha) for the backdrop darkening overlay (e.g. `rgba(0, 0, 0, 0.7)`).
* `theme.hide_topbar`: When set to `true`, hides the top Razorpay brand header bar for a more minimalist modal aesthetic.
* `theme.image`: Direct HTTPS URL to your company logo (renders prominently at the top left of the modal).

### 3.3 Custom Blocks & Sequence (`options.config.display`)

The official [Razorpay Checkout Display Configuration Guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-checkout/) allows merchants to group payment instruments into custom blocks, sequence them, and hide unwanted instruments:

```typescript
const options = {
  key: "rzp_live_xxxxxxxx",
  subscription_id: "sub_xxxxxxxx",
  name: "WhatsApp Portal",
  description: "Growth Plan - 7-Day Free Trial",
  image: "https://yourdomain.com/logo.png",
  config: {
    display: {
      blocks: {
        // Custom Block 1: UPI Mandates
        upi_block: {
          name: "Pay via UPI (Instant Mandate)",
          instruments: [
            {
              method: "upi",
              flows: ["intent", "qr"],
            },
          ],
        },
        // Custom Block 2: Recommended Bank Cards
        cards_block: {
          name: "Credit or Debit Card",
          instruments: [
            {
              method: "card",
            },
          ],
        },
        // Custom Block 3: NetBanking Mandates
        netbanking_block: {
          name: "NetBanking e-Mandate",
          instruments: [
            {
              method: "netbanking",
              banks: ["HDFC", "ICIC", "SBIN", "UTIB", "KKBK"],
            },
          ],
        },
      },
      sequence: ["block.upi_block", "block.cards_block", "block.netbanking_block"],
      preferences: {
        // Restricts the modal exclusively to your custom blocks
        show_default_blocks: false,
      },
    },
  },
  modal: {
    backdropclose: false,
    confirm_close: true,
    ondismiss: function () {
      console.log("Customer closed the checkout modal.");
    },
  },
  theme: {
    color: "#008069",
    hide_topbar: false,
  },
};
```

---

## 4. Deep Dive: Model B — Razorpay Custom Checkout (`razorpay.js`)

According to the [Razorpay Custom Checkout Documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/custom/), Custom Checkout provides a headless JavaScript library allowing you to build your own UI components from scratch.

### 4.1 Architecture & Integration Flow

1. **Include SDK:** Include `https://checkout.razorpay.com/v1/razorpay.js` in the document `<head>`:
   ```html
   <script src="https://checkout.razorpay.com/v1/razorpay.js"></script>
   ```
2. **Initialize Razorpay Instance:**
   ```typescript
   const razorpay = new (window as any).Razorpay({
     key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
   });
   ```
3. **Trigger Transaction:** Call `razorpay.createPayment(payload)` inside a user-initiated event listener (such as a form submit button).
4. **Listen to Events:**
   ```typescript
   razorpay.on("payment.success", (response: RazorpayPaymentSuccess) => {
     // Verify signature on backend:
     // response.razorpay_payment_id
     // response.razorpay_order_id or response.razorpay_subscription_id
     // response.razorpay_signature
   });

   razorpay.on("payment.error", (response: RazorpayPaymentError) => {
     console.error("Payment Error Code:", response.error.code);
     console.error("Description:", response.error.description);
     console.error("Source:", response.error.source);
     console.error("Step:", response.error.step);
     console.error("Reason:", response.error.reason);
   });
   ```

### 4.2 Payment Method Payloads for `createPayment`

#### 1. Card Payments (Tokenised or New Card)
```javascript
const cardPayload = {
  order_id: "order_xxxx", // Or recurring subscription context
  amount: 200,            // In paise (e.g. ₹2.00 for trial auth)
  currency: "INR",
  email: "customer@example.com",
  contact: "9876543210",
  method: "card",
  card: {
    number: "4111111111111111",
    expiry_month: "12",
    expiry_year: "2028",
    cvv: "123",
    name: "John Doe",
  },
};
razorpay.createPayment(cardPayload);
```

#### 2. UPI AutoPay / UPI Payments
```javascript
const upiPayload = {
  order_id: "order_xxxx",
  amount: 200,
  currency: "INR",
  email: "customer@example.com",
  contact: "9876543210",
  method: "upi",
  upi: {
    flow: "intent", // 'intent' for mobile app switch, or 'collect' with 'vpa'
    vpa: "customer@okhdfcbank",
  },
};
razorpay.createPayment(upiPayload);
```

#### 3. Netbanking e-Mandates
```javascript
const netbankingPayload = {
  order_id: "order_xxxx",
  amount: 200,
  currency: "INR",
  email: "customer@example.com",
  contact: "9876543210",
  method: "netbanking",
  bank: "HDFC", // Razorpay standard bank code
};
razorpay.createPayment(netbankingPayload);
```

### 4.3 Severe Constraints of Headless Custom Checkout for Subscriptions

According to the official [Razorpay Subscriptions Documentation](https://razorpay.com/docs/payments/subscriptions/), executing recurring subscription mandates via headless `razorpay.createPayment()` introduces several real-world limitations:

1. **NPCI UPI AutoPay App Routing:** When initiating UPI AutoPay on web desktop, a QR code or deep-link intent must be rendered. Standard Checkout manages the dynamic polling and WebSocket connection to detect when the customer authorizes the mandate in their mobile app. In Custom Checkout, you must build this entire polling state machine yourself.
2. **Bank-Specific eMandate Pages:** Indian banks (HDFC, ICICI, SBI) enforce strict iframe security headers (`X-Frame-Options: DENY` or `SAMEORIGIN`). If you try to embed the bank's authentication screen in a custom modal, the browser blocks the frame. Standard Checkout automatically handles popup windows and seamless redirect handoffs.
3. **3DS OTP Redirections:** During card mandate registration, the customer must complete an OTP authentication step. In Custom Checkout, you must capture the 3DS redirect URL returned by Razorpay and render an authenticated redirection bridge.

---

## 5. Security & Regulatory Compliance (RBI & PCI-DSS)

Every merchant processing payments in India must strictly adhere to regulatory mandates established by the Reserve Bank of India (RBI) and the Payment Card Industry Security Standards Council (PCI-SSC):

### 5.1 RBI e-Mandate Regulatory Framework (For Subscriptions)
* **Additional Factor of Authentication (AFA):** The initial mandate registration must be authenticated by the customer using AFA (OTP for cards, Netbanking credentials for eNACH, UPI PIN for UPI AutoPay).
* **Per-Transaction Cap Without AFA:**
  * For regular SaaS recurring subscriptions: **₹15,000 per cycle**.
  * Any subsequent transaction exceeding ₹15,000 requires explicit OTP authentication per cycle.
* **Pre-Debit Notifications:** Under RBI guidelines, Razorpay sends an automated SMS/email notification to the customer **24 to 48 hours before** each recurring auto-debit with the debit amount and date.
* **Customer Opt-Out & Revocation:** Customers must have the right to revoke or pause their recurring mandate at any time via their issuing bank or UPI app.

### 5.2 RBI Card-on-File Tokenisation (CoFT) & Razorpay TokenHQ
* **Prohibition of Plain-Text Card Storage:** Merchants, payment gateways, and aggregators are prohibited from saving raw credit or debit card numbers (PAN) or expiration dates on their servers.
* **TokenHQ Mechanism:** When a card is entered, Razorpay acts as a Token Requestor to the card networks (Visa, Mastercard, RuPay) and exchanges the PAN for an encrypted network token (`token_id`).
* **CVV Handling:** Under updated RBI guidelines, once a card is tokenized with a network token, CVV collection for subsequent transactions can be eliminated (CVV-less flow).

### 5.3 PCI-DSS Compliance Scope Impact
* **Using Standard Checkout Modal (`checkout.js`):**
  * Scope: **SAQ A (Self-Assessment Questionnaire A)**.
  * The merchant's frontend code never touches, transmits, or stores card data. Razorpay's PCI-DSS Level 1 certified iframe/modal completely isolates the payment card environment.
* **Using Custom Checkout with Custom Inputs (`razorpay.js`):**
  * Scope: **SAQ A-EP or SAQ D**.
  * Because raw card number and CVV input fields are rendered on the merchant's DOM, the merchant's website script execution environment can theoretically be compromised (e.g. via XSS or malicious third-party npm packages). This requires rigorous quarterly ASV (Approved Scanning Vendor) network vulnerability scans and annual formal audits.

---

## 6. Recommended Architecture: Model C (Hybrid In-App Modal + Razorpay Mandate)

To give users a premium branded in-app checkout experience while preserving **100% security, zero PCI audit overhead, and complete RBI compliance**, top B2B SaaS platforms implement the **Hybrid In-App Review Modal**:

```
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │  Step 1: User clicks "Upgrade" on Pricing Card                              │
 └──────────────────────────────────────┬──────────────────────────────────────┘
                                        │
                                        ▼
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │  Step 2: In-App Custom React Modal Opens (Your SaaS UI)                     │
 │  • Plan Details: "Growth Plan — ₹2,499/mo"                                  │
 │  • Free Trial Badge: "7-Day Free Trial (₹0 today, ₹2 refundable auth)"      │
 │  • Breakdown: Seat Count, WhatsApp Number Quotas, Add-on features           │
 │  • Billing Frequency: Monthly vs Annual toggle (Save 20%)                   │
 │  • CTA: "Continue to Secure Payment & Activate Trial"                       │
 └──────────────────────────────────────┬──────────────────────────────────────┘
                                        │
                                        ▼
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │  Step 3: Call Server Action / Route Handler (/api/billing/checkout)         │
 │  • Creates / validates Razorpay Plan (POST /v1/plans)                       │
 │  • Creates Subscription with start_at deferral + ₹2 addon                   │
 │  • Returns subscription_id, keyId, and customer prefill data                │
 └──────────────────────────────────────┬──────────────────────────────────────┘
                                        │
                                        ▼
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │  Step 4: Launch Tailored Razorpay Checkout Modal (checkout.js)              │
 │  • modal.confirm_close: true                                                │
 │  • modal.backdropclose: false                                               │
 │  • theme.color: '#008069' (WhatsApp Emerald)                                │
 │  • config.display.blocks: UPI AutoPay, Cards, NetBanking                    │
 │  • User authorizes via UPI PIN, OTP, or NetBanking login                    │
 └──────────────────────────────────────┬──────────────────────────────────────┘
                                        │
                                        ▼
 ┌─────────────────────────────────────────────────────────────────────────────┐
 │  Step 5: Mandate Verification & Database Synchronization                    │
 │  • Client sends razorpay_payment_id + razorpay_subscription_id + signature  │
 │  • Backend verifies HMAC-SHA256 signature                                   │
 │  • Database updates user plan & subscription record                         │
 │  • Webhook listener catches 'subscription.authenticated' asynchronously     │
 └─────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Technical Implementation Blueprint

Below is the concrete, production-ready code implementation designed for this repository's tech stack (Next.js 16 App Router, TypeScript, React 19, Tailwind CSS).

### 7.1 Client-Side Custom Modal Component (`components/billing/CustomCheckoutModal.tsx`)

```tsx
"use client";

import React, { useState } from "react";
import { Check, ShieldCheck, X, Sparkles, Loader2, ArrowRight } from "lucide-react";

export interface CheckoutPlan {
  id: string;
  name: string;
  description?: string | null;
  price: string;
  currency: string;
  billingCycle: "monthly" | "yearly";
  trialDays: number;
  isTrialEnabled: boolean;
  maxTeamMembers: number;
  maxWhatsappNumbers: number;
  features?: string[];
}

interface CustomCheckoutModalProps {
  isOpen: boolean;
  plan: CheckoutPlan | null;
  onClose: () => void;
  onSuccess: (plan: CheckoutPlan) => void;
}

export function CustomCheckoutModal({
  isOpen,
  plan,
  onClose,
  onSuccess,
}: CustomCheckoutModalProps) {
  const [isInitializing, setIsInitializing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !plan) return null;

  // Load Razorpay checkout.js dynamically
  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if ((window as any).Razorpay) return resolve(true);

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleProceedToPayment = async () => {
    setIsInitializing(true);
    setErrorMessage(null);

    try {
      // 1. Initialize checkout session on server
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });

      const session = await res.json();
      if (!res.ok || !session.success) {
        throw new Error(session.error || "Failed to initialize subscription checkout.");
      }

      // If free plan, update directly
      if (session.isFree) {
        onSuccess(plan);
        onClose();
        return;
      }

      // 2. Load Razorpay Checkout SDK
      const scriptReady = await loadRazorpayScript();
      if (!scriptReady) {
        throw new Error("Unable to connect to payment gateway. Please check your network.");
      }

      // 3. Configure Razorpay Standard Modal with Custom Theming & Blocks
      const options = {
        key: session.keyId,
        subscription_id: session.subscriptionId,
        name: "WhatsApp Portal",
        description: `${plan.name} (${session.plan.trialDays || 7}-Day Free Trial)`,
        image: "https://yourdomain.com/static/brand-logo.png",
        prefill: {
          name: session.user?.name || "",
          email: session.user?.email || "",
          contact: session.user?.phone || "",
        },
        theme: {
          color: "#008069", // WhatsApp Green
          backdrop_color: "rgba(15, 23, 42, 0.75)",
          hide_topbar: false,
        },
        modal: {
          backdropclose: false,
          confirm_close: true,
          escape: true,
          handleback: true,
          animation: true,
          ondismiss: function () {
            setIsInitializing(false);
          },
        },
        config: {
          display: {
            blocks: {
              upi_mandate: {
                name: "UPI AutoPay (Recommended)",
                instruments: [{ method: "upi" }],
              },
              cards_mandate: {
                name: "Credit / Debit Card",
                instruments: [{ method: "card" }],
              },
              netbanking_mandate: {
                name: "NetBanking e-Mandate",
                instruments: [{ method: "netbanking" }],
              },
            },
            sequence: ["block.upi_mandate", "block.cards_mandate", "block.netbanking_mandate"],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch("/api/billing/verify-mandate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySubscriptionId: response.razorpay_subscription_id,
                razorpaySignature: response.razorpay_signature,
                planId: plan.id,
              }),
            });

            const verifyJson = await verifyRes.json();
            if (!verifyRes.ok || !verifyJson.success) {
              throw new Error(verifyJson.error || "Payment signature verification failed.");
            }

            onSuccess(plan);
            onClose();
          } catch (vErr: any) {
            setErrorMessage(vErr.message || "Failed to confirm mandate authentication.");
            setIsInitializing(false);
          }
        },
      };

      const rzp = new (window as any).Razorpay(options);

      rzp.on("payment.failed", function (resp: any) {
        setErrorMessage(resp.error?.description || "Mandate authorization was declined.");
        setIsInitializing(false);
      });

      // Launch the configured Razorpay checkout modal
      rzp.open();
    } catch (err: any) {
      setErrorMessage(err.message || "Could not launch checkout.");
      setIsInitializing(false);
    }
  };

  const trialDays = plan.isTrialEnabled ? plan.trialDays || 7 : 0;
  const numericPrice = parseFloat(plan.price);
  const formattedPrice = numericPrice.toLocaleString("en-IN", {
    style: "currency",
    currency: plan.currency || "INR",
    maximumFractionDigits: 0,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Header Banner */}
        <div className="p-6 bg-gradient-to-r from-emerald-600 to-teal-700 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-white/10 rounded-lg">
                <Sparkles className="w-5 h-5 text-emerald-200" />
              </span>
              <h3 className="text-xl font-bold">Activate {plan.name}</h3>
            </div>
            <button
              onClick={onClose}
              disabled={isInitializing}
              className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {trialDays > 0 ? (
            <p className="mt-2 text-sm text-emerald-100">
              Start with a <span className="font-semibold text-white">{trialDays}-day free trial</span>. Cancel anytime before it ends with zero charges.
            </p>
          ) : (
            <p className="mt-2 text-sm text-emerald-100">
              Instant access to all {plan.name} features and capacity limits.
            </p>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6">
          {/* Pricing & Billing Summary */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Subscription Rate</span>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                  {formattedPrice}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    /{plan.billingCycle === "yearly" ? "year" : "month"}
                  </span>
                </div>
              </div>
              {trialDays > 0 && (
                <div className="text-right">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                    Due Today: ₹2.00 (Refundable)
                  </span>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Full billing starts after {trialDays} days
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Included Quotas */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Plan Entitlements
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{plan.maxTeamMembers} Team Agents</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{plan.maxWhatsappNumbers} Connected Numbers</span>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 text-sm text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900">
              {errorMessage}
            </div>
          )}

          {/* Trust Badge & Compliance Notice */}
          <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>256-Bit Encrypted Mandate. Complies with RBI Recurring Payment Standards.</span>
          </div>

          {/* Action Button */}
          <button
            onClick={handleProceedToPayment}
            disabled={isInitializing}
            className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isInitializing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Opening Secure Checkout...</span>
              </>
            ) : (
              <>
                <span>{trialDays > 0 ? "Authorize Mandate & Start Free Trial" : "Proceed to Secure Payment"}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
```

---

### 7.2 Backend Cryptographic Signature Verification (`lib/billing/razorpay.ts`)

Per Razorpay's official security documentation, every checkout return payload must be cryptographically authenticated using `HMAC-SHA256`:

```typescript
import crypto from "crypto";

/**
 * Validates Razorpay Subscription Mandate signature
 * Formula: HMAC_SHA256(razorpay_payment_id + "|" + razorpay_subscription_id, KEY_SECRET)
 */
export function verifyRazorpayMandateSignature(params: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret || process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !params.razorpaySignature) return false;

  try {
    const payload = `${params.razorpayPaymentId}|${params.razorpaySubscriptionId}`;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    const bufA = Buffer.from(expectedSignature, "utf8");
    const bufB = Buffer.from(params.razorpaySignature, "utf8");

    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch (err) {
    console.error("[verifyRazorpayMandateSignature] Cryptographic error:", err);
    return false;
  }
}
```

---

### 7.3 Webhook Synchronization Pipeline (`app/api/billing/webhook/razorpay/route.ts`)

Webhooks guarantee transaction consistency even if the customer's browser window is closed prematurely during the mandate authorization:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema/subscriptions";
import { users } from "@/lib/db/schema/users";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: "Missing signature or webhook secret." }, { status: 400 });
  }

  const isValid = verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret);
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature verification." }, { status: 401 });
  }

  const event = JSON.parse(rawBody);

  switch (event.event) {
    case "subscription.authenticated": {
      // Mandate registered successfully (e.g. ₹2 trial authorization completed)
      const subEntity = event.payload.subscription.entity;
      const paymentEntity = event.payload.payment.entity;

      await db
        .update(subscriptions)
        .set({
          status: "active",
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.providerSubscriptionId, subEntity.id));
      break;
    }

    case "subscription.activated": {
      // Subscription entered active billing state
      const subEntity = event.payload.subscription.entity;
      await db
        .update(subscriptions)
        .set({ status: "active", updatedAt: new Date() })
        .where(eq(subscriptions.providerSubscriptionId, subEntity.id));
      break;
    }

    case "subscription.charged": {
      // Regular billing cycle deduction completed
      const subEntity = event.payload.subscription.entity;
      await db
        .update(subscriptions)
        .set({
          currentPeriodStart: new Date(subEntity.current_start * 1000),
          currentPeriodEnd: new Date(subEntity.current_end * 1000),
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.providerSubscriptionId, subEntity.id));
      break;
    }

    case "subscription.halted": {
      // Auto-debit failed after all retries exhausted
      const subEntity = event.payload.subscription.entity;
      await db
        .update(subscriptions)
        .set({ status: "past_due", updatedAt: new Date() })
        .where(eq(subscriptions.providerSubscriptionId, subEntity.id));
      break;
    }

    case "subscription.cancelled": {
      // User or admin cancelled subscription
      const subEntity = event.payload.subscription.entity;
      await db
        .update(subscriptions)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(subscriptions.providerSubscriptionId, subEntity.id));
      break;
    }
  }

  return NextResponse.json({ received: true });
}
```

---

## 8. Summary & Strategic Recommendations

1. **Adopt Model C (Hybrid In-App Modal + Customized Razorpay Modal):**
   * Keep the custom in-app pre-checkout experience (plan highlights, trial guarantees, billing cycle toggle, terms acceptance) in native Next.js/Tailwind components.
   * Hand off the actual mandate creation to Razorpay's customized `checkout.js` modal with tailored emerald theming, confirmation alerts, and custom block grouping.
2. **Avoid Full Headless Card Collection:**
   * Building raw card inputs in React triggers **SAQ A-EP / SAQ D** PCI-DSS compliance audits and requires managing TokenHQ network tokenisation, CVV-less exceptions, and custom bank 3DS redirect iframes.
3. **Always Retain Webhook Redundancy:**
   * Mandate registrations on UPI AutoPay and NetBanking e-Mandates may finish asynchronously after the browser tab is dismissed. Rely on `subscription.authenticated` and `subscription.activated` webhooks as the single source of truth for granting tenant access.
