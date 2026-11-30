import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetCodeEmail } from "@/lib/mailer";

const MAX_REQUESTS_PER_WINDOW = 3;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const requestSchema = z.object({
  email: z.string().email(),
});

function hashCode(email: string, code: string): string {
  return crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, fullName: true, email: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "No VeroDTR account was found with that email address." },
        { status: 404 }
      );
    }

    // Database-backed rate limit: max 3 reset code requests per 15 minutes per email
    const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
    const recentCodes = await prisma.passwordResetCode.findMany({
      where: {
        email,
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });

    if (recentCodes.length >= MAX_REQUESTS_PER_WINDOW) {
      const oldestMs = recentCodes[0].createdAt.getTime();
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldestMs + RATE_LIMIT_WINDOW_MS - Date.now()) / 1000)
      );
      const waitMins = Math.ceil(retryAfterSec / 60);
      return NextResponse.json(
        {
          error: `Too many reset code requests (limit: ${MAX_REQUESTS_PER_WINDOW} per 15 minutes). Please try again in ${waitMins} minute${waitMins === 1 ? "" : "s"}.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSec) },
        }
      );
    }

    // Invalidate any previous unused codes for this email
    await prisma.passwordResetCode.updateMany({
      where: { email, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await prisma.passwordResetCode.create({
      data: {
        email,
        codeHash: hashCode(email, code),
        expiresAt,
      },
    });

    const mailResult = await sendPasswordResetCodeEmail(user.email, user.fullName, code);

    return NextResponse.json({
      ok: true,
      sent: mailResult.sent,
      devFallback: mailResult.devFallback,
      // Only return devCode in non-production when Gmail SMTP is not yet configured
      ...(mailResult.devFallback && process.env.NODE_ENV !== "production" ? { devCode: code } : {}),
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Failed to send verification code. Check your Gmail SMTP settings in .env." },
      { status: 500 }
    );
  }
}
