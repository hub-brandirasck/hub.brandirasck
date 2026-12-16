import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { getStaffIdFromRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const staffId = getStaffIdFromRequest(req);
  if (!staffId) return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
  const supabase = getServiceSupabaseClient();
  if (!supabase) return NextResponse.json({ ok: false, error: "SERVICE_UNAVAILABLE" }, { status: 503 });
  const { data: actor } = await supabase.from("staff_users").select("id,role,account_status").eq("id", staffId).maybeSingle();
  if (!actor || actor.account_status !== "active" || !["admin", "supervisor"].includes(actor.role)) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const invoiceNumber = String(body.invoiceNumber || "").trim();
  if (!invoiceNumber) return NextResponse.json({ ok: false, error: "INVOICE_NUMBER_REQUIRED" }, { status: 400 });
  const { data: invoice, error } = await supabase.from("official_invoices")
    .select("invoice_number,verification_hash,snapshot_json,issued_at")
    .eq("invoice_number", invoiceNumber).maybeSingle();
  if (error) return NextResponse.json({ ok: false, error: "INVOICE_LOOKUP_FAILED" }, { status: 500 });
  if (!invoice) return NextResponse.json({ ok: false, error: "INVOICE_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ ok: true, invoice: { ...invoice.snapshot_json, invoice_number: invoice.invoice_number, verification_hash: invoice.verification_hash, issued_at: invoice.issued_at } });
}
