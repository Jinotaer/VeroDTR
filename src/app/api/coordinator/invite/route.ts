import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateInviteCode, getSessionUser } from "@/lib/auth";

const updateInviteSchema = z.object({
  action: z.enum(["regenerate", "update"]).default("update"),
  departmentName: z.string().min(2).max(120).optional(),
});

async function ensureCoordinatorInviteCode(userId: string, dept?: string | null, existingCode?: string | null) {
  if (existingCode) return existingCode;
  for (let i = 0; i < 6; i++) {
    const candidate = generateInviteCode(dept);
    const conflict = await prisma.user.findUnique({ where: { inviteCode: candidate } });
    if (!conflict) {
      await prisma.user.update({
        where: { id: userId },
        data: { inviteCode: candidate },
      });
      return candidate;
    }
  }
  const fallback = generateInviteCode("DEPT");
  await prisma.user.update({ where: { id: userId }, data: { inviteCode: fallback } });
  return fallback;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const inviteCode = await ensureCoordinatorInviteCode(
    user.id,
    user.departmentName,
    user.inviteCode
  );
  const studentCount = await prisma.studentProfile.count({
    where: { coordinatorId: user.id },
  });

  return NextResponse.json({
    departmentName: user.departmentName || "OJT Department",
    inviteCode,
    coordinatorName: user.fullName,
    studentCount,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = updateInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const nextDept = parsed.data.departmentName?.trim() || user.departmentName || "OJT Department";
  let nextCode = user.inviteCode;

  if (parsed.data.action === "regenerate" || !nextCode) {
    for (let i = 0; i < 6; i++) {
      const candidate = generateInviteCode(nextDept);
      const conflict = await prisma.user.findUnique({ where: { inviteCode: candidate } });
      if (!conflict) {
        nextCode = candidate;
        break;
      }
    }
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      departmentName: nextDept,
      inviteCode: nextCode,
    },
    select: {
      departmentName: true,
      inviteCode: true,
      fullName: true,
    },
  });

  return NextResponse.json({
    departmentName: updated.departmentName,
    inviteCode: updated.inviteCode,
    coordinatorName: updated.fullName,
  });
}
