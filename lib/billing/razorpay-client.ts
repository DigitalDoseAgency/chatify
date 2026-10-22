/**
 * Client-safe Razorpay Checkout helpers and configurations.
 * This file contains NO server-side secrets, NO Node.js core modules (crypto, net, tls, fs),
 * and NO database dependencies, allowing safe importing into Next.js "use client" components.
 */

export interface RazorpayCheckoutOptionsParams {
  keyId: string;
  subscriptionId: string;
  planName: string;
  trialDays?: number;
  user?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  };
  handler?: (response: {
    razorpay_payment_id: string;
    razorpay_subscription_id: string;
    razorpay_signature: string;
  }) => void;
  onDismiss?: () => void;
  logoUrl?: string;
}

export interface RazorpayCheckoutConfig {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  image?: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: {
    color: string;
    backdrop_color: string;
    hide_topbar: boolean;
  };
  modal: {
    backdropclose: boolean;
    confirm_close: boolean;
    escape: boolean;
    handleback: boolean;
    animation: boolean;
    ondismiss?: () => void;
  };
  config: {
    display: {
      blocks: {
        upi_mandate: {
          name: string;
          instruments: Array<{ method: string }>;
        };
        cards_mandate: {
          name: string;
          instruments: Array<{ method: string }>;
        };
        netbanking_mandate: {
          name: string;
          instruments: Array<{ method: string; banks?: string[] }>;
        };
      };
      sequence: string[];
      preferences: {
        show_default_blocks: boolean;
      };
    };
  };
  handler?: (response: any) => void;
}

/**
 * Builds the customized Razorpay checkout options object for subscriptions.
 * Applies WhatsApp Emerald theme (#008069), dismissal guards (backdropclose: false, confirm_close: true),
 * and curated display blocks prioritizing UPI AutoPay, followed by Cards and NetBanking.
 */
export function buildRazorpayCheckoutOptions(
  params: RazorpayCheckoutOptionsParams
): RazorpayCheckoutConfig {
  const trialText = params.trialDays && params.trialDays > 0 ? ` (${params.trialDays}-Day Free Trial)` : "";

  return {
    key: params.keyId,
    subscription_id: params.subscriptionId,
    name: "WhatsApp Portal",
    description: `${params.planName}${trialText}`,
    image: params.logoUrl || "/logo.png",
    prefill: {
      name: params.user?.name || "",
      email: params.user?.email || "",
      contact: params.user?.phone || "",
    },
    theme: {
      color: "#008069",
      backdrop_color: "rgba(15, 23, 42, 0.75)",
      hide_topbar: false,
    },
    modal: {
      backdropclose: false,
      confirm_close: true,
      escape: true,
      handleback: true,
      animation: true,
      ondismiss: params.onDismiss,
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
            instruments: [
              {
                method: "netbanking",
                banks: ["HDFC", "ICIC", "SBIN", "UTIB", "KKBK"],
              },
            ],
          },
        },
        sequence: ["block.upi_mandate", "block.cards_mandate", "block.netbanking_mandate"],
        preferences: {
          show_default_blocks: false,
        },
      },
    },
    handler: params.handler,
  };
}
