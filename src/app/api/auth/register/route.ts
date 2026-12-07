import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateInviteCode, roleHomePath, setSessionCookie, UserRole } from "@/lib/auth";

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["STUDENT", "COORDINATOR"]).default("STUDENT"),
  coordinatorAccessCode: z.string().max(80).optional(),
  departmentName: z.string().max(120).optional(),
  inviteCode: z.string().max(40).optional(),
  studentNumber: z.string().optional(),
  course: z.string().optional(),
  section: z.string().optional(),
  supervisorName: z.string().max(120).optional(),
  requiredHours: z.coerce.number().int().min(40).max(2000).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check all required fields (password min 6 chars)." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    // Gate Coordinator registration when COORDINATOR_SIGNUP_CODE or COORDINATOR_ALLOWED_DOMAINS is configured
    if (parsed.data.role === "COORDINATOR") {
      const requiredCode = (process.env.COORDINATOR_SIGNUP_CODE || "").trim();
      if (requiredCode) {
        const provided = (parsed.data.coordinatorAccessCode || "").trim();
        const a = Buffer.from(provided);
        const b = Buffer.from(requiredCode);
        const validCode = a.length === b.length && crypto.timingSafeEqual(a, b);
        if (!provided || !validCode) {
          return NextResponse.json(
            { error: "Invalid Coordinator Access Code. Contact your department administrator." },
            { status: 403 }
          );
        }
      }
      const allowedDomainsRaw = (process.env.COORDINATOR_ALLOWED_DOMAINS || "").trim();
      if (allowedDomainsRaw) {
        const allowedDomains = allowedDomainsRaw
          .split(",")
          .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
          .filter(Boolean);
        const emailDomain = email.split("@")[1] || "";
        if (allowedDomains.length > 0 && !allowedDomains.includes(emailDomain)) {
          return NextResponse.json(
            { error: "Coordinator accounts require an authorized institutional email domain." },
            { status: 403 }
          );
        }
      }
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const defaultCompany = await prisma.hostCompany.findFirst();

    let matchedCoordinatorId: string | null = null;
    let matchedCohort: {
      id: string;
      name: string;
      course: string;
      section: string;
      requiredHours: number;
      coordinatorId: string;
    } | null = null;

    if (parsed.data.role === "STUDENT") {
      if (parsed.data.inviteCode?.trim()) {
        const code = parsed.data.inviteCode.trim().toUpperCase();
        const cohort = await prisma.ojtCohort.findUnique({
          where: { inviteCode: code },
        });
        if (cohort && cohort.status === "ACTIVE") {
          matchedCohort = cohort;
          matchedCoordinatorId = cohort.coordinatorId;
        } else {
          const coordinator = await prisma.user.findFirst({
            where: { role: "COORDINATOR", inviteCode: code },
            select: { id: true },
          });
          if (!coordinator) {
            return NextResponse.json(
              { error: `Invalid invite code "${code}". Ask your OJT Coordinator for a valid cohort code.` },
              { status: 400 }
            );
          }
          matchedCoordinatorId = coordinator.id;
        }
      } else {
        // Auto-match any pending email invitation for this student's email
        const pendingInvite = await prisma.cohortInvitation.findFirst({
          where: { email, status: "PENDING", cohort: { status: "ACTIVE" } },
          include: { cohort: true },
          orderBy: { createdAt: "desc" },
        });
        if (pendingInvite) {
          matchedCohort = pendingInvite.cohort;
          matchedCoordinatorId = pendingInvite.cohort.coordinatorId;
        }
      }
    }

    let coordinatorInviteCode: string | null = null;
    if (parsed.data.role === "COORDINATOR") {
      const dept = parsed.data.departmentName?.trim() || "OJT Department";
      coordinatorInviteCode = generateInviteCode(dept);
    }

    const user = await prisma.user.create({
      data: {
        email,
        fullName: parsed.data.fullName.trim(),
        passwordHash,
        role: parsed.data.role,
        ...(parsed.data.role === "COORDINATOR"
          ? {
              departmentName: parsed.data.departmentName?.trim() || "OJT Department",
              inviteCode: coordinatorInviteCode,
            }
          : {}),
        ...(parsed.data.role === "STUDENT"
          ? {
              studentProfile: {
                create: {
                  studentNumber:
                    parsed.data.studentNumber?.trim() ||
                    `OJT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
                  course: matchedCohort?.course || parsed.data.course?.trim() || "BS Information Technology",
                  section: matchedCohort?.section || parsed.data.section?.trim() || "4-A",
                  requiredHours: matchedCohort?.requiredHours ?? parsed.data.requiredHours ?? 0,
                  companyId: defaultCompany?.id ?? null,
                  coordinatorId: matchedCoordinatorId,
                  cohortId: matchedCohort?.id ?? null,
                  supervisorName: parsed.data.supervisorName?.trim() || null,
                },
              },
            }
          : {}),
      },
    });

    if (matchedCohort) {
      await prisma.cohortInvitation.updateMany({
        where: { cohortId: matchedCohort.id, email, status: "PENDING" },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });
    }

    if (matchedCoordinatorId) {
      await prisma.notification.create({
        data: {
          userId: matchedCoordinatorId,
          type: "STUDENT_JOINED",
          title: matchedCohort
            ? `New Intern Joined ${matchedCohort.name}`
            : `New Intern Joined: ${user.fullName}`,
          message: matchedCohort
            ? `${user.fullName} registered and enrolled in ${matchedCohort.name}.`
            : `${user.fullName} registered and joined your department via invite code.`,
          link: matchedCohort ? "/coordinator/cohorts" : "/coordinator/students",
        },
      });
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      fullName: user.fullName,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
        redirectTo: roleHomePath(user.role),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Failed to create account." }, { status: 500 });
  }
}
