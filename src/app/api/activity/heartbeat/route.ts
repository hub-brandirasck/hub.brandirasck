import { NextRequest,NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { getSessionIdFromRequest,getStaffIdFromRequest } from "@/lib/auth";

export async function POST(req:NextRequest) {
  const staffId=getStaffIdFromRequest(req), sessionId=getSessionIdFromRequest(req);
  if(!staffId||!sessionId) return NextResponse.json({ok:false},{status:401});
  const supabase=getServiceSupabaseClient(); if(!supabase) return NextResponse.json({ok:false},{status:503});
  const {data:user}=await supabase.from("staff_users").select("id,account_status").eq("id",staffId).maybeSingle();
  if(!user||user.account_status!=="active") return NextResponse.json({ok:false},{status:403});
  const body=await req.json().catch(()=>({}));
  const path=String(body.path||"/").slice(0,240);
  const interaction=Number(body.lastInteraction||Date.now());
  const interactionAt=new Date(Math.min(Date.now(),Math.max(Date.now()-86400000,interaction))).toISOString();
  const {error}=await supabase.from("staff_login_sessions").update({last_seen_at:new Date().toISOString(),last_interaction_at:interactionAt,current_path:path}).eq("id",sessionId).eq("staff_id",staffId).is("logout_at",null);
  if(error) return NextResponse.json({ok:false},{status:503});
  return NextResponse.json({ok:true});
}
