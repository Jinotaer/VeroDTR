import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const updateSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "PENDING"]).optional(),
  supervisorRemarks: z.string().max(500).optional(),
  taskNote: z.string().max(1000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.attendanceLog.findUnique({
    where: { id },
    include: { student: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Attendance record not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  if (user.role === "STUDENT") {
    if (existing.student.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (existing.status === "APPROVED") {
      return NextResponse.json({ error: "Cannot edit an approved attendance log." }, { status: 409 });
    }
    const updated = await prisma.attendanceLog.update({
      where: { id },
      data: { taskNote: parsed.data.taskNote ?? existing.taskNote },
    });
    return NextResponse.json({ log: updated });
  }

  // COORDINATOR (department-scoped)
  if (user.role !== "COORDINATOR" || existing.student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const updated = await prisma.attendanceLog.update({
    where: { id },
    data: {
      status: nextStatus,
      supervisorRemarks: parsed.data.supervisorRemarks ?? existing.supervisorRemarks,
      approvedById: nextStatus === "APPROVED" ? user.id : null,
      approvedAt: nextStatus === "APPROVED" ? new Date() : null,
    },
  });

  return NextResponse.json({ log: updated });
}
