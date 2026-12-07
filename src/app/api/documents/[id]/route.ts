import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const verifySchema = z.object({
  status: z.enum(["UPLOADED", "VERIFIED", "REJECTED"]),
  remarks: z.string().max(500).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Only OJT coordinators can verify compliance documents." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.complianceDocument.findUnique({
    where: { id },
    include: { student: { select: { coordinatorId: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (existing.student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const updated = await prisma.complianceDocument.update({
    where: { id },
    data: {
      status: parsed.data.status,
      remarks: parsed.data.remarks ?? null,
      verifiedById: user.id,
      verifiedAt: new Date(),
    },
  });

  return NextResponse.json({ document: updated });
}
