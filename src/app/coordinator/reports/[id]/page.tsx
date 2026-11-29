import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CoordinatorReportReview } from "@/components/CoordinatorReportReview";

export default async function CoordinatorReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const report = await prisma.narrativeReport.findUnique({
    where: { id },
    include: {
      attachments: { orderBy: { createdAt: "asc" } },
      student: {
        include: {
          user: { select: { fullName: true, email: true } },
          company: { select: { name: true } },
        },
      },
      reviewedBy: { select: { fullName: true } },
    },
  });

  if (!report) {
    notFound();
  }

  return (
    <CoordinatorReportReview
      initialReport={{
        id: report.id,
        title: report.title,
        reportType: report.reportType,
        weekNumber: report.weekNumber,
        fileName: report.fileName,
        fileSize: report.fileSize,
        attachments: report.attachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          fileSize: a.fileSize,
          mimeType: a.mimeType,
        })),
        summary: report.summary,
        status: report.status,
        feedback: report.feedback,
        grade: report.grade,
        createdAt: report.createdAt.toISOString(),
        reviewedAt: report.reviewedAt ? report.reviewedAt.toISOString() : null,
        reviewedByName: report.reviewedBy?.fullName ?? null,
        student: {
          fullName: report.student.user.fullName,
          email: report.student.user.email,
          studentNumber: report.student.studentNumber,
          course: report.student.course,
          section: report.student.section,
          companyName: report.student.company?.name ?? "Unassigned",
        },
      }}
    />
  );
}
