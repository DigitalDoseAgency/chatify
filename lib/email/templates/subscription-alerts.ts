import { renderBaseEmailLayout, escapeHtml } from "./base-layout";

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface PlanExpiryEmailData {
  userName?: string;
  planName: string;
  expiryDate: string | Date;
  billingUrl?: string;
  customNote?: string;
}

function formatDate(date: string | Date): string {
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(date);
  }
}

/**
 * 1. 3-Day Plan Expiry Warning Template
 */
export function render3DayExpiryEmail(data: PlanExpiryEmailData): RenderedEmail {
  const {
    userName = "Valued Customer",
    planName,
    expiryDate,
    billingUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in") + "/dashboard",
    customNote,
  } = data;

  const formattedDate = formatDate(expiryDate);
  const subject = `Notice: Your ${planName} plan expires in 3 days`;

  const contentHtml = `
    <!-- Status Badge -->
    <div style="margin-bottom: 20px;">
      <span style="display: inline-block; background-color: #fef3c7; color: #92400e; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; letter-spacing: 0.03em; text-transform: uppercase;">
        Renewal Notice &middot; 3 Days Remaining
      </span>
    </div>

    <!-- Heading -->
    <h1 style="font-size: 22px; font-weight: 700; color: #0f172a; margin: 0 0 14px 0; letter-spacing: -0.02em;">
      Your subscription renews soon
    </h1>

    <p style="font-size: 15px; color: #334155; margin: 0 0 20px 0; line-height: 1.6;">
      Hello <strong>${escapeHtml(userName)}</strong>,
    </p>

    <p style="font-size: 14px; color: #334155; margin: 0 0 24px 0; line-height: 1.6;">
      This is a friendly reminder that your <strong>${escapeHtml(planName)}</strong> plan is scheduled to expire on <strong>${escapeHtml(formattedDate)}</strong>. To maintain uninterrupted WhatsApp broadcast campaigns, automated flows, and customer conversations, please ensure your plan is renewed before the expiration date.
    </p>

    <!-- Plan Summary Card -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 24px;">
      <tr>
        <td style="padding: 16px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size: 13px; color: #64748b; padding-bottom: 6px;">Current Plan Tier:</td>
              <td align="right" style="font-size: 14px; font-weight: 600; color: #0f172a; padding-bottom: 6px;">${escapeHtml(planName)}</td>
            </tr>
            <tr>
              <td style="font-size: 13px; color: #64748b;">Scheduled Expiry:</td>
              <td align="right" style="font-size: 14px; font-weight: 600; color: #d97706;">${escapeHtml(formattedDate)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    ${
      customNote
        ? `
      <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 12px 16px; margin-bottom: 24px; border-radius: 0 6px 6px 0;">
        <p style="font-size: 12px; font-weight: 600; color: #1e40af; margin: 0 0 4px 0; text-transform: uppercase;">Note from Support:</p>
        <p style="font-size: 13px; color: #1e3a8a; margin: 0; line-height: 1.5;">${escapeHtml(customNote)}</p>
      </div>
    `
        : ""
    }

    <!-- Call to Action -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding: 8px 0 16px 0;">
          <a href="${escapeHtml(billingUrl)}" class="responsive-button" style="display: inline-block; background-color: #075e54; color: #ffffff; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 1px 2px 0 rgba(7, 94, 84, 0.2);">
            Review &amp; Renew Subscription &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const html = renderBaseEmailLayout({
    title: subject,
    previewText: `Your ${planName} plan expires on ${formattedDate}. Renew to keep automations active.`,
    contentHtml,
  });

  const text = `Hello ${userName},

This is a reminder that your ${planName} plan is scheduled to expire on ${formattedDate}.
To maintain uninterrupted WhatsApp broadcast campaigns and live chats, please renew your plan.

Review & Renew Subscription:
${billingUrl}

${customNote ? `\nNote from Support:\n${customNote}\n` : ""}

Regards,
WhatsApp Portal Team`;

  return { subject, html, text };
}

/**
 * 2. 1-Day Urgent Plan Expiry Warning Template
 */
export function render1DayUrgentExpiryEmail(data: PlanExpiryEmailData): RenderedEmail {
  const {
    userName = "Valued Customer",
    planName,
    expiryDate,
    billingUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in") + "/dashboard",
    customNote,
  } = data;

  const formattedDate = formatDate(expiryDate);
  const subject = `Urgent: Your ${planName} plan expires tomorrow`;

  const contentHtml = `
    <!-- Urgent Status Badge -->
    <div style="margin-bottom: 20px;">
      <span style="display: inline-block; background-color: #fee2e2; color: #991b1b; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; letter-spacing: 0.03em; text-transform: uppercase;">
        Urgent &middot; 24 Hours Left
      </span>
    </div>

    <!-- Heading -->
    <h1 style="font-size: 22px; font-weight: 700; color: #0f172a; margin: 0 0 14px 0; letter-spacing: -0.02em;">
      Action required: Your plan expires tomorrow
    </h1>

    <p style="font-size: 15px; color: #334155; margin: 0 0 20px 0; line-height: 1.6;">
      Hello <strong>${escapeHtml(userName)}</strong>,
    </p>

    <p style="font-size: 14px; color: #334155; margin: 0 0 24px 0; line-height: 1.6;">
      Your <strong>${escapeHtml(planName)}</strong> plan will expire in 24 hours on <strong>${escapeHtml(formattedDate)}</strong>. If not renewed, your workspace will enter the grace period, and outgoing WhatsApp marketing campaigns and interactive chatbot flows will be temporarily halted.
    </p>

    <!-- Urgency Card -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; margin-bottom: 24px;">
      <tr>
        <td style="padding: 16px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size: 13px; color: #9f1239; padding-bottom: 6px;">Subscription Plan:</td>
              <td align="right" style="font-size: 14px; font-weight: 600; color: #881337; padding-bottom: 6px;">${escapeHtml(planName)}</td>
            </tr>
            <tr>
              <td style="font-size: 13px; color: #9f1239;">Expiry Timestamp:</td>
              <td align="right" style="font-size: 14px; font-weight: 700; color: #dc2626;">Tomorrow (${escapeHtml(formattedDate)})</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    ${
      customNote
        ? `
      <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 12px 16px; margin-bottom: 24px; border-radius: 0 6px 6px 0;">
        <p style="font-size: 12px; font-weight: 600; color: #1e40af; margin: 0 0 4px 0; text-transform: uppercase;">Note from Support:</p>
        <p style="font-size: 13px; color: #1e3a8a; margin: 0; line-height: 1.5;">${escapeHtml(customNote)}</p>
      </div>
    `
        : ""
    }

    <!-- Call to Action -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding: 8px 0 16px 0;">
          <a href="${escapeHtml(billingUrl)}" class="responsive-button" style="display: inline-block; background-color: #dc2626; color: #ffffff; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 1px 2px 0 rgba(220, 38, 38, 0.2);">
            Renew Subscription Immediately &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const html = renderBaseEmailLayout({
    title: subject,
    previewText: `Final warning: Your ${planName} plan expires tomorrow. Renew to avoid disruption.`,
    contentHtml,
  });

  const text = `URGENT: Hello ${userName},

Your ${planName} plan will expire in 24 hours on ${formattedDate}.
To prevent your WhatsApp campaigns and automations from pausing, please renew your subscription immediately.

Renew Now:
${billingUrl}

${customNote ? `\nNote from Support:\n${customNote}\n` : ""}

Regards,
WhatsApp Portal Team`;

  return { subject, html, text };
}

