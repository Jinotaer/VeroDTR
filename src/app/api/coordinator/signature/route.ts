import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const signatureSchema = z.object({
  signatureDataUrl: z
    .string()
    .startsWith("data:image/png;base64,", "Signature must be a PNG data URL.")
    .max(500_000),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ signatureDataUrl: user.signatureDataUrl ?? null });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Only coordinators can save a DTR digital signature." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = signatureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid PNG signature data." }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { signatureDataUrl: parsed.data.signatureDataUrl },
  });

  return NextResponse.json({ ok: true });
}
