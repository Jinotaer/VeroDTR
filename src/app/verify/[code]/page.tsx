import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { computeDtrPayloadHash } from "@/lib/verification";
import { formatMinutesAsHours } from "@/lib/hours";
import { CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Clock } from "lucide-react";

export default async function VerifyDtrPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const snapshot = await prisma.dtrExportSnapshot.findUnique({
    where: { verificationCode: code },
    include: {
      student: {
        include: {
          user: { select: { fullName: true } },
          company: true,
          coordinator: { select: { fullName: true, departmentName: true } },
          attendanceLogs: true,
        },
      },
    },
  });

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-sm">
          <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">DTR Code Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The verification code <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{code}</code> does not match any official DTR export in VeroDTR.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            Return to VeroDTR
          </Link>
        </div>
      </div>
    );
  }

  const currentMonthLogs = snapshot.student.attendanceLogs
    .filter((l) => l.date.startsWith(snapshot.month) && l.status !== "REJECTED")
    .sort((a, b) => a.date.localeCompare(b.date));

  const currentHash = computeDtrPayloadHash(
    snapshot.student.studentNumber,
    snapshot.month,
    currentMonthLogs.map((l) => ({
      date: l.date,
      amIn: l.amIn ? l.amIn.toISOString() : null,
      amOut: l.amOut ? l.amOut.toISOString() : null,
      pmIn: l.pmIn ? l.pmIn.toISOString() : null,
      pmOut: l.pmOut ? l.pmOut.toISOString() : null,
      renderedMinutes: l.renderedMinutes,
      undertimeMinutes: l.undertimeMinutes,
      status: l.status,
    }))
  );

  const exactMatch = currentHash === snapshot.payloadHash;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-xl w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className={`p-6 ${exactMatch ? "bg-emerald-600" : "bg-amber-500"} text-white`}>
          <div className="flex items-center gap-3">
            {exactMatch ? (
              <CheckCircle2 className="w-9 h-9 shrink-0" />
            ) : (
              <AlertTriangle className="w-9 h-9 shrink-0" />
            )}
            <div>
              <h1 className="text-xl font-bold">
                {exactMatch ? "Authentic DTR Verified" : "DTR Record Updated Since Export"}
              </h1>
              <p className="text-sm text-white/90">
                {exactMatch
                  ? "This printed/exported Daily Time Record matches the exact cryptographic hash in VeroDTR."
                  : "This DTR was legitimately exported, but attendance logs for this month were modified afterward."}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs font-medium text-slate-500">OJT Student</div>
              <div className="font-semibold text-slate-900 mt-0.5">{snapshot.student.user.fullName}</div>
              <div className="text-xs text-slate-500">{snapshot.student.studentNumber}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Program / Section</div>
              <div className="font-semibold text-slate-900 mt-0.5">{snapshot.student.course}</div>
              <div className="text-xs text-slate-500">{snapshot.student.section}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Host Company</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {snapshot.student.company?.name || "Unassigned"}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">OJT Coordinator</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {snapshot.student.coordinator?.fullName || snapshot.student.supervisorName || "Unassigned"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <div>
              <div className="text-xs text-slate-500">DTR Period</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">{snapshot.month}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Total Rendered</div>
              <div className="text-base font-bold text-emerald-700 mt-0.5">
                {formatMinutesAsHours(snapshot.totalMinutes)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Days Recorded</div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {snapshot.daysPresent} {snapshot.daysPresent === 1 ? "day" : "days"}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 space-y-1.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium text-slate-700">
                <ShieldCheck className="w-4 h-4 text-slate-500" />
                Verification Code
              </span>
              <code className="font-mono font-semibold text-slate-900">{snapshot.verificationCode}</code>
            </div>
            <div className="flex items-center justify-between">
              <span>Template / Format</span>
              <span className="font-medium text-slate-800">{snapshot.template} ({snapshot.format})</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Export Timestamp</span>
              <span className="font-medium text-slate-800">
                {new Date(snapshot.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="pt-1">
              <span className="block text-[11px] text-slate-400">SHA-256 Fingerprint</span>
              <code className="block font-mono text-[11px] text-slate-600 break-all bg-slate-50 p-2 rounded mt-1 border border-slate-200">
                {snapshot.payloadHash}
              </code>
            </div>
          </div>
        </div>
      </div>

      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <Clock className="w-3.5 h-3.5" />
        Powered by VeroDTR
      </Link>
    </div>
  );
}
