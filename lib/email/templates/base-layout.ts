/**
 * Base Responsive Email Layout Wrapper
 * Produces clean, bulletproof HTML compatible with modern mobile/desktop clients and legacy Outlook.
 * Uses inline styles, table-based responsive containers, and semantic typography.
 */

export interface BaseEmailLayoutOptions {
  title: string;
  previewText?: string;
  contentHtml: string;
  appUrl?: string;
  supportEmail?: string;
}

export function renderBaseEmailLayout(options: BaseEmailLayoutOptions): string {
  const {
    title,
    previewText = title,
    contentHtml,
    appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in",
    supportEmail = process.env.GMAIL_USER || "support@digitaldose.in",
  } = options;

  const currentYear = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <title>${escapeHtml(title)}</title>
  <!--[if mso]>
  <style>
    table, td, p, a, h1, h2, h3 { font-family: Arial, sans-serif !important; }
  </style>
  <![endif]-->
  <style>
    body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
    table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    a { text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; padding: 12px !important; }
      .email-card { padding: 20px 16px !important; }
      .responsive-button { width: 100% !important; display: block !important; text-align: center !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; line-height: 1.6;">

  <!-- Hidden Preview Text -->
  <div style="display: none; max-height: 0px; overflow: hidden; mso-hide: all;">
    ${escapeHtml(previewText)}
    &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; width: 100%;">
    <tr>
      <td align="center" style="padding: 32px 16px 40px 16px;">
        
        <!-- Main Email Container -->
        <table role="presentation" class="email-container" width="580" cellpadding="0" cellspacing="0" style="max-width: 580px; width: 100%;">
          
          <!-- Header Branding -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <img src="${appUrl}/logo.png" alt="Chatify" width="44" height="44" style="display: block; width: 44px; height: 44px; margin-bottom: 10px; border-radius: 10px; outline: none; border: none; object-fit: contain;" />
                    <div style="font-size: 18px; font-weight: 700; color: #075e54; letter-spacing: -0.02em;">
                      Chatify
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Email Content Card -->
          <tr>
            <td class="email-card" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px 28px; box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.05);">
              ${contentHtml}
            </td>
          </tr>

          <!-- Professional Footer -->
          <tr>
            <td align="center" style="padding-top: 24px; font-size: 12px; color: #64748b; line-height: 1.5; text-align: center;">
              <p style="margin: 0 0 8px 0;">
                This is an automated operational notification regarding your WhatsApp SaaS Portal account.
              </p>
              <p style="margin: 0 0 12px 0;">
                Need help? Contact support at <a href="mailto:${escapeHtml(supportEmail)}" style="color: #075e54; font-weight: 600; text-decoration: underline;">${escapeHtml(supportEmail)}</a>
              </p>
              <p style="margin: 0; color: #94a3b8; font-size: 11px;">
                &copy; ${currentYear} WhatsApp Portal &middot; <a href="${escapeHtml(appUrl)}" style="color: #94a3b8; text-decoration: underline;">Dashboard</a>
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`;
}

/**
 * Escapes HTML characters for security.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
