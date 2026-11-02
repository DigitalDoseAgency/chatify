import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { insertEmailLog } from "@/lib/db/queries/emails";
import type { EmailCategory, EmailLog } from "@/lib/db/schema/emails";

/**
 * Mailer Configuration Options
 */
export interface MailerConfig {
  user: string;
  appPassword: string;
  fromName: string;
}

/**
 * Retrieves Gmail SMTP credentials from environment variables.
 */
export function getMailerConfig(): MailerConfig | null {
  const user = process.env.GMAIL_USER?.trim();
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, ""); // Strip any whitespace from app password
  const fromName = process.env.EMAIL_FROM_NAME?.trim() || "WhatsApp Portal";

  if (!user || !appPassword) {
    return null;
  }

  return { user, appPassword, fromName };
}

let cachedTransporter: Transporter | null = null;

/**
 * Returns a singleton Nodemailer transporter configured for Gmail SMTP.
 */
export function getTransporter(): Transporter | null {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const config = getMailerConfig();
  if (!config) {
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true, // SSL
    auth: {
      user: config.user,
      pass: config.appPassword,
    },
    // Prevent hanging on network dropouts
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

/**
 * Verifies whether the Gmail SMTP credentials are valid and connection succeeds.
 * Useful for health checks or setup verification.
 */
export async function verifySmtpConnection(): Promise<{ success: boolean; error?: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      success: false,
      error: "GMAIL_USER or GMAIL_APP_PASSWORD environment variable is missing.",
    };
  }

  try {
    await transporter.verify();
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("[verifySmtpConnection] SMTP verification failed:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Input options for sending an email.
 */
export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  category: EmailCategory;
  milestone?: string;
  recipientUserId?: string;
  senderAdminId?: string;
  metadata?: Record<string, unknown>;
  replyTo?: string;
}

/**
 * Return result from sendEmail.
 */
export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  log?: EmailLog;
  error?: string;
}

/**
 * Dispatches an outbound email via Gmail SMTP and records an immutable audit record in email_logs.
 * Never throws uncaught errors to caller; always returns structured result.
 */
export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const {
    to,
    subject,
    html,
    text,
    category,
    milestone,
    recipientUserId,
    senderAdminId,
    metadata = {},
    replyTo,
  } = options;

  const normalizedTo = to.toLowerCase().trim();
  const config = getMailerConfig();
  const transporter = getTransporter();

  // 1. Guard against missing credentials
  if (!config || !transporter) {
    const errorMsg = "Gmail SMTP is not configured. Missing GMAIL_USER or GMAIL_APP_PASSWORD.";
    console.warn(`[sendEmail] ${errorMsg}`);

    try {
      const log = await insertEmailLog({
        recipientEmail: normalizedTo,
        recipientUserId,
        senderAdminId,
        category,
        milestone,
        subject,
        status: "failed",
        errorMessage: errorMsg,
        metadata: {
          ...metadata,
          reason: "missing_credentials",
        },
      });

      return { success: false, error: errorMsg, log };
    } catch (logErr) {
      console.error("[sendEmail] Failed to persist failed email log:", logErr);
      return { success: false, error: errorMsg };
    }
  }

  const fromAddress = `"${config.fromName}" <${config.user}>`;

  // Generate plain text fallback if not provided
  const plainText = text || html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  try {
    // 2. Perform direct synchronous send
    const info = await transporter.sendMail({
      from: fromAddress,
      to: normalizedTo,
      subject,
      html,
      text: plainText,
      replyTo: replyTo || config.user,
    });

    console.log(`[sendEmail] Email successfully sent to ${normalizedTo} (MessageID: ${info.messageId})`);

    // 3. Record success in email_logs
    const log = await insertEmailLog({
      recipientEmail: normalizedTo,
      recipientUserId,
      senderAdminId,
      category,
      milestone,
      subject,
      status: "sent",
      sentAt: new Date(),
      metadata: {
        ...metadata,
        messageId: info.messageId,
      },
    });

    return {
      success: true,
      messageId: info.messageId,
      log,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`[sendEmail] Failed to send email to ${normalizedTo}:`, errorMsg);

    // 4. Record failure in email_logs
    try {
      const log = await insertEmailLog({
        recipientEmail: normalizedTo,
        recipientUserId,
        senderAdminId,
        category,
        milestone,
        subject,
        status: "failed",
        errorMessage: errorMsg,
        metadata: {
          ...metadata,
          rawError: errorMsg,
        },
      });

      return {
        success: false,
        error: errorMsg,
        log,
      };
    } catch (logErr) {
      console.error("[sendEmail] Failed to log email failure:", logErr);
      return {
        success: false,
        error: errorMsg,
      };
    }
  }
}
