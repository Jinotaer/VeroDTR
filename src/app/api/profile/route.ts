import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const updateProfileSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().email("Please enter a valid email address."),
  // Coordinator field
  departmentName: z.string().max(120).optional().nullable(),
  // Student fields
  studentNumber: z.string().min(2).max(60).optional(),
  course: z.string().min(2).max(120).optional(),
  section: z.string().max(60).optional(),
  companyName: z.string().max(160).optional().nullable(),
  companyAddress: z.string().max(240).optional().nullable(),
  supervisorName: z.string().max(120).optional().nullable(),
  supervisorEmail: z.string().email("Invalid supervisor email.").or(z.literal("")).optional().nullable(),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: {
      studentProfile: {
        include: {
          company: true,
          cohort: { select: { id: true, name: true, academicTerm: true, requiredHours: true } },
          coordinator: { select: { fullName: true, email: true, departmentName: true } },
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  let coordinatorStats: {
    cohortsCount: number;
    studentsCount: number;
    activitiesCount: number;
  } | null = null;

  if (user.role === "COORDINATOR") {
    const [cohortsCount, studentsCount, activitiesCount] = await Promise.all([
      prisma.ojtCohort.count({ where: { coordinatorId: user.id, status: "ACTIVE" } }),
      prisma.studentProfile.count({ where: { coordinatorId: user.id } }),
      prisma.activity.count({ where: { createdById: user.id } }),
    ]);
    coordinatorStats = { cohortsCount, studentsCount, activitiesCount };
  }

  return NextResponse.json({
    profile: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      departmentName: user.departmentName || "",
      createdAt: user.createdAt.toISOString(),
      coordinatorStats,
      student: user.studentProfile
        ? {
            id: user.studentProfile.id,
            studentNumber: user.studentProfile.studentNumber,
            course: user.studentProfile.course,
            section: user.studentProfile.section,
            requiredHours: user.studentProfile.requiredHours,
            companyName: user.studentProfile.company?.name || "",
            companyAddress: user.studentProfile.company?.address || "",
            supervisorName: user.studentProfile.supervisorName || "",
            supervisorEmail: user.studentProfile.company?.supervisorEmail || "",
            cohortName: user.studentProfile.cohort?.name || null,
            academicTerm: user.studentProfile.cohort?.academicTerm || null,
            coordinatorName: user.studentProfile.coordinator?.fullName || null,
            departmentName: user.studentProfile.coordinator?.departmentName || null,
            scheduleAmIn: user.studentProfile.scheduleAmIn || "08:00",
            scheduleAmOut: user.studentProfile.scheduleAmOut || "12:00",
            schedulePmIn: user.studentProfile.schedulePmIn || "13:00",
            schedulePmOut: user.studentProfile.schedulePmOut || "17:00",
            scheduleConfigured: Boolean(user.studentProfile.scheduleConfigured),
          }
        : null,
    },
  });
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid profile details.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const data = parsed.data;
    const normalizedEmail = data.email.trim().toLowerCase();

    // Check email uniqueness if changed
    if (normalizedEmail !== session.email.toLowerCase()) {
      const existingEmail = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existingEmail && existingEmail.id !== session.id) {
        return NextResponse.json(
          { error: "That email address is already used by another account." },
          { status: 409 }
        );
      }
    }

    // Update base user
    await prisma.user.update({
      where: { id: session.id },
      data: {
        fullName: data.fullName.trim(),
        email: normalizedEmail,
        ...(session.role === "COORDINATOR" && data.departmentName !== undefined
          ? { departmentName: data.departmentName?.trim() || "OJT Department" }
          : {}),
      },
    });

    // Update student-specific fields + host company
    if (session.role === "STUDENT" && session.studentProfile) {
      const nextStudentNumber = data.studentNumber?.trim();
      if (
        nextStudentNumber &&
        nextStudentNumber !== session.studentProfile.studentNumber
      ) {
        const dupNum = await prisma.studentProfile.findUnique({
          where: { studentNumber: nextStudentNumber },
          select: { id: true },
        });
        if (dupNum && dupNum.id !== session.studentProfile.id) {
          return NextResponse.json(
            { error: "That Student ID is already registered to another student." },
            { status: 409 }
          );
        }
      }

      let companyId = session.studentProfile.companyId;
      const trimmedCompany = data.companyName?.trim() || "";
      const trimmedAddress = data.companyAddress?.trim() || "";
      const trimmedSupEmail = data.supervisorEmail?.trim() || null;

      if (trimmedCompany) {
        const sharedCount = companyId
          ? await prisma.studentProfile.count({ where: { companyId } })
          : 0;

        if (companyId && sharedCount <= 1) {
          await prisma.hostCompany.update({
            where: { id: companyId },
            data: {
              name: trimmedCompany,
              address: trimmedAddress,
              supervisorEmail: trimmedSupEmail,
            },
          });
        } else {
          const createdCompany = await prisma.hostCompany.create({
            data: {
              name: trimmedCompany,
              address: trimmedAddress,
              supervisorEmail: trimmedSupEmail,
            },
          });
          companyId = createdCompany.id;
        }
      }

      await prisma.studentProfile.update({
        where: { id: session.studentProfile.id },
        data: {
          ...(nextStudentNumber ? { studentNumber: nextStudentNumber } : {}),
          ...(data.course?.trim() ? { course: data.course.trim() } : {}),
          ...(data.section !== undefined ? { section: data.section.trim() } : {}),
          ...(data.supervisorName !== undefined
            ? { supervisorName: data.supervisorName?.trim() || null }
            : {}),
          companyId,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
