import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { clearStaffSession, getStaffIdFromRequest, getSessionIdFromRequest } from "@/lib/auth";
import { generateDailyAccessToken } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  const staffId = getStaffIdFromRequest(req);
  if (!staffId) return NextResponse.json({ ok: false, reason: "UNAUTHENTICATED" }, { status: 401 });
  const supabase = getServiceSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false, reason: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  const { data: user, error } = await supabase.from("staff_users")
    .select("id,staff_code,full_name,email,role,account_status,city")
    .eq("id", staffId).maybeSingle();
  if (error || !user || user.account_status !== "active") {
    const response = NextResponse.json({ ok: false, reason: "ACCOUNT_RESTRICTED" }, { status: 401 });
    clearStaffSession(response);
    return response;
  }
  const sessionId=getSessionIdFromRequest(req);
  if(sessionId) await supabase.from("staff_login_sessions").update({last_seen_at:new Date().toISOString()}).eq("id",sessionId).eq("staff_id",staffId).is("logout_at",null);
  return NextResponse.json({ ok: true, user });
}

export async function DELETE(req: NextRequest) {
  const staffId=getStaffIdFromRequest(req), sessionId=getSessionIdFromRequest(req);
  const supabase=getServiceSupabaseClient();
  if(staffId&&sessionId&&supabase) await supabase.from("staff_login_sessions").update({logout_at:new Date().toISOString(),last_seen_at:new Date().toISOString()}).eq("id",sessionId).eq("staff_id",staffId);
  const response = NextResponse.json({ ok: true });
  clearStaffSession(response);
  return response;
}

export async function POST(req: NextRequest) {
  const staffId = getStaffIdFromRequest(req);
  if (!staffId) return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  const supabase = getServiceSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false, error: "SERVICE_UNAVAILABLE" }, { status: 503 });
  const { data: actor } = await supabase.from("staff_users").select("id,role,account_status").eq("id", staffId).maybeSingle();
  if (!actor || actor.role !== "admin" || actor.account_status !== "active") {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  if (body.action === "rotate_daily_link") {
    const generated = generateDailyAccessToken();
    const fullUrl = `${req.nextUrl.origin}${generated.path}`;
    const { error } = await supabase.from("daily_access_links").update({ is_active: false }).eq("is_active", true);
    if (error) return NextResponse.json({ ok: false, error: "LINK_ROTATION_FAILED" }, { status: 500 });
    const { error: insertError } = await supabase.from("daily_access_links").insert({ token_slug: generated.slug, full_url: fullUrl, is_active: true, created_by: staffId, expires_at: new Date(Date.now() + 86400000).toISOString() });
    if (insertError) return NextResponse.json({ ok: false, error: "LINK_CREATION_FAILED" }, { status: 500 });
    return NextResponse.json({ ok: true, slug: generated.slug, fullUrl });
  }
  if (body.action === "set_device_ban") {
    const deviceId = String(body.deviceId || "");
    if (!deviceId) return NextResponse.json({ ok: false, error: "DEVICE_REQUIRED" }, { status: 400 });
    const isBanned = Boolean(body.isBanned);
    const { error } = await supabase.from("device_sessions").update({ is_banned: isBanned, banned_at: isBanned ? new Date().toISOString() : null, banned_by: staffId }).eq("id", deviceId);
    if (error) return NextResponse.json({ ok: false, error: "DEVICE_UPDATE_FAILED" }, { status: 500 });
    return NextResponse.json({ ok: true, deviceId, isBanned });
  }
  return NextResponse.json({ ok: false, error: "UNSUPPORTED_ACTION" }, { status: 400 });
}
