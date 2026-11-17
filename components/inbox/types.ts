export interface ConversationItemData {
  id: number;
  userId: string;
  customerPhoneNumber: string;
  message: string;
  status: "open" | "closed";
  whatsappMessageId?: string | null;
  whatsappMessageType?: string | null;
  unreadCount: number;
  lastMessageAt: string | Date;
  contactId?: string | null;
  contactName?: string | null;
  contactCategory?: string | null;
  contactCompany?: string | null;
  contactLocation?: string | null;
  contactAge?: number | null;
  contactGender?: "male" | "female" | "other" | null;
  contactCreatedAt?: string | Date | null;
  createdAt?: string | Date;

  // Click to WhatsApp (CTWA) Ad Referral & Attribution
  referralSourceId?: string | null;
  referralSourceType?: string | null;
  referralSourceUrl?: string | null;
  referralHeadline?: string | null;
  referralBody?: string | null;
  referralMediaType?: string | null;
  referralImageUrl?: string | null;
  referralVideoUrl?: string | null;
  ctwaClid?: string | null;
  isFreeWindowActive?: boolean;
  freeWindowExpiresAt?: string | Date | null;
}

export interface QuotedMessageContext {
  metaMessageId?: string | null;
  dbMessageId?: string | null;
  senderName: string;
  senderPhone?: string | null;
  snippet: string;
  messageType: string;
  mediaUrl?: string | null;
  forwarded?: boolean;
  frequentlyForwarded?: boolean;
  referredProduct?: {
    catalogId: string;
    productRetailerId: string;
  };
}

export interface MessageItemData {
  id: string;
  conversationId: number;
  contactId?: string | null;
  businessId: string;
  direction: "inbound" | "outbound";
  messageType: "text" | "template" | "image" | "video" | "audio" | "document" | string;
  content: string | null;
  mediaUrl?: string | null;
  mediaMimeType?: string | null;
  metaMediaId?: string | null;
  duration?: number | null;
  flowSessionId?: string | null;
  metaMessageId?: string | null;
  whatsappMessageId?: string | null;
  status: "pending" | "sent" | "delivered" | "read" | "failed" | string;
  errorCode?: string | null;
  errorMessage?: string | null;
  metadata?: (Record<string, unknown> & { replyTo?: QuotedMessageContext }) | null;
  createdAt: string | Date;
  updatedAt?: string | Date | null;
  isOptimistic?: boolean;
}

export interface CustomerServiceWindowState {
  isActive: boolean;
  hoursRemaining: number;
  lastInboundAt?: string | Date | null;
}

export interface MediaAttachment {
  mediaUrl: string;
  mediaType: "image" | "video" | "audio" | "document" | "sticker";
  mediaMimeType: string;
  filename?: string;
  duration?: number;
  mediaId?: string;
  isVoiceNote?: boolean;
}

/**
 * Format international phone number for clean display
 */
export function formatDisplayPhoneNumber(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  const cleaned = rawPhone.replace(/\D/g, "");
  if (!cleaned) return rawPhone;

  // India: +91 XXXXX XXXXX (12 digits)
  if (cleaned.startsWith("91") && cleaned.length === 12) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }
  // US / Canada: +1 (XXX) XXX-XXXX (11 digits)
  if (cleaned.startsWith("1") && cleaned.length === 11) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }
  // UK: +44 XXXX XXXXXX
  if (cleaned.startsWith("44") && cleaned.length >= 11) {
    return `+44 ${cleaned.slice(2, 6)} ${cleaned.slice(6)}`;
  }
  // Australia: +61 XXX XXX XXX
  if (cleaned.startsWith("61") && cleaned.length === 11) {
    return `+61 ${cleaned.slice(2, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8)}`;
  }
  // General: +<country> <rest>
  if (cleaned.length > 10) {
    const ccLen = cleaned.length - 10;
    return `+${cleaned.slice(0, ccLen)} ${cleaned.slice(ccLen, ccLen + 5)} ${cleaned.slice(ccLen + 5)}`;
  }

  return `+${cleaned}`;
}

/**
 * Deterministic avatar color generation based on name or phone
 */
export function getAvatarColor(seed: string | null | undefined): { bg: string; text: string; border: string } {
  const palettes = [
    { bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200" },
    { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200/80" },
    { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200/80" },
    { bg: "bg-zinc-100", text: "text-zinc-700", border: "border-zinc-200" },
    { bg: "bg-teal-50", text: "text-teal-700", border: "border-teal-200/80" },
    { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200/80" },
    { bg: "bg-stone-100", text: "text-stone-700", border: "border-stone-200" },
    { bg: "bg-neutral-100", text: "text-neutral-700", border: "border-neutral-200" },
  ];

  if (!seed) return palettes[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % palettes.length;
  return palettes[index];
}

/**
 * Format relative time for chat list and headers
 */
export function formatRelativeTime(dateVal: string | Date | undefined | null): string {
  if (!dateVal) return "";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) return "Yesterday";

    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}
