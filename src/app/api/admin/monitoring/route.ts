import { NextRequest, NextResponse } from "next/server";
import { getActiveAdmin } from "@/lib/admin-auth";

interface MonitoringSessionRow {
  id: string;
  staff_id: string;
  device_label: string | null;
  browser_name: string | null;
  login_at: string;
  last_seen_at: string;
  logout_at: string | null;
  current_path: string | null;
  last_interaction_at: string | null;
}

export async function GET(req: NextRequest) {
  const { supabase, admin } = await getActiveAdmin(req);
  if (!supabase || !admin) {
    return NextResponse.json({ ok: false, error: "ADMIN_ONLY" }, { status: 403 });
  }

  const { data: staff, error } = await supabase
    .from("staff_users")
    .select("id,staff_code,full_name,email,role,account_status,city,phone")
    .neq("role", "admin")
    .order("full_name");

  if (error) {
    return NextResponse.json({ ok: false, error: "MONITORING_LOAD_FAILED" }, { status: 503 });
  }

  const staffRows = staff ?? [];
  const staffIds = staffRows.map((person) => person.id);
  let sessions: MonitoringSessionRow[] = [];

  if (staffIds.length > 0) {
    const { data: sessionRows, error: sessionsError } = await supabase
      .from("staff_login_sessions")
      .select("id,staff_id,device_label,browser_name,login_at,last_seen_at,logout_at,current_path,last_interaction_at")
      .in("staff_id", staffIds)
      .order("login_at", { ascending: false })
      .limit(500);

    if (sessionsError) {
      return NextResponse.json({ ok: false, error: "MONITORING_SESSIONS_LOAD_FAILED" }, { status: 503 });
    }

    sessions = (sessionRows ?? []) as MonitoringSessionRow[];
  }

  const now = Date.now();
  const employees = staffRows.map((person) => {
    const latest = sessions.find((session) => session.staff_id === person.id);
    const lastSeenAt = latest ? Date.parse(latest.last_seen_at) : 0;
    const lastInteractionAt = latest?.last_interaction_at
      ? Date.parse(latest.last_interaction_at)
      : lastSeenAt;
    const isRecentlySeen = Boolean(latest && !latest.logout_at && now - lastSeenAt < 90_000);
    const presence = isRecentlySeen
      ? now - lastInteractionAt > 5 * 60 * 1000
        ? "idle"
        : "online"
      : "offline";
    const endTime = latest
      ? latest.logout_at
        ? Date.parse(latest.logout_at)
        : isRecentlySeen
          ? now
          : lastSeenAt
      : 0;

    return {
      ...person,
      presence,
      latest_session: latest
        ? {
            ...latest,
            duration_seconds: Math.max(0, Math.floor((endTime - Date.parse(latest.login_at)) / 1000)),
          }
        : null,
    };
  });

  return NextResponse.json(
    { ok: true, employees },
    { headers: { "Cache-Control": "no-store" } },
  );
}
