import { RATE_COOKIE } from "@/lib/server/rate-limit";
import { startGeneration } from "@/lib/server/generation-service";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }
  const cookie = request.headers.get("cookie") ?? "";
  const rateCookie = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${RATE_COOKIE}=`))
    ?.slice(RATE_COOKIE.length + 1);
  const result = await startGeneration({
    ...(payload && typeof payload === "object" ? payload : {}),
    rateCookie: rateCookie ? decodeURIComponent(rateCookie) : undefined,
  });
  const response = NextResponse.json(result.body, { status: result.status });
  if (result.setCookie) {
    response.cookies.set(RATE_COOKIE, result.setCookie, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}
