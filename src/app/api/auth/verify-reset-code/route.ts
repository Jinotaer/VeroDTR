import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const verifySchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, "Code must be 6 digits."),
});

function hashCode(email: string, code: string): string {
  return crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter the 6-digit verification code." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const code = parsed.data.code.trim();

    const record = await prisma.passwordResetCode.findFirst({
      where: {
        email,
        usedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record) {
      return NextResponse.json(
        { error: "No active reset code found. Please request a new code." },
        { status: 400 }
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      await prisma.passwordResetCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      return NextResponse.json(
        { error: "This verification code has expired. Please request a new code." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      await prisma.passwordResetCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please request a new code." },
        { status: 429 }
      );
    }

    const expectedHash = hashCode(email, code);
    if (record.codeHash !== expectedHash) {
      await prisma.passwordResetCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json(
        { error: "Incorrect verification code. Please check your Gmail and try again." },
        { status: 400 }
      );
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    await prisma.passwordResetCode.update({
      where: { id: record.id },
      data: { resetToken },
    });

    return NextResponse.json({ ok: true, resetToken });
  } catch (err) {
    console.error("Verify reset code error:", err);
    return NextResponse.json({ error: "Could not verify code." }, { status: 500 });
  }
}
