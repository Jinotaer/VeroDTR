import Link from "next/link";
import { XCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { normalizeInviteCode } from "@/lib/cohorts";
import { JoinCohortClient } from "@/components/JoinCohortClient";

export default async function JoinCohortPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = normalizeInviteCode(code);

  const [cohort, user] = await Promise.all([
    prisma.ojtCohort.findUnique({
      where: { inviteCode: normalized },
      include: {
        coordinator: { select: { fullName: true, departmentName: true } },
        _count: { select: { students: true } },
      },
    }),
    getSessionUser(),
  ]);

  if (!cohort || cohort.status !== "ACTIVE") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#EBF3FF] via-[#F4F7FC] to-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm">
          <XCircle className="w-11 h-11 text-rose-500 mx-auto" />
          <h1 className="mt-4 text-lg font-bold text-slate-900">Invalid Cohort Invite Link</h1>
          <p className="mt-2 text-xs text-slate-600">
            The invite code{" "}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{normalized}</code>{" "}
            is invalid or no longer active. Ask your Department OJT Coordinator for a fresh invite link.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            Return to VeroDTR
          </Link>
        </div>
      </div>
    );
  }

  return (
    <JoinCohortClient
      cohort={{
        id: cohort.id,
        name: cohort.name,
        course: cohort.course,
        section: cohort.section,
        academicTerm: cohort.academicTerm,
        requiredHours: cohort.requiredHours,
        inviteCode: cohort.inviteCode,
        coordinatorName: cohort.coordinator.fullName,
        departmentName: cohort.coordinator.departmentName || "OJT Department",
        studentCount: cohort._count.students,
      }}
      viewer={
        user
          ? {
              role: user.role,
              fullName: user.fullName,
              alreadyInCohort: user.studentProfile?.cohortId === cohort.id,
            }
          : null
      }
    />
  );
}
