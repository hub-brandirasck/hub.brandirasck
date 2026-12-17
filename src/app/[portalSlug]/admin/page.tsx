
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import BrandirasckHubV4 from "@/components/BrandirasckHub";
import FirstAdminSetup from "@/components/FirstAdminSetup";
import { getStaffIdFromToken } from "@/lib/auth";
import { getServiceSupabaseClient } from "@/lib/supabase";

type Props = {
  params: Promise<{ portalSlug: string }>;
};

export const dynamic = "force-dynamic";

export default async function AdminPortalPage({ params }: Props) {
  const { portalSlug } = await params;
  const expectedSlug = process.env.ADMIN_PORTAL_SLUG;

  if (!expectedSlug || portalSlug !== expectedSlug) {
    notFound();
  }

  const supabase = getServiceSupabaseClient();

  if (!supabase) {
    console.error("[ADMIN_BOOTSTRAP_ERROR] Supabase server configuration is missing.");

    return (
      <main className="min-h-screen bg-[#070b14] text-white grid place-items-center p-6">
        إعدادات Supabase غير مكتملة على الخادم.
      </main>
    );
  }

  const { data: bootstrap, error } = await supabase
    .from("brandirasck_bootstrap_state")
    .select("initialized_at")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    console.error("[ADMIN_BOOTSTRAP_ERROR]", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return (
      <main className="min-h-screen bg-[#070b14] text-white grid place-items-center p-6">
        وقع خطأ أثناء الاتصال بقاعدة البيانات. راجع سجلات الخادم.
      </main>
    );
  }

  if (!bootstrap?.initialized_at) {
    return <FirstAdminSetup />;
  }

  const cookieStore = await cookies();
  const staffId = getStaffIdFromToken(
    cookieStore.get("br_staff_session")?.value
  );

  if (staffId) {
    const { data: user, error: userError } = await supabase
      .from("staff_users")
      .select("id, role, account_status")
      .eq("id", staffId)
      .maybeSingle();

    if (userError) {
      console.error("[ADMIN_STAFF_CHECK_ERROR]", {
        code: userError.code,
        message: userError.message,
      });

      notFound();
    }

    if (user?.role !== "admin" || user.account_status !== "active") {
      notFound();
    }
  }

  return <BrandirasckHubV4 adminOnly />;
}
