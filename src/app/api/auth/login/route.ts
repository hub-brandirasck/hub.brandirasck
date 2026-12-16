import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { verifyPassword } from "@/lib/crypto";
import { issueStaffSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const portal = String(body.portal || "staff");
    const deviceKey = String(req.headers.get("x-device-key") || "").slice(0, 120);

    if (!email || !password) {
      return NextResponse.json({ ok: false, error: "MISSING_CREDENTIALS", message: "البريد الإلكتروني وكلمة المرور مطلوبان." }, { status: 400 });
    }
    if (!deviceKey) {
      return NextResponse.json({ ok: false, error: "DEVICE_REQUIRED" }, { status: 400 });
    }

    const supabase = getServiceSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ ok: false, error: "AUTH_NOT_CONFIGURED", message: "خدمة تسجيل الدخول غير مهيأة. يرجى مراجعة إعدادات الخادم." }, { status: 503 });
    }

    const { data: user, error: userError } = await supabase
      .from("staff_users")
      .select("id, staff_code, full_name, email, role, account_status, city, password_hash")
      .eq("email", email)
      .maybeSingle();

    if (userError || !user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ ok: false, error: "INVALID_LOGIN", message: "بيانات الدخول غير صحيحة." }, { status: 401 });
    }
    if (portal !== "admin" && portal !== "staff") {
      return NextResponse.json({ ok: false, error: "INVALID_PORTAL" }, { status: 400 });
    }
    if (portal === "admin" && user.role !== "admin") {
      return NextResponse.json({ ok: false, error: "ADMIN_ONLY", message: "هذه البوابة مخصصة للمدير العام فقط." }, { status: 403 });
    }
    if (portal === "staff" && user.role === "admin") {
      return NextResponse.json({ ok: false, error: "STAFF_PORTAL_DENIED", message: "استعمل رابط الإدارة السري للدخول." }, { status: 403 });
    }
    if (user.account_status !== "active") {
      return NextResponse.json({ ok: false, error: "ACCOUNT_RESTRICTED", message: `الحساب في حالة (${user.account_status}).` }, { status: 403 });
    }

    const { data: device } = await supabase.from("device_sessions").select("id,is_banned").eq("device_key", deviceKey).maybeSingle();
    if (device?.is_banned) {
      return NextResponse.json({ ok: false, error: "DEVICE_BANNED", message: "تم حظر هذا الجهاز من طرف الإدارة." }, { status: 403 });
    }
    await supabase.from("device_sessions").upsert({
      device_key: deviceKey,
      device_label: deviceKey,
      staff_id: user.id,
      staff_code: user.staff_code,
      staff_name: user.full_name,
      role_label: user.role,
      is_unknown: false,
      last_seen_at: new Date().toISOString(),
    }, { onConflict: "device_key" });

    const { data: loginSession, error: sessionError } = await supabase.from("staff_login_sessions").insert({
      staff_id: user.id,
      device_label: deviceKey,
      browser_name: String(req.headers.get("user-agent") || "Unknown browser").slice(0,180),
      user_agent: String(req.headers.get("user-agent") || "").slice(0,500),
      last_seen_at: new Date().toISOString(),
      last_interaction_at: new Date().toISOString(),
    }).select("id").single();
    if (sessionError) return NextResponse.json({ok:false,error:"SESSION_CREATE_FAILED",message:"تعذر إنشاء جلسة الدخول. تأكد من تطبيق Migration V4.3."},{status:503});
    const response = NextResponse.json({
      ok: true,
      user: { id: user.id, staff_code: user.staff_code, full_name: user.full_name, email: user.email, role: user.role, account_status: user.account_status, city: user.city },
    });
    issueStaffSession(response, user.id, body.remember === true, loginSession.id);
    return response;
  } catch (error) {
    console.error("Login error", error);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
