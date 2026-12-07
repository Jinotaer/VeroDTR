import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

export interface SendMailResult {
  sent: boolean;
  devFallback: boolean;
}

export type SendResetCodeResult = SendMailResult;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSmtpConfig() {
  const smtpUser = (process.env.GMAIL_USER || process.env.SMTP_USER || "").trim();
  const rawPass = (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || "").trim();
  const smtpPass = rawPass.replace(/\s+/g, "");
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpFrom = (process.env.SMTP_FROM || "").trim() || `"VeroDTR" <${smtpUser}>`;
  if (!smtpUser || !smtpPass) return null;

  const transporter = smtpHost
    ? nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      })
    : nodemailer.createTransport({
        service: "gmail",
        auth: { user: smtpUser, pass: smtpPass },
      });

  return { transporter, smtpFrom };
}

export async function sendPasswordResetCodeEmail(
  toEmail: string,
  fullName: string,
  code: string
): Promise<SendResetCodeResult> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    console.log(
      `\n[VeroDTR Password Reset — Dev Mode]\n  To: ${toEmail}\n  6-Digit Verification Code: ${code}\n  (Add GMAIL_USER/GMAIL_APP_PASSWORD or SMTP_USER/SMTP_PASS to .env to deliver via SMTP)\n`
    );
    return { sent: false, devFallback: true };
  }

  const { transporter, smtpFrom } = smtp;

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

export interface CohortInviteEmailInput {
  toEmail: string;
  cohortName: string;
  academicTerm: string;
  requiredHours: number;
  inviteCode: string;
  joinUrl: string;
  coordinatorName: string;
  departmentName: string;
}

export async function sendCohortInviteEmail(
  input: CohortInviteEmailInput
): Promise<SendMailResult> {
  const smtp = getSmtpConfig();
  if (!smtp) {
    console.log(
      `\n[VeroDTR Cohort Invite — Dev Mode]\n  To: ${input.toEmail}\n  Cohort: ${input.cohortName} (${input.inviteCode})\n  Join URL: ${input.joinUrl}\n`
    );
    return { sent: false, devFallback: true };
  }

  const { transporter, smtpFrom } = smtp;
  const logoPath = path.join(process.cwd(), "public", "brand", "icon-192.png");
  const hasLogo = fs.existsSync(logoPath);

  const safeCohort = escapeHtml(input.cohortName);
  const safeTerm = escapeHtml(input.academicTerm);
  const safeCode = escapeHtml(input.inviteCode);
  const safeCoordinator = escapeHtml(input.coordinatorName);
  const safeDept = escapeHtml(input.departmentName);
  const safeUrl = escapeHtml(input.joinUrl);

  await transporter.sendMail({
    from: smtpFrom,
    to: input.toEmail,
    subject: `You're invited to join ${input.cohortName} on VeroDTR`,
    text: `Hi,\n\n${input.coordinatorName} (${input.departmentName}) invited you to join the OJT cohort "${input.cohortName}" (${input.academicTerm} · ${input.requiredHours} hrs) on VeroDTR.\n\nJoin directly: ${input.joinUrl}\nOr enter invite code: ${input.inviteCode}\n\n— VeroDTR`,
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
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; color: #0B1221; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 16px;">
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
        <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 700; color: #0B1221;">OJT Cohort Invitation</h2>
        <p style="margin: 0 0 18px 0; font-size: 14px; color: #475569; line-height: 1.55;">
          <strong>${safeCoordinator}</strong> (${safeDept}) invited you to enroll in <strong>${safeCohort}</strong> (${safeTerm} · ${input.requiredHours} required hours).
        </p>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 16px; margin-bottom: 20px;">
          <div style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #64748B; margin-bottom: 4px;">Cohort Join Code</div>
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 22px; font-weight: 800; letter-spacing: 0.12em; color: #1D4ED8;">${safeCode}</div>
        </div>
        <a href="${safeUrl}" style="display: inline-block; background: #2563EB; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 999px; margin-bottom: 18px;">
          Join ${safeCohort}
        </a>
        <p style="margin: 0; font-size: 12px; color: #64748B; line-height: 1.5;">
          If the button doesn&apos;t work, copy this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563EB; word-break: break-all;">${safeUrl}</a>
        </p>
      </div>
    `,
  });

  return { sent: true, devFallback: false };
}
