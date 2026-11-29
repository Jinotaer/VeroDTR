import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const where =
    user.role === "STUDENT" && user.studentProfile
      ? { studentId: user.studentProfile.id }
      : user.role === "SUPERVISOR"
      ? { student: { supervisorId: user.id } }
      : {};

  const snapshots = await prisma.dtrExportSnapshot.findMany({
    where,
    include: {
      student: {
        include: { user: { select: { fullName: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ snapshots });
}
