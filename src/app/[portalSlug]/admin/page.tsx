import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import BrandirasckHubV4 from "@/components/BrandirasckHub";
import FirstAdminSetup from "@/components/FirstAdminSetup";
import { getStaffIdFromToken } from "@/lib/auth";
import { getServiceSupabaseClient } from "@/lib/supabase";

type Props = { params: Promise<{ portalSlug: string }> };
export const dynamic = "force-dynamic";

export default async function AdminPortalPage({ params }: Props) {
  const { portalSlug } = await params;
  const expectedSlug = process.env.ADMIN_PORTAL_SLUG;
  if (!expectedSlug || portalSlug !== expectedSlug) notFound();
  const supabase = getServiceSupabaseClient();
  if (!supabase) return <main className="min-h-screen bg-[#070b14] text-white grid place-items-center p-6">إعدادات Supabase غير مكتملة على الخادم.</main>;
  const { data: bootstrap, error } = await supabase.from("brandirasck_bootstrap_state").select("initialized_at").eq("id",true).maybeSingle();
  if (error) return <main className="min-h-screen bg-[#070b14] text-white grid place-items-center p-6">خاص تطبيق Migration V4.3 على Supabase قبل تفعيل البوابة.</main>;
  if (!bootstrap?.initialized_at) return <FirstAdminSetup />;
  const cookieStore = await cookies();
  const staffId = getStaffIdFromToken(cookieStore.get("br_staff_session")?.value);
  if (staffId) {
    const { data: user } = await supabase.from("staff_users").select("id,role,account_status").eq("id",staffId).maybeSingle();
    if (user?.role !== "admin" || user.account_status !== "active") notFound();
  }
  return <BrandirasckHubV4 adminOnly />;
}
