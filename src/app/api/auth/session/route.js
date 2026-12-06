import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEMO_ADMIN_COOKIE,
  createDemoSessionToken,
  getStaffSession,
} from "@/lib/auth";
import {
  createServerSupabaseClient,
  isDemoModeEnabled,
  isSupabaseConfigured,
  getAppDataMode,
  isDemoDataMode,
} from "@/lib/supabase";

const LoginSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(4).max(128),
});

export async function GET() {
  const session = await getStaffSession();
  return NextResponse.json({
    authenticated: Boolean(session),
    role: session ? session.role : "viewer",
    email: session ? session.email : null,
    mode: getAppDataMode(),
    demo: getAppDataMode() === "demo",
  });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid credentials." },
      { status: 400 }
    );
  }

  if (isDemoDataMode()) {
    const demoEmail = parsed.data.email || "demo-administrator";
    const token = createDemoSessionToken(demoEmail, "admin");
    const res = NextResponse.json({
      authenticated: true,
      email: demoEmail,
      role: "admin",
      mode: "demo",
      demo: true,
    });
    res.cookies.set(DEMO_ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return res;
  }

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email || "",
      password: parsed.data.password,
    });
    if (error || !data.user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    const session = await getStaffSession();
    if (!session) {
      return NextResponse.json(
        { error: "Account does not have Moderator or Admin privileges." },
        { status: 403 }
      );
    }
    return NextResponse.json({ authenticated: true, ...session });
  }

  // Zero-DB demo mode: check against ECOGENE_ADMIN_SECRET (default for local evaluation)
  if (!isDemoModeEnabled()) {
    return NextResponse.json(
      {
        error:
          "EcoGene Watch has no configured Supabase database. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
      },
      { status: 503 }
    );
  }
  const expectedSecret = process.env.ECOGENE_ADMIN_SECRET || "ecogene-admin-demo";
  if (parsed.data.password !== expectedSecret) {
    return NextResponse.json({ error: "Invalid administrator passphrase." }, { status: 401 });
  }

  const email = parsed.data.email || "admin@ecogene.local";
  const token = createDemoSessionToken(email, "admin");
  const res = NextResponse.json({ authenticated: true, email, role: "admin" });
  res.cookies.set(DEMO_ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}

export async function DELETE() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  const res = NextResponse.json({ authenticated: false, role: "viewer" });
  res.cookies.delete(DEMO_ADMIN_COOKIE);
  return res;
}
