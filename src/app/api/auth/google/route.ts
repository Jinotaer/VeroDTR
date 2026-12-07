import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";

const GOOGLE_STATE_COOKIE = "verodtr_google_oauth_state";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const roleParam = (searchParams.get("role") || "STUDENT").toUpperCase();
  const role = roleParam === "COORDINATOR" ? "COORDINATOR" : "STUDENT";
  const inviteCode = (searchParams.get("code") || "").trim().toUpperCase();
  const departmentName = (searchParams.get("dept") || "").trim();
  const nextPath = searchParams.get("next") || "";
  const source = searchParams.get("source") === "register" ? "/register" : "/login";

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    const errUrl = new URL(source, origin);
    errUrl.searchParams.set("error", "google_not_configured");
    if (inviteCode) errUrl.searchParams.set("code", inviteCode);
    return NextResponse.redirect(errUrl);
  }

  const safeNextPath =
    nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/\\")
      ? nextPath
      : "";
  const nonce = crypto.randomBytes(24).toString("hex");
  const statePayload = JSON.stringify({
    nonce,
    role,
    inviteCode,
    departmentName,
    nextPath: safeNextPath,
    source,
  });

  const cookieStore = await cookies();
  cookieStore.set(GOOGLE_STATE_COOKIE, Buffer.from(statePayload).toString("base64url"), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutes
  });

  const appOrigin = process.env.NEXT_PUBLIC_APP_URL || origin;
  const redirectUri = `${appOrigin}/api/auth/google/callback`;

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("access_type", "online");
  googleAuthUrl.searchParams.set("prompt", "select_account");
  googleAuthUrl.searchParams.set("state", nonce);

  return NextResponse.redirect(googleAuthUrl);
}
