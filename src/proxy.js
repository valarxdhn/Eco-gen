import { NextResponse } from "next/server";

export function proxy(request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const crossSite = request.headers.get("sec-fetch-site") === "cross-site";
  const expected = process.env.ECOGENE_APP_ORIGIN || request.nextUrl.origin;
  if (crossSite || (origin && origin !== expected)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
