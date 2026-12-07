import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEMO_ADMIN_COOKIE,
  createDemoSessionToken,
  getStaffSession,
  readStaffProfile,
} from "@/lib/auth";
import {
  createServerSupabaseClient,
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
  }, { headers: { "Cache-Control": "private, no-store" } });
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
    let session;
    try {
      session = await readStaffProfile(supabase, data.user);
    } catch {
      await supabase.auth.signOut();
      return NextResponse.json({ error: "Could not verify staff access. Try again later." }, { status: 503 });
    }
    if (!session) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Account does not have Staff or Administrator privileges." },
        { status: 403 }
      );
    }
    return NextResponse.json({ authenticated: true, ...session });
  }

  return NextResponse.json({ error: "Staff sign-in is temporarily unavailable." }, { status: 503 });
}

export async function DELETE() {
  if (!isDemoDataMode() && isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  const res = NextResponse.json({ authenticated: false, role: "viewer" });
  res.cookies.delete(DEMO_ADMIN_COOKIE);
  return res;
}
