import { NextRequest } from "next/server";
import { getStaffIdFromRequest, getSessionIdFromRequest } from "@/lib/auth";
import { getServiceSupabaseClient } from "@/lib/supabase";

export async function getActiveAdmin(request: NextRequest) {
  const staffId = getStaffIdFromRequest(request);
  const sessionId = getSessionIdFromRequest(request);
  if (!staffId || !sessionId) return { supabase: null, admin: null };
  const supabase = getServiceSupabaseClient();
  if (!supabase) return { supabase: null, admin: null };
  const {data: session} = await supabase.from("staff_login_sessions").select("id,logout_at").eq("id",sessionId).eq("staff_id",staffId).maybeSingle();
  if (!session || session.logout_at) return { supabase: null, admin: null };
  const { data: admin } = await supabase.from("staff_users")
    .select("id,staff_code,full_name,email,role,account_status")
    .eq("id", staffId).maybeSingle();
  if (!admin || admin.role !== "admin" || admin.account_status !== "active") return { supabase, admin: null };
  return { supabase, admin };
}