/**
 * 3. Plan Expired / Grace Period Notice Template
 */
export function renderPlanExpiredEmail(data: PlanExpiryEmailData): RenderedEmail {
  const {
    userName = "Valued Customer",
    planName,
    expiryDate,
    billingUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in") + "/dashboard",
    customNote,
  } = data;

  const formattedDate = formatDate(expiryDate);
  const subject = `Notice: Your ${planName} plan has expired`;

  const contentHtml = `
    <!-- Expired Status Badge -->
    <div style="margin-bottom: 20px;">
      <span style="display: inline-block; background-color: #ffedd5; color: #9a3412; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; letter-spacing: 0.03em; text-transform: uppercase;">
        Plan Expired &middot; Grace Period Active
      </span>
    </div>

    <!-- Heading -->
    <h1 style="font-size: 22px; font-weight: 700; color: #0f172a; margin: 0 0 14px 0; letter-spacing: -0.02em;">
      Your plan has expired
    </h1>

    <p style="font-size: 15px; color: #334155; margin: 0 0 20px 0; line-height: 1.6;">
      Hello <strong>${escapeHtml(userName)}</strong>,
    </p>

    <p style="font-size: 14px; color: #334155; margin: 0 0 24px 0; line-height: 1.6;">
      Your <strong>${escapeHtml(planName)}</strong> plan concluded on <strong>${escapeHtml(formattedDate)}</strong>. Your workspace has entered a 7-day grace period. During this window, your customer chat history remains preserved, but new broadcast campaigns cannot be launched.
    </p>

    <p style="font-size: 14px; color: #334155; margin: 0 0 24px 0; line-height: 1.6;">
      Renewing your subscription will instantly restore full workspace features with no loss of existing contact data or WABA phone number connections.
    </p>

    ${
      customNote
        ? `
      <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 12px 16px; margin-bottom: 24px; border-radius: 0 6px 6px 0;">
        <p style="font-size: 12px; font-weight: 600; color: #1e40af; margin: 0 0 4px 0; text-transform: uppercase;">Note from Support:</p>
        <p style="font-size: 13px; color: #1e3a8a; margin: 0; line-height: 1.5;">${escapeHtml(customNote)}</p>
      </div>
    `
        : ""
    }

    <!-- Call to Action -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding: 8px 0 16px 0;">
          <a href="${escapeHtml(billingUrl)}" class="responsive-button" style="display: inline-block; background-color: #ea580c; color: #ffffff; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 1px 2px 0 rgba(234, 88, 12, 0.2);">
            Reactivate Plan Now &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const html = renderBaseEmailLayout({
    title: subject,
    previewText: `Your ${planName} plan has expired. Reactivate to restore full workspace features.`,
    contentHtml,
  });

  const text = `Hello ${userName},

Your ${planName} plan concluded on ${formattedDate}.
Your workspace is currently in the 7-day grace period.

Reactivate your plan to restore full messaging capabilities:
${billingUrl}

${customNote ? `\nNote from Support:\n${customNote}\n` : ""}

Regards,
WhatsApp Portal Team`;

  return { subject, html, text };
}

export interface CustomAdminNoticeData {
  userName?: string;
  subject: string;
  message: string;
  actionUrl?: string;
  actionText?: string;
}

/**
 * 4. Custom Administrative Notice Template
 */
export function renderCustomAdminNoticeEmail(data: CustomAdminNoticeData): RenderedEmail {
  const {
    userName = "Valued Customer",
    subject,
    message,
    actionUrl,
    actionText = "Open Portal",
  } = data;

  const contentHtml = `
    <!-- Status Badge -->
    <div style="margin-bottom: 20px;">
      <span style="display: inline-block; background-color: #f0fdf4; color: #15803d; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; letter-spacing: 0.03em; text-transform: uppercase;">
        Administrative Notice
      </span>
    </div>

    <!-- Heading -->
    <h1 style="font-size: 20px; font-weight: 700; color: #0f172a; margin: 0 0 14px 0; letter-spacing: -0.02em;">
      ${escapeHtml(subject)}
    </h1>

    <p style="font-size: 15px; color: #334155; margin: 0 0 16px 0; line-height: 1.6;">
      Hello <strong>${escapeHtml(userName)}</strong>,
    </p>

    <!-- Message Body (Preserves linebreaks safely) -->
    <div style="font-size: 14px; color: #334155; line-height: 1.6; margin-bottom: 24px;">
      ${message
        .split("\n\n")
        .map((p) => `<p style="margin: 0 0 14px 0;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
        .join("")}
    </div>

    ${
      actionUrl
        ? `
      <!-- Call to Action -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td align="center" style="padding: 8px 0 16px 0;">
            <a href="${escapeHtml(actionUrl)}" class="responsive-button" style="display: inline-block; background-color: #075e54; color: #ffffff; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-decoration: none;">
              ${escapeHtml(actionText)} &rarr;
            </a>
          </td>
        </tr>
      </table>
    `
        : ""
    }
  `;

  const html = renderBaseEmailLayout({
    title: subject,
    previewText: message.slice(0, 100),
    contentHtml,
  });

  const text = `Hello ${userName},

${message}

${actionUrl ? `\n${actionText}: ${actionUrl}\n` : ""}

Regards,
WhatsApp Portal Team`;

  return { subject, html, text };
}
