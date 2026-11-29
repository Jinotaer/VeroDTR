import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { roleHomePath, setSessionCookie, UserRole } from "@/lib/auth";

const registerSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["STUDENT", "SUPERVISOR", "COORDINATOR"]).default("STUDENT"),
  studentNumber: z.string().optional(),
  course: z.string().optional(),
  section: z.string().optional(),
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
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const defaultCompany = await prisma.hostCompany.findFirst();
    const defaultSupervisor = await prisma.user.findFirst({ where: { role: "SUPERVISOR" } });

    const user = await prisma.user.create({
      data: {
        email,
        fullName: parsed.data.fullName.trim(),
        passwordHash,
        role: parsed.data.role,
        ...(parsed.data.role === "STUDENT"
          ? {
              studentProfile: {
                create: {
                  studentNumber:
                    parsed.data.studentNumber?.trim() ||
                    `OJT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
                  course: parsed.data.course?.trim() || "BS Information Technology",
                  section: parsed.data.section?.trim() || "4-A",
                  requiredHours: parsed.data.requiredHours || 500,
                  companyId: defaultCompany?.id ?? null,
                  supervisorId: defaultSupervisor?.id ?? null,
                },
              },
            }
          : {}),
      },
    });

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
