import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export type UserRole = "STUDENT" | "SUPERVISOR" | "COORDINATOR";

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  fullName: string;
}

const SESSION_COOKIE = "ojt_track_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET || "ojt-track-local-dev-secret-change-in-production-2026";
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      role: payload.role as UserRole,
      fullName: String(payload.fullName),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      studentProfile: {
        include: {
          company: true,
          supervisor: {
            select: {
              id: true,
              fullName: true,
              email: true,
              signatureDataUrl: true,
            },
          },
        },
      },
    },
  });

  return user;
}

export function roleHomePath(role: string): string {
  switch (role) {
    case "SUPERVISOR":
      return "/supervisor";
    case "COORDINATOR":
      return "/coordinator";
    default:
      return "/student";
  }
}
