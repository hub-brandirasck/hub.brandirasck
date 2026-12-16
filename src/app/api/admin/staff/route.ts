import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getActiveAdmin } from "@/lib/admin-auth";
import { hashPassword } from "@/lib/crypto";

const roles = ["outreach","commercial","supervisor"] as const;

export async function GET(request: NextRequest) {
  const {supabase,admin} = await getActiveAdmin(request);
  if (!supabase || !admin) return NextResponse.json({ok:false,error:"ADMIN_ONLY"},{status:403});
  const {data,error} = await supabase.from("staff_users").select("id,staff_code,full_name,email,role,account_status,city,phone,created_at").neq("role","admin").order("created_at",{ascending:false});
  if (error) return NextResponse.json({ok:false,error:"STAFF_LOAD_FAILED"},{status:503});
  return NextResponse.json({ok:true,staff:data ?? []},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(request: NextRequest) {
  const {supabase,admin} = await getActiveAdmin(request);
  if (!supabase || !admin) return NextResponse.json({ok:false,error:"ADMIN_ONLY"},{status:403});
  try {
    const b = await request.json();
    const full_name=String(b.full_name||"").trim(), email=String(b.email||"").trim().toLowerCase();
    const password=String(b.password||""), role=String(b.role||""), city=String(b.city||"Casablanca").trim(), phone=String(b.phone||"").trim();
    if(full_name.length<2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<10 || !roles.includes(role as typeof roles[number])) return NextResponse.json({ok:false,error:"INVALID_FIELDS",message:"تحقق من البيانات. كلمة السر خاصها 10 أحرف على الأقل."},{status:400});
    const staff_code=`BR${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const {data,error}=await supabase.from("staff_users").insert({staff_code,full_name,email,password_hash:hashPassword(password),role,account_status:"active",city:city||"Casablanca",phone:phone||null,created_by:admin.id}).select("id,staff_code,full_name,email,role,account_status,city,phone,created_at").single();
    if(error) return NextResponse.json({ok:false,error:"STAFF_CREATE_FAILED",message:error.code==="23505"?"هاد البريد الإلكتروني مسجل من قبل.":"تعذر حفظ الموظف في قاعدة البيانات."},{status:error.code==="23505"?409:503});
    return NextResponse.json({ok:true,staff:data},{status:201});
  } catch { return NextResponse.json({ok:false,error:"INVALID_REQUEST"},{status:400}); }
}

export async function PATCH(request: NextRequest) {
  const {supabase,admin}=await getActiveAdmin(request);
  if(!supabase||!admin) return NextResponse.json({ok:false,error:"ADMIN_ONLY"},{status:403});
  try {
    const b=await request.json(); const id=String(b.id||"");
    const patch:Record<string,string>={};
    if(b.role!==undefined && roles.includes(b.role)) patch.role=b.role;
    if(["active","suspended","revoked"].includes(b.account_status)) patch.account_status=b.account_status;
    if(!id || !Object.keys(patch).length) return NextResponse.json({ok:false,error:"INVALID_FIELDS"},{status:400});
    const {data,error}=await supabase.from("staff_users").update(patch).eq("id",id).neq("role","admin").select("id,staff_code,full_name,email,role,account_status,city,phone").maybeSingle();
    if(error||!data) return NextResponse.json({ok:false,error:"STAFF_UPDATE_FAILED"},{status:400});
    return NextResponse.json({ok:true,staff:data});
  } catch { return NextResponse.json({ok:false,error:"INVALID_REQUEST"},{status:400}); }
}
