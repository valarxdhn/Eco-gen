import { NextResponse } from "next/server";
import { publicDistrict } from "./lib/karnatakaScope.js";

export function proxy(request) {
  if (["GET", "HEAD"].includes(request.method)) {
    const scoped = /^(?:\/api\/(?:gov-data|readings|water-quality\/samples|groundwater|wqmis\/records|government-laboratories|osm\/infrastructure|alerts|reports))\/?$/.test(request.nextUrl.pathname);
    if (!scoped || request.nextUrl.searchParams.get("scope") === "staff") return NextResponse.next();
    try {
      publicDistrict(request.nextUrl.searchParams);
    } catch (error) {
      return NextResponse.json({ error: error.message, errorCode: "invalid_filter" }, { status: 400 });
    }
    return NextResponse.next();
  }
  if (request.method === "OPTIONS") return NextResponse.next();
  const origin = request.headers.get("origin");
  const crossSite = request.headers.get("sec-fetch-site") === "cross-site";
  const host = request.headers.get("host") || "";
  const localDevelopment = process.env.NODE_ENV !== "production" && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const expected = process.env.ECOGENE_APP_ORIGIN ||
    (localDevelopment ? `${request.nextUrl.protocol}//${host}` : request.nextUrl.origin);
  if (crossSite || (origin && origin !== expected)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
