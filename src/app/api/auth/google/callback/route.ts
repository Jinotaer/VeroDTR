import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { generateInviteCode, roleHomePath, setSessionCookie, UserRole } from "@/lib/auth";

const GOOGLE_STATE_COOKIE = "verodtr_google_oauth_state";

interface OAuthState {
  nonce: string;
  role: "STUDENT" | "COORDINATOR";
  inviteCode?: string;
  departmentName?: string;
  nextPath?: string;
  source?: string;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const cookieStore = await cookies();
  const rawStateCookie = cookieStore.get(GOOGLE_STATE_COOKIE)?.value;
  cookieStore.delete(GOOGLE_STATE_COOKIE);

  let state: OAuthState | null = null;
  if (rawStateCookie) {
    try {
      state = JSON.parse(Buffer.from(rawStateCookie, "base64url").toString("utf8")) as OAuthState;
    } catch {
      state = null;
    }
  }

  const fallbackPage = state?.source === "/register" ? "/register" : "/login";

  if (oauthError || !code || !state || !stateParam || state.nonce !== stateParam) {
    const failUrl = new URL(fallbackPage, origin);
    failUrl.searchParams.set("error", "google_auth_cancelled");
    return NextResponse.redirect(failUrl);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    const failUrl = new URL(fallbackPage, origin);
    failUrl.searchParams.set("error", "google_not_configured");
    return NextResponse.redirect(failUrl);
  }

  try {
    const appOrigin = process.env.NEXT_PUBLIC_APP_URL || origin;
    const redirectUri = `${appOrigin}/api/auth/google/callback`;

    // 1. Exchange authorization code for access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      throw new Error("Google token exchange failed");
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      throw new Error("Missing access token from Google");
    }

    // 2. Fetch verified Google profile
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      throw new Error("Failed to fetch Google user profile");
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      name?: string;
      email_verified?: boolean;
    };

    if (!profile.email || profile.email_verified !== true) {
      const failUrl = new URL(fallbackPage, origin);
      failUrl.searchParams.set("error", "google_email_unverified");
      return NextResponse.redirect(failUrl);
    }

    const email = profile.email.trim().toLowerCase();
    const fullName = profile.name?.trim() || email.split("@")[0];

    // 3. Find existing user or provision new Student / Coordinator
    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      const randomSecret = crypto.randomBytes(32).toString("hex");
      const passwordHash = await bcrypt.hash(randomSecret, 10);
      let role: "STUDENT" | "COORDINATOR" =
        state.role === "COORDINATOR" ? "COORDINATOR" : "STUDENT";

      // Prevent bypassing Coordinator signup gates via Google OAuth
      if (role === "COORDINATOR") {
        const requiredCode = (process.env.COORDINATOR_SIGNUP_CODE || "").trim();
        const allowedDomainsRaw = (process.env.COORDINATOR_ALLOWED_DOMAINS || "").trim();
        const allowedDomains = allowedDomainsRaw
          .split(",")
          .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
          .filter(Boolean);
        const emailDomain = email.split("@")[1] || "";
        const domainAllowed = allowedDomains.length === 0 || allowedDomains.includes(emailDomain);
        if (requiredCode || !domainAllowed) {
          role = "STUDENT";
        }
      }

      let matchedCoordinatorId: string | null = null;
      let matchedCohort: {
        id: string;
        name: string;
        course: string;
        section: string;
        requiredHours: number;
        coordinatorId: string;
      } | null = null;

      if (role === "STUDENT") {
        if (state.inviteCode) {
          const cohort = await prisma.ojtCohort.findUnique({
            where: { inviteCode: state.inviteCode },
          });
          if (cohort && cohort.status === "ACTIVE") {
            matchedCohort = cohort;
            matchedCoordinatorId = cohort.coordinatorId;
          } else {
            const coord = await prisma.user.findFirst({
              where: { role: "COORDINATOR", inviteCode: state.inviteCode },
              select: { id: true },
            });
            if (coord) matchedCoordinatorId = coord.id;
          }
        } else {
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

      const defaultCompany = await prisma.hostCompany.findFirst();
      const dept = state.departmentName || "OJT Department";

      user = await prisma.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          role,
          ...(role === "COORDINATOR"
            ? {
                departmentName: dept,
                inviteCode: generateInviteCode(dept),
              }
            : {
                studentProfile: {
                  create: {
                    studentNumber: `OJT-${new Date().getFullYear()}-${Math.floor(
                      1000 + Math.random() * 9000
                    )}`,
                    course: matchedCohort?.course || "BS Information Technology",
                    section: matchedCohort?.section || "4-A",
                    requiredHours: matchedCohort?.requiredHours ?? 0,
                    companyId: defaultCompany?.id ?? null,
                    coordinatorId: matchedCoordinatorId,
                    cohortId: matchedCohort?.id ?? null,
                  },
                },
              }),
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
              ? `${user.fullName} signed in with Google and enrolled in ${matchedCohort.name}.`
              : `${user.fullName} signed in with Google and joined your department.`,
            link: matchedCohort ? "/coordinator/cohorts" : "/coordinator/students",
          },
        });
      }
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      fullName: user.fullName,
    });

    const candidatePath =
      state.nextPath &&
      state.nextPath.startsWith("/") &&
      !state.nextPath.startsWith("//") &&
      !state.nextPath.startsWith("/\\")
        ? state.nextPath
        : roleHomePath(user.role);

    const destUrl = new URL(candidatePath, origin);
    const safeUrl = destUrl.origin === origin ? destUrl : new URL(roleHomePath(user.role), origin);

    return NextResponse.redirect(safeUrl);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    const failUrl = new URL(fallbackPage, origin);
    failUrl.searchParams.set("error", "google_auth_failed");
    return NextResponse.redirect(failUrl);
  }
}
