import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const reviewSchema = z.object({
  status: z.enum(["SUBMITTED", "NEEDS_REVISION", "APPROVED"]),
  feedback: z.string().max(2000).optional().nullable(),
  grade: z.coerce.number().int().min(0).max(100).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || (user.role !== "COORDINATOR" && user.role !== "SUPERVISOR")) {
    return NextResponse.json({ error: "Only coordinators or supervisors can review reports." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.narrativeReport.findUnique({
    where: { id },
    include: { student: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Narrative report not found." }, { status: 404 });
  }

  if (user.role === "COORDINATOR" && existing.student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload." }, { status: 400 });
  }

  const updated = await prisma.narrativeReport.update({
    where: { id },
    data: {
      status: parsed.data.status,
      feedback: parsed.data.feedback ?? existing.feedback,
      grade: parsed.data.grade !== undefined ? parsed.data.grade : existing.grade,
      reviewedById: user.id,
      reviewedAt: new Date(),
    },
  });

  // Notify student when coordinator grades/approves or requests revision
  if (parsed.data.status === "APPROVED" || parsed.data.status === "NEEDS_REVISION") {
    const link = existing.activityId
      ? `/student/reports/${existing.activityId}`
      : "/student/reports";
    await prisma.notification.create({
      data: {
        userId: existing.student.userId,
        type: parsed.data.status === "APPROVED" ? "REPORT_GRADED" : "REVISION_REQUESTED",
        title:
          parsed.data.status === "APPROVED"
            ? `Graded: ${existing.title}`
            : `Revision requested: ${existing.title}`,
        message:
          parsed.data.status === "APPROVED"
            ? `${user.fullName} approved your submission${updated.grade !== null ? ` (${updated.grade}/100)` : ""}.`
            : `${user.fullName} requested revisions. ${updated.feedback ? `"${updated.feedback.slice(0, 80)}"` : ""}`.trim(),
        link,
      },
    });
  }

  return NextResponse.json({ report: updated });
}
