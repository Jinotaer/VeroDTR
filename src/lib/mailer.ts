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
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();

  if (!gmailUser || !gmailPass) {
    console.log(
      `\n[VeroDTR Password Reset — Dev Mode]\n  To: ${toEmail}\n  6-Digit Verification Code: ${code}\n  (Add GMAIL_USER and GMAIL_APP_PASSWORD to .env to deliver via Gmail SMTP)\n`
    );
    return { sent: false, devFallback: true };
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  });

  await transporter.sendMail({
    from: `"VeroDTR" <${gmailUser}>`,
    to: toEmail,
    subject: `${code} is your VeroDTR password reset code`,
    text: `Hi ${fullName},\n\nYour VeroDTR password reset verification code is: ${code}\n\nThis code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.\n\n— VeroDTR`,
    html: `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; color: #0B1221; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 16px;">
        <div style="font-size: 18px; font-weight: 700; color: #2563EB; margin-bottom: 12px;">VeroDTR</div>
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
