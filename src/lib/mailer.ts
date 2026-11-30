import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

export interface SendResetCodeResult {
  sent: boolean;
  devFallback: boolean;
}

export async function sendPasswordResetCodeEmail(
  toEmail: string,
  fullName: string,
  code: string
): Promise<SendResetCodeResult> {
  const smtpUser = (process.env.GMAIL_USER || process.env.SMTP_USER || "").trim();
  const rawPass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || "").trim();
  const smtpPass = rawPass.replace(/\s+/g, "");
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpFrom = (process.env.SMTP_FROM || "").trim() || `"VeroDTR" <${smtpUser}>`;

  if (!smtpUser || !smtpPass) {
    console.log(
      `\n[VeroDTR Password Reset — Dev Mode]\n  To: ${toEmail}\n  6-Digit Verification Code: ${code}\n  (Add GMAIL_USER/GMAIL_APP_PASSWORD or SMTP_USER/SMTP_PASS to .env to deliver via SMTP)\n`
    );
    return { sent: false, devFallback: true };
  }

  const transporter = smtpHost
    ? nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })
    : nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

  const logoPath = path.join(process.cwd(), "public", "brand", "icon-192.png");
  const hasLogo = fs.existsSync(logoPath);

  await transporter.sendMail({
    from: smtpFrom,
    to: toEmail,
    subject: `${code} is your VeroDTR password reset code`,
    text: `Hi ${fullName},\n\nYour VeroDTR password reset verification code is: ${code}\n\nThis code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.\n\n— VeroDTR`,
    attachments: hasLogo
      ? [
          {
            filename: "verodtr-logo.png",
            path: logoPath,
            cid: "verodtr-logo",
            contentDisposition: "inline",
          },
        ]
      : [],
    html: `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; color: #0B1221; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 18px;">
          <tr>
            ${
              hasLogo
                ? `<td style="padding-right: 10px; vertical-align: middle;">
                    <img src="cid:verodtr-logo" alt="VeroDTR" width="32" height="32" style="display: block; width: 32px; height: 32px; border-radius: 8px;" />
                  </td>`
                : ""
            }
            <td style="vertical-align: middle; font-size: 18px; font-weight: 700; letter-spacing: -0.02em; color: #0B1221;">
              Vero<span style="color: #2563EB;">DTR</span>
            </td>
          </tr>
        </table>
        <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0B1221;">Password Reset Code</h2>
        <p style="margin: 0 0 20px 0; font-size: 14px; color: #475569; line-height: 1.5;">
          Hi ${fullName}, enter the 6-digit verification code below to reset your VeroDTR password.
        </p>
        <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #1D4ED8;">
            ${code}
          </span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #64748B; line-height: 1.5;">
          This code expires in <strong>15 minutes</strong>. If you didn&apos;t request a password reset, you can safely ignore this email.
        </p>
      </div>
    `,
  });

  return { sent: true, devFallback: false };
}
