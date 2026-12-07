import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const cohortId = searchParams.get("cohortId") || "";

  let ownedCohortId = "";
  if (cohortId) {
    const owned = await prisma.ojtCohort.findFirst({
      where: { id: cohortId, coordinatorId: user.id },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json({ error: "Cohort not found." }, { status: 404 });
    }
    ownedCohortId = owned.id;
  }

  const [students, pendingInvites] = await Promise.all([
    prisma.user.findMany({
      where: { role: "STUDENT" },
      include: {
        studentProfile: {
          select: {
            id: true,
            studentNumber: true,
            cohortId: true,
          },
        },
      },
      orderBy: { fullName: "asc" },
      take: 60,
    }),
    ownedCohortId
      ? prisma.cohortInvitation.findMany({
          where: { cohortId: ownedCohortId, status: "PENDING" },
          select: { email: true },
        })
      : Promise.resolve([]),
  ]);

  const invitedSet = new Set(pendingInvites.map((i) => i.email.toLowerCase()));

  const filtered = students
    .filter((s) => {
      if (!q) return true;
      const name = s.fullName.toLowerCase();
      const email = s.email.toLowerCase();
      const num = (s.studentProfile?.studentNumber || "").toLowerCase();
      return name.includes(q) || email.includes(q) || num.includes(q);
    })
    .slice(0, 8)
    .map((s) => ({
      id: s.id,
      fullName: s.fullName,
      email: s.email,
      studentNumber: s.studentProfile?.studentNumber || "",
      alreadyEnrolled: Boolean(cohortId && s.studentProfile?.cohortId === cohortId),
      alreadyInvited: invitedSet.has(s.email.toLowerCase()),
    }));

  return NextResponse.json({ students: filtered });
}
