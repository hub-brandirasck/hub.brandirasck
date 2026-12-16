import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { getStaffIdFromRequest } from "@/lib/auth";
import { getCycleLabel } from "@/lib/domain";

export async function POST(req: NextRequest) {
  const staffId = getStaffIdFromRequest(req);
  if (!staffId) return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  const supabase = getServiceSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false, error: "SERVICE_UNAVAILABLE" }, { status: 503 });

  const { data: actor, error: actorError } = await supabase
    .from("staff_users").select("id,role,account_status").eq("id", staffId).maybeSingle();
  if (actorError || !actor || actor.account_status !== "active") {
    return NextResponse.json({ ok: false, error: "ACCOUNT_RESTRICTED" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  let rpcName = "";
  let args: Record<string, unknown> = {};

  if (action === "claim_lead") {
    if (!["outreach", "commercial", "supervisor"].includes(actor.role)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    rpcName = "rpc_claim_lead";
    args = { p_lead_id: body.leadId, p_staff_id: staffId };
  } else if (action === "release_failure") {
    if (!["outreach", "commercial", "supervisor"].includes(actor.role)) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    rpcName = "rpc_release_failure";
    args = { p_lead_id: body.leadId, p_staff_id: staffId, p_reason: String(body.reason || "UNINTERESTED_OR_STOPPED").slice(0, 500), p_mark_not_interested: Boolean(body.markNotInterested) };
  } else if (action === "admin_decide_deal") {
    if (actor.role !== "admin") return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    const decision = String(body.decision || "").toUpperCase();
    if (!["YES", "NO"].includes(decision)) return NextResponse.json({ ok: false, error: "INVALID_DECISION" }, { status: 400 });
    rpcName = "rpc_admin_decide_deal";
    args = { p_deal_id: body.dealId, p_admin_id: staffId, p_decision: decision, p_admin_note: body.adminNote ? String(body.adminNote).slice(0, 2000) : null, p_cycle_label: getCycleLabel(new Date()) };
  } else if (action === "purge_expired_messages") {
    if (actor.role !== "admin") return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    rpcName = "rpc_purge_expired_messages";
    args = {};
  } else {
    return NextResponse.json({ ok: false, error: "UNKNOWN_ACTION" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc(rpcName, args);
  if (error) {
    console.error(`Workflow ${action} failed`, error);
    return NextResponse.json({ ok: false, error: "WORKFLOW_FAILED", message: error.message }, { status: 400 });
  }
  return NextResponse.json(data ?? { ok: true });
}
