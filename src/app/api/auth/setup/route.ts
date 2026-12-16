import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabaseClient } from "@/lib/supabase";
import { hashPassword } from "@/lib/crypto";
import { issueStaffSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = getServiceSupabaseClient();
  if (!supabase) return NextResponse.json({ ok:false, error:"AUTH_NOT_CONFIGURED" }, { status:503 });
  const { data, error } = await supabase.from("brandirasck_bootstrap_state").select("initialized_at").eq("id",true).maybeSingle();
  if (error) return NextResponse.json({ ok:false, error:"SETUP_MIGRATION_REQUIRED" }, { status:503 });
  return NextResponse.json({ ok:true, setupRequired:!data?.initialized_at }, { headers:{"Cache-Control":"no-store"} });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const confirmation = String(body.confirm_password || "");
    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password !== confirmation) {
      return NextResponse.json({ok:false,error:"INVALID_SETUP_FIELDS",message:"تأكد من الاسم والبريد، واستعمل كلمة سر من 12 حرفاً على الأقل وتطابق التأكيد."},{status:400});
    }
    const supabase = getServiceSupabaseClient();
    if (!supabase) return NextResponse.json({ok:false,error:"AUTH_NOT_CONFIGURED"},{status:503});
    const { data, error } = await supabase.rpc("brandirasck_create_first_admin", {
      p_full_name: fullName,
      p_email: email,
      p_password_hash: hashPassword(password),
    });
    if (error) {
      const message = error.message.includes("ALREADY_INITIALIZED") ? "تم إنشاء حساب المدير من قبل. إنشاء الحساب الأول مغلق." : "تعذر إنشاء الحساب. راجع إعدادات قاعدة البيانات.";
      return NextResponse.json({ok:false,error:"FIRST_ADMIN_SETUP_FAILED",message},{status:error.message.includes("ALREADY_INITIALIZED") ? 409 : 503});
    }
    const user = Array.isArray(data) ? data[0] : data;
    if (!user?.id) return NextResponse.json({ok:false,error:"FIRST_ADMIN_SETUP_FAILED"},{status:503});
    const {data: loginSession} = await supabase.from("staff_login_sessions").insert({staff_id:user.id,device_label:"First admin setup",browser_name:String(request.headers.get("user-agent")||"Unknown browser").slice(0,180),user_agent:String(request.headers.get("user-agent")||"").slice(0,500)}).select("id").single();
    const response = NextResponse.json({ok:true,user:{id:user.id,staff_code:user.staff_code,full_name:user.full_name,email:user.email,role:"admin",account_status:"active"}});
    if (loginSession?.id) issueStaffSession(response,user.id,true,loginSession.id);
    return response;
  } catch (error) {
    console.error("First admin setup error",error);
    return NextResponse.json({ok:false,error:"SERVER_ERROR"},{status:500});
  }
}
