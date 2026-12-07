import { NextResponse } from "next/server";

export async function GET() {
  const coordinatorCodeRequired = Boolean((process.env.COORDINATOR_SIGNUP_CODE || "").trim());
  return NextResponse.json({ coordinatorCodeRequired });
}
