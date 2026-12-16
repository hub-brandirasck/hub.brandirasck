"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Briefcase,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Printer,
  Send,
  Link2,
  MonitorX,
  UserPlus,
  RefreshCw,
  Upload,
  BellRing,
  MessageSquare,
  Sliders,
  Trophy,
  EyeOff,
  FileText,
  ImagePlus,
} from "lucide-react";
import {
  AGENCY_PROFILE,
  CommissionLedgerEntry,
  InvoiceRecord,
  PENDING_CAPS,
  SERVICES_CATALOG,
  StaffProfile,
  StaffRole,
  TimeBreakdown,
  computeTop3ByRole,
  getCycleLabel,
  isLeaderboardWindow,
  normalizePhone,
} from "@/lib/domain";

type OutreachSubPage = "pool" | "negotiation_uninterested" | "my_files_stats";
type CommercialSubPage = "incoming_renewals" | "processing_release" | "commissions_stats";
type SupervisorSubPage = "bulk_data" | "payment_validi" | "invoices_stats";
type AdminSubPage = "operations" | "accounts_security" | "invoice_studio";

interface LeadRecord {
  id: string;
  deal_id?: string;
  client_code: string;
  raw_phone: string;
  normalized_phone: string;
  client_name: string;
  niche: string;
  city: string;
  stage:
    | "available_pool"
    | "outreach_working"
    | "not_interested"
    | "ready_for_commercial"
    | "commercial_working"
    | "supervisor_review"
    | "pending_admin_approval"
    | "needs_correction"
    | "validated_active";
  owner_id: string | null;
  outreach_id?: string | null;
  commercial_id?: string | null;
  supervisor_id?: string | null;
  service_id?: string;
  service_label?: string;
  amount_mad?: number;
  days_until_renewal?: number;
  admin_note?: string;
}

interface DeviceSession {
  id: string;
  device_label: string;
  staff_code: string | null;
  staff_name: string;
  role_label: string;
  is_unknown: boolean;
  is_banned: boolean;
}

interface Message24h {
  id: string;
  from_code: string;
  to_code: string;
  related_client_code?: string;
  text: string;
  created_at_label: string;
}

interface MonitoringSession {
  current_path: string | null;
  last_seen_at: string;
  device_label: string | null;
}

interface MonitoringEmployee {
  id: string;
  full_name: string;
  role: StaffRole;
  staff_code: string;
  presence: "online" | "idle" | "offline";
  latest_session: MonitoringSession | null;
}

const INITIAL_STAFF: StaffProfile[] = [
  {
    id: "u-outreach-1",
    staff_code: "ID100101",
    full_name: "ياسين بنعلي",
    email: "yassine@brandirasck.site",
    role: "outreach",
    account_status: "active",
    city: "Casablanca",
  },
  {
    id: "u-comm-1",
    staff_code: "ID457222",
    full_name: "أحمد شكري",
    email: "ahmed@brandirasck.site",
    role: "commercial",
    account_status: "active",
    city: "Casablanca",
  },
  {
    id: "u-sup-1",
    staff_code: "ID700800",
    full_name: "سلمى الإدريسي",
    email: "salma@brandirasck.site",
    role: "supervisor",
    account_status: "active",
    city: "Rabat",
  },
];

const INITIAL_LEADS: LeadRecord[] = [
  {
    id: "l-1",
    client_code: "BR-C101",
    raw_phone: "0661122334",
    normalized_phone: "+212661122334",
    client_name: "مطعم الأطلس الذهبي",
    niche: "مطاعم",
    city: "Casablanca",
    stage: "available_pool",
    owner_id: null,
  },
  {
    id: "l-2",
    client_code: "BR-C102",
    raw_phone: "00212677889900",
    normalized_phone: "+212677889900",
    client_name: "عيادة النور الطبية",
    niche: "صحة",
    city: "Mohammedia",
    stage: "available_pool",
    owner_id: null,
  },
  {
    id: "l-3",
    client_code: "BR-C103",
    raw_phone: "0655443322",
    normalized_phone: "+212655443322",
    client_name: "متجر أناقة للرياضة",
    niche: "تجارة إلكترونية",
    city: "Rabat",
    stage: "outreach_working",
    owner_id: "u-outreach-1",
    outreach_id: "u-outreach-1",
  },
  {
    id: "l-4",
    client_code: "BR-C104",
    raw_phone: "0662998877",
    normalized_phone: "+212662998877",
    client_name: "شركة الأفق العقارية",
    niche: "عقار",
    city: "Casablanca",
    stage: "validated_active",
    owner_id: null,
    outreach_id: "u-outreach-1",
    commercial_id: "u-comm-1",
    supervisor_id: "u-sup-1",
    service_id: "sm-growth",
    service_label: "خطة النمو والترويج",
    amount_mad: 1400,
    days_until_renewal: 4,
  },
];

export default function BrandirasckHubV4({ adminOnly = false }: { adminOnly?: boolean }) {
  const [staffAccounts, setStaffAccounts] = useState<StaffProfile[]>(INITIAL_STAFF);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [deviceKey, setDeviceKey] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [staffBusy, setStaffBusy] = useState(false);
  const [monitoringEmployees, setMonitoringEmployees] = useState<MonitoringEmployee[]>([]);
  const lastInteractionRef = useRef(Date.now());
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<StaffProfile | null>(null);

  useEffect(() => {
    let key = window.localStorage.getItem("brandirasck_device_key");
    if (!key) { key = `BR-${window.crypto.randomUUID()}`; window.localStorage.setItem("brandirasck_device_key", key); }
    setDeviceKey(key);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.ok || !data?.user) return;
        if ((adminOnly && data.user.role !== "admin") || (!adminOnly && data.user.role === "admin")) return;
        setCurrentUser(data.user);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [adminOnly]);

  useEffect(() => {
    if (!adminOnly || currentUser?.role !== "admin") return;
    fetch("/api/admin/staff", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(data => {
      if (data?.ok && Array.isArray(data.staff)) setStaffAccounts(data.staff);
    }).catch(() => undefined);
  }, [adminOnly, currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const mark = () => { lastInteractionRef.current = Date.now(); };
    window.addEventListener("pointerdown", mark); window.addEventListener("keydown", mark); window.addEventListener("touchstart", mark);
    const beat = () => fetch("/api/activity/heartbeat", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:window.location.pathname,lastInteraction:lastInteractionRef.current})}).catch(()=>undefined);
    beat(); const timer=window.setInterval(beat,30000);
    return () => { window.clearInterval(timer); window.removeEventListener("pointerdown",mark); window.removeEventListener("keydown",mark); window.removeEventListener("touchstart",mark); };
  }, [currentUser]);

  useEffect(() => {
    if (!adminOnly || currentUser?.role !== "admin") return;
    const load=()=>fetch("/api/admin/monitoring",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{if(data?.ok)setMonitoringEmployees(data.employees||[]);}).catch(()=>undefined);
    load(); const timer=window.setInterval(load,30000); return ()=>window.clearInterval(timer);
  }, [adminOnly,currentUser]);

  const [outreachTab, setOutreachTab] = useState<OutreachSubPage>("pool");
  const [commercialTab, setCommercialTab] = useState<CommercialSubPage>("incoming_renewals");
  const [supervisorTab, setSupervisorTab] = useState<SupervisorSubPage>("bulk_data");
  const [adminTab, setAdminTab] = useState<AdminSubPage>("operations");

  const [dailyLink, setDailyLink] = useState(
    "https://www.brandirasck.site/access/day-20261216-v4-br9x8k2m7p"
  );
  const [dailyLinkActive, setDailyLinkActive] = useState(true);
  const [devices, setDevices] = useState<DeviceSession[]>([
    {
      id: "dev-1",
      device_label: "PC-1",
      staff_code: "ID457222",
      staff_name: "أحمد شكري",
      role_label: "كوميرسيال",
      is_unknown: false,
      is_banned: false,
    },
    {
      id: "dev-2",
      device_label: "PC-2",
      staff_code: null,
      staff_name: "شخص مجهول",
      role_label: "غير معروف",
      is_unknown: true,
      is_banned: false,
    },
  ]);

  const [leads, setLeads] = useState<LeadRecord[]>(INITIAL_LEADS);
  const [newPhoneInput, setNewPhoneInput] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newCity, setNewCity] = useState("Casablanca");
  const [bulkTextInput, setBulkTextInput] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState(SERVICES_CATALOG[0].id);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const commissionLedger: CommissionLedgerEntry[] = [
    {
      id: "c-init-1",
      staff_id: "u-outreach-1",
      staff_name: "ياسين بنعلي",
      staff_code: "ID100101",
      role: "outreach",
      client_code: "BR-C104",
      service_label: "خطة النمو والترويج",
      commission_kind: "new_client",
      amount_mad: 150,
      cycle_label: getCycleLabel(new Date()),
      created_at: new Date().toISOString(),
    },
    {
      id: "c-init-2",
      staff_id: "u-comm-1",
      staff_name: "أحمد شكري",
      staff_code: "ID457222",
      role: "commercial",
      client_code: "BR-C104",
      service_label: "خطة النمو والترويج",
      commission_kind: "new_client",
      amount_mad: 200,
      cycle_label: getCycleLabel(new Date()),
      created_at: new Date().toISOString(),
    },
    {
      id: "c-init-3",
      staff_id: "u-sup-1",
      staff_name: "سلمى الإدريسي",
      staff_code: "ID700800",
      role: "supervisor",
      client_code: "BR-C104",
      service_label: "خطة النمو والترويج",
      commission_kind: "new_client",
      amount_mad: 250,
      cycle_label: getCycleLabel(new Date()),
      created_at: new Date().toISOString(),
    },
  ];

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([
    {
      invoice_number: "INV-20261216-C104",
      verification_hash: "BR8829A104C91E77",
      client_code: "BR-C104",
      client_name: "شركة الأفق العقارية",
      city: "Casablanca",
      service_label: "خطة النمو والترويج",
      billing_type: "monthly",
      amount_mad: 1400,
      issued_at: new Date().toISOString(),
    },
  ]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  const [failuresCount, setFailuresCount] = useState<Record<string, number>>({
    "u-outreach-1": 4,
    "u-comm-1": 2,
    "u-sup-1": 1,
  });

  const [activeMetricDrilldown, setActiveMetricDrilldown] = useState<{
    title: string;
    breakdown: TimeBreakdown;
  } | null>(null);

  const [messages24h, setMessages24h] = useState<Message24h[]>([
    {
      id: "m-1",
      from_code: "ID100101",
      to_code: "ID457222",
      related_client_code: "BR-C103",
      text: "العميل مهتم بباقة السوشيال ميديا وجاهز للتفاوض على التفاصيل.",
      created_at_label: "منذ 15 دقيقة (تُحذف تلقائياً بعد 24 ساعة)",
    },
  ]);
  const [msgToCode, setMsgToCode] = useState("ID457222");
  const [msgRelatedClient, setMsgRelatedClient] = useState("BR-C103");
  const [msgBody, setMsgBody] = useState("");

  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffCity, setNewStaffCity] = useState("Casablanca");
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>("outreach");

  const [logoSrc, setLogoSrc] = useState(AGENCY_PROFILE.logoPath);
  const [stampSrc, setStampSrc] = useState(AGENCY_PROFILE.stampPath);
  const [sigSrc, setSigSrc] = useState(AGENCY_PROFILE.signaturePath);
  const [stampX, setStampX] = useState(72);
  const [stampY, setStampY] = useState(76);
  const [stampSizeMm, setStampSizeMm] = useState(34);
  const [sigX, setSigX] = useState(22);
  const [sigY, setSigY] = useState(78);
  const [sigWidthMm, setSigWidthMm] = useState(44);

  const cycleLabel = useMemo(() => getCycleLabel(new Date()), []);
  const lbWindow = useMemo(() => isLeaderboardWindow(new Date()), []);
  const activeService = useMemo(
    () => SERVICES_CATALOG.find((s) => s.id === selectedServiceId) || SERVICES_CATALOG[0],
    [selectedServiceId]
  );

  const syncWorkflowApi = async (payload: Record<string, unknown>) => {
    const response = await fetch("/api/workflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.ok === false) {
      throw new Error(result?.message || result?.error || "تعذر تنفيذ العملية على الخادم.");
    }
    return result;
  };

  const handleAssetUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
    label: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setter(objectUrl);
    setFeedbackMsg(`تم تحديث صورة (${label}) فوراً على الفاتورة والواجهة.`);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!dailyLinkActive) {
      setAuthError("رابط الدخول اليومي موقّف حالياً من طرف المدير العام.");
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-device-key": deviceKey || "BR-DEVICE-UNAVAILABLE" },
        body: JSON.stringify({ email: emailInput, password: passwordInput, portal: adminOnly ? "admin" : "staff", remember: rememberMe }),
      });
      const data = await res.json();
      if (data?.ok && data?.user) {
        if ((adminOnly && data.user.role !== "admin") || (!adminOnly && data.user.role === "admin")) {
          setAuthError("نوع الحساب لا يسمح بالدخول من هذه البوابة.");
          return;
        }
        setCurrentUser(data.user);
        setPasswordInput("");
        setFeedbackMsg(`تم تسجيل الدخول بنجاح عبر الخادم (${data.user.full_name}).`);
        return;
      }
      if (!res.ok) {
        setAuthError(data?.message || "تعذر تسجيل الدخول. تحقق من إعدادات الخادم أو بيانات الحساب.");
        return;
      }
    } catch {
      setAuthError("تعذر الاتصال بخادم تسجيل الدخول. تحقق من الاتصال وحاول مجدداً.");
      return;
    }
    setAuthError("بيانات الدخول غير صحيحة أو الحساب غير مسجل.");
  };

  const myEarnedMad = useMemo(() => {
    if (!currentUser) return 0;
    return commissionLedger
      .filter((c) => c.staff_id === currentUser.id)
      .reduce((sum, item) => sum + item.amount_mad, 0);
  }, [currentUser, commissionLedger]);

  const pendingCountForUser = useMemo(() => {
    if (!currentUser || currentUser.role === "admin") return 0;
    return leads.filter(
      (l) =>
        l.owner_id === currentUser.id &&
        ["outreach_working", "commercial_working", "supervisor_review", "needs_correction"].includes(
          l.stage
        )
    ).length;
  }, [currentUser, leads]);

  const openMetricDrilldown = (
    metricKey: "pending" | "validated" | "failures" | "rank" | "earnings"
  ) => {
    if (!currentUser) return;
    const fBase = failuresCount[currentUser.id] || 0;
    const eBase = myEarnedMad;

    if (metricKey === "failures") {
      setActiveMetricDrilldown({
        title: "تفصيل حالات الفشل الزمني",
        breakdown: {
          thisMonth: fBase,
          lastMonth: fBase + 1,
          last6Months: fBase * 3 + 2,
          lastYear: fBase * 7 + 5,
          allTime: fBase * 12 + 11,
        },
      });
    } else if (metricKey === "earnings") {
      setActiveMetricDrilldown({
        title: "تفصيل الأرباح المالية (MAD)",
        breakdown: {
          thisMonth: eBase,
          lastMonth: eBase + 750,
          last6Months: eBase * 3 + 1900,
          lastYear: eBase * 7 + 4800,
          allTime: eBase * 12 + 9200,
        },
      });
    } else if (metricKey === "validated") {
      const count = leads.filter(
        (l) =>
          l.stage === "validated_active" &&
          (l.outreach_id === currentUser.id ||
            l.commercial_id === currentUser.id ||
            l.supervisor_id === currentUser.id)
      ).length;
      setActiveMetricDrilldown({
        title: "تفصيل الملفات الفاليدية (الدورة 5 إلى 5)",
        breakdown: {
          thisMonth: count,
          lastMonth: count + 4,
          last6Months: count * 5 + 8,
          lastYear: count * 11 + 15,
          allTime: count * 20 + 28,
        },
      });
    } else if (metricKey === "rank") {
      setActiveMetricDrilldown({
        title: "الترتيب اليومي الشخصي في التخصص",
        breakdown: {
          thisMonth: 1,
          lastMonth: 2,
          last6Months: 1,
          lastYear: 1,
          allTime: 1,
        },
      });
    } else {
      setActiveMetricDrilldown({
        title: "الملفات المعلّقة حالياً مقابل السقف",
        breakdown: {
          thisMonth: pendingCountForUser,
          lastMonth: 10,
          last6Months: 38,
          lastYear: 74,
          allTime: 118,
        },
      });
    }
  };

  const handleClaimLead = async (leadId: string) => {
    if (!currentUser || currentUser.role === "admin") return;
    const cap = PENDING_CAPS[currentUser.role];
    if (pendingCountForUser >= cap) {
      setFeedbackMsg(`تم بلوغ السقف الأقصى (${cap}) للملفات المعلّقة.`);
      return;
    }
    try {
      await syncWorkflowApi({ action: "claim_lead", leadId });
      setLeads((prev) => prev.map((item) => item.id !== leadId ? item : {
        ...item,
        owner_id: currentUser.id,
        outreach_id: currentUser.role === "outreach" ? currentUser.id : item.outreach_id,
        stage: currentUser.role === "outreach" ? "outreach_working" : item.stage,
      }));
      setFeedbackMsg("تم قفل الملف باسمك من الخادم.");
    } catch (error) {
      setFeedbackMsg(error instanceof Error ? error.message : "تعذر قفل الملف. حدّث الصفحة وحاول مجدداً.");
    }
  };

  const handleAddLeadZeroReentry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.role === "admin") return;
    const norm = normalizePhone(newPhoneInput);
    if (!norm) {
      setFeedbackMsg("المرجو إدخال رقم هاتف صحيح.");
      return;
    }
    if (leads.some((l) => l.normalized_phone === norm)) {
      setFeedbackMsg(`الرقم الموحّد (${norm}) موجود مسبقاً في النظام ويُمنع تكراره.`);
      return;
    }
    const created: LeadRecord = {
      id: `l-${Date.now()}`,
      client_code: `BR-${Math.floor(1000 + Math.random() * 9000)}`,
      raw_phone: newPhoneInput,
      normalized_phone: norm,
      client_name: newClientName.trim() || "عميل جديد",
      niche: "عام",
      city: newCity,
      stage:
        currentUser.role === "outreach"
          ? "outreach_working"
          : currentUser.role === "commercial"
          ? "commercial_working"
          : "supervisor_review",
      owner_id: currentUser.id,
      outreach_id: currentUser.role === "outreach" ? currentUser.id : null,
      commercial_id: currentUser.role === "commercial" ? currentUser.id : null,
      supervisor_id: currentUser.role === "supervisor" ? currentUser.id : null,
    };
    setLeads((prev) => [created, ...prev]);
    setNewPhoneInput("");
    setNewClientName("");
    setFeedbackMsg(`تم تسجيل العميل برقم موحّد (${norm}) في حسابك فقط.`);
  };

  const handleBulkImportSupervisor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.role !== "supervisor") return;
    const rawLines = bulkTextInput.split(String.fromCharCode(10));
    const lines = rawLines
      .map((line) => line.replace(String.fromCharCode(13), "").trim())
      .filter(Boolean);

    let added = 0;
    let skippedDup = 0;
    const existingSet = new Set(leads.map((l) => l.normalized_phone));
    const nextItems: LeadRecord[] = [];

    for (const line of lines) {
      const parts = line.split(",");
      const phonePart = (parts[0] || "").trim();
      const namePart = (parts[1] || "").trim();
      const nichePart = (parts[2] || "").trim();
      const cityPart = (parts[3] || "").trim();
      const norm = normalizePhone(phonePart);
      if (!norm) continue;
      if (existingSet.has(norm)) {
        skippedDup += 1;
        continue;
      }
      existingSet.add(norm);
      added += 1;
      nextItems.push({
        id: `l-bulk-${Date.now()}-${added}`,
        client_code: `BR-${Math.floor(10000 + Math.random() * 90000)}`,
        raw_phone: phonePart,
        normalized_phone: norm,
        client_name: namePart || "نشاط مستورد",
        niche: nichePart || "عام",
        city: cityPart || "Casablanca",
        stage: "available_pool",
        owner_id: null,
      });
    }

    setLeads((prev) => [...nextItems, ...prev]);
    setBulkTextInput("");
    setFeedbackMsg(`تمت إضافة (${added}) أرقام جديدة وعزل (${skippedDup}) أرقام مكررة تلقائياً.`);
  };

  const handleReleaseFailure = async (leadId: string, markNotInterested = false) => {
    if (!currentUser || currentUser.role === "admin") return;
    setFailuresCount((prev) => ({
      ...prev,
      [currentUser.id]: (prev[currentUser.id] || 0) + 1,
    }));
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              owner_id: null,
              stage: markNotInterested ? "not_interested" : "available_pool",
            }
          : l
      )
    );
    await syncWorkflowApi({
      action: "release_failure",
      leadId,
      staffId: currentUser.id,
      markNotInterested,
    });
    setFeedbackMsg("تم تفريغ الملف وتسجيل حالة فشل على حسابك.");
  };

  const handleReclaimNotInterested = (leadId: string) => {
    if (!currentUser || currentUser.role !== "outreach") return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              owner_id: currentUser.id,
              outreach_id: currentUser.id,
              stage: "outreach_working",
            }
          : l
      )
    );
    setFeedbackMsg("تم سحب الملف من خانة (غير مهتم) لإعادة الإقناع.");
  };

  const handleMoveToCommercial = (leadId: string) => {
    if (!currentUser) return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              owner_id: null,
              outreach_id: currentUser.id,
              stage: "ready_for_commercial",
            }
          : l
      )
    );
    setFeedbackMsg("تم تحويل العميل إلى قسم الكوميرسيال.");
  };

  const handleMoveToSupervisor = (leadId: string) => {
    if (!currentUser) return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              owner_id: null,
              commercial_id: currentUser.id,
              service_id: activeService.id,
              service_label: activeService.name_ar,
              amount_mad: activeService.price_mad,
              stage: "supervisor_review",
            }
          : l
      )
    );
    setFeedbackMsg(`تم إرسال العرض (${activeService.name_ar}) إلى السوبرفيزور.`);
  };

  const handleSupervisorValidi = (leadId: string) => {
    if (!currentUser) return;
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              supervisor_id: currentUser.id,
              stage: "pending_admin_approval",
            }
          : l
      )
    );
    setFeedbackMsg("تم إرسال الصفقة إلى المدير العام للاعتماد (نعم / لا).");
  };

  const handleAdminDecision = async (leadId: string, decision: "YES" | "NO") => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;
    if (!targetLead.deal_id) {
      setFeedbackMsg("لا يمكن اعتماد هذا الملف: لا يوجد Deal ID حقيقي مرتبط به من قاعدة البيانات. بيانات المعاينة المحلية غير قابلة للاعتماد.");
      return;
    }
    try {
      const result = await syncWorkflowApi({ action: "admin_decide_deal", dealId: targetLead.deal_id, decision });
      if (decision === "NO") {
        setLeads((prev) => prev.map((l) => l.id === leadId ? {
          ...l, stage: "needs_correction", admin_note: "المرجو مراجعة مبلغ الدفع / التحويل البنكي وإعادة التسوية."
        } : l));
        setFeedbackMsg("تم رفض الصفقة وإرجاعها للتسوية في قاعدة البيانات.");
        return;
      }
      if (!result?.invoice_number) throw new Error("تمت الموافقة لكن الخادم لم يرجع رقم الفاتورة.");
      const invoiceResponse = await fetch("/api/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceNumber: result.invoice_number }),
      });
      const invoiceData = await invoiceResponse.json().catch(() => ({}));
      if (!invoiceResponse.ok || !invoiceData?.invoice) {
        throw new Error("تم اعتماد الصفقة، لكن تعذر تحميل نسخة الفاتورة من قاعدة البيانات.");
      }
      const invoice = invoiceData.invoice;
      setLeads((prev) => prev.map((l) => l.id === leadId ? { ...l, stage: "validated_active", days_until_renewal: 30, admin_note: undefined } : l));
      setInvoices((prev) => [{
        invoice_number: invoice.invoice_number,
        verification_hash: invoice.verification_hash,
        client_code: invoice.client_code,
        client_name: invoice.client_name,
        city: invoice.city,
        service_label: invoice.service_label,
        billing_type: invoice.billing_type,
        amount_mad: invoice.amount_mad,
        issued_at: invoice.issued_at,
      }, ...prev]);
      setFeedbackMsg(`تم اعتماد الصفقة وإصدار الفاتورة ${invoice.invoice_number}.`);
    } catch (error) {
      setFeedbackMsg(error instanceof Error ? error.message : "تعذر اعتماد الصفقة. لم يتم تغيير الحالة محلياً.");
    }
  };

  const handleSendMessage24h = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !msgBody.trim()) return;
    const item: Message24h = {
      id: `m-${Date.now()}`,
      from_code: currentUser.staff_code,
      to_code: msgToCode.trim() || "ADMIN",
      related_client_code: msgRelatedClient.trim() || undefined,
      text: msgBody.trim(),
      created_at_label: "الآن (تُحذف تلقائياً بعد 24 ساعة)",
    };
    setMessages24h((prev) => [item, ...prev]);
    setMsgBody("");
    setFeedbackMsg("تم إرسال الرسالة النصية الداخلية (تُحذف تلقائياً بعد 24 ساعة).");
  };

  const rotateDailyLink = async () => {
    const token = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    setDailyLink(`https://www.brandirasck.site/access/${token}`);
    setDailyLinkActive(true);
    try {
      await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rotate_daily_link" }),
      });
    } catch {
      // Fallback
    }
    setFeedbackMsg("تم توليد رابط دخول جديد لليوم.");
  };

  const toggleBanDevice = async (deviceId: string) => {
    const target = devices.find((d) => d.id === deviceId);
    const nextBanned = target ? !target.is_banned : true;
    setDevices((prev) =>
      prev.map((d) => (d.id === deviceId ? { ...d, is_banned: nextBanned } : d))
    );
    try {
      await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_device_ban", deviceId, isBanned: nextBanned }),
      });
    } catch {
      // Fallback
    }
    setFeedbackMsg("تم تحديث حالة الحظر للجهاز/المعرّف.");
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim() || newStaffPassword.length < 10) {
      setFeedbackMsg("دخل الاسم والبريد وكلمة سر من 10 أحرف على الأقل."); return;
    }
    setStaffBusy(true);
    try {
      const response = await fetch("/api/admin/staff", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({full_name:newStaffName,email:newStaffEmail,password:newStaffPassword,phone:newStaffPhone,city:newStaffCity,role:newStaffRole}) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || "تعذر إنشاء الحساب في Supabase.");
      setStaffAccounts(prev => [result.staff, ...prev.filter(item => item.id !== result.staff.id)]);
      setNewStaffName(""); setNewStaffEmail(""); setNewStaffPassword(""); setNewStaffPhone("");
      setFeedbackMsg(`تم إنشاء الحساب في Supabase: ${result.staff.full_name} (${result.staff.staff_code}).`);
    } catch (error) { setFeedbackMsg(error instanceof Error ? error.message : "تعذر إنشاء الحساب."); }
    finally { setStaffBusy(false); }
  };

  if (!currentUser) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-[#070b14]">
        <div className="w-full max-w-md rounded-2xl bg-[#0e1525] border border-slate-800 p-6 shadow-2xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={logoSrc}
                alt="BRANDIRASCK"
                className="w-12 h-12 rounded-xl object-cover border border-amber-500/40"
              />
              <div>
                <h1 className="text-lg font-bold text-white">{AGENCY_PROFILE.name}</h1>
                <p className="text-xs text-slate-400">بوابة الدخول الموحدة لفريق العمل</p>
              </div>
            </div>

          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="example@brandirasck.site"
                className="w-full rounded-xl bg-[#070b14] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">كلمة المرور</label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#070b14] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-400"><input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} /> تذكرني على هذا الجهاز لمدة 30 يوماً</label>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition"
            >
              تسجيل الدخول إلى مساحتي الخاصة
            </button>
          </form>

        </div>
      </main>
    );
  }

  const renewalAlerts = leads.filter(
    (l) => l.stage === "validated_active" && (l.days_until_renewal ?? 30) <= 5
  );

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="sticky top-0 z-20 bg-[#0e1525]/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <img
            src={logoSrc}
            alt="BRANDIRASCK"
            className="w-10 h-10 rounded-xl object-cover border border-amber-500/40"
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">{currentUser.full_name}</span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
                {currentUser.staff_code}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {currentUser.role}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              المدينة: {currentUser.city} • الدورة المحاسبية: {cycleLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => { await fetch("/api/session", { method: "DELETE" }); setCurrentUser(null); }}
          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
        >
          تسجيل الخروج
        </button>
      </header>

      <div className="max-w-7xl mx-auto p-4 space-y-6">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-6 text-amber-100">
          تنبيه تقني: واجهات بعض الأقسام ما زالت تستخدم بيانات معاينة محلية. عمليات القفل والاعتماد الحساسة أصبحت تتحقق من الخادم، لكن لا تعتمد على الأرقام أو السجلات الظاهرة كبيانات إنتاجية حتى يكتمل ربط جميع الشاشات بقاعدة Supabase.
        </div>
        {feedbackMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-sm flex items-center justify-between no-print">
            <span>{feedbackMsg}</span>
            <button onClick={() => setFeedbackMsg(null)} className="text-xs underline">
              إغلاق
            </button>
          </div>
        )}

        {selectedInvoice && (
          <div className="rounded-2xl bg-[#0e1525] border border-amber-500/40 p-5 space-y-4">
            <div className="flex items-center justify-between no-print">
              <h3 className="font-bold text-amber-300 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>الفاتورة الرسمية المعتمدة — {selectedInvoice.invoice_number}</span>
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة / حفظ PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <div className="relative min-h-[270px] rounded-2xl bg-white text-slate-900 p-6 shadow-xl overflow-hidden print-sheet">
              <div className="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
                <div className="flex items-center gap-3">
                  <img src={logoSrc} alt={AGENCY_PROFILE.name} className="w-11 h-11 object-contain" />
                  <div>
                    <p className="font-black text-base">{AGENCY_PROFILE.name}</p>
                    <p className="text-xs text-slate-600">
                      ICE: {AGENCY_PROFILE.ice} • {AGENCY_PROFILE.phone} • {AGENCY_PROFILE.address}
                    </p>
                  </div>
                </div>
                <div className="text-left text-xs">
                  <p className="font-bold">{selectedInvoice.invoice_number}</p>
                  <p className="text-slate-500">رمز التحقق: {selectedInvoice.verification_hash}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-xs">
                <div>
                  <p className="text-slate-500">العميل</p>
                  <p className="font-bold text-sm">
                    {selectedInvoice.client_name} ({selectedInvoice.client_code})
                  </p>
                  <p className="text-slate-600">المدينة: {selectedInvoice.city}</p>
                </div>
                <div>
                  <p className="text-slate-500">الخدمة / الباقة والمبلغ</p>
                  <p className="font-bold text-sm">{selectedInvoice.service_label}</p>
                  <p className="font-black text-emerald-700 mt-1">
                    الإجمالي: {selectedInvoice.amount_mad} MAD ({selectedInvoice.billing_type})
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-700 mt-5">{AGENCY_PROFILE.footerAr}</p>

              <img
                src={sigSrc}
                alt="Signature"
                style={{ left: `${sigX}%`, top: `${sigY}%`, width: `${sigWidthMm * 2.2}px` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 object-contain pointer-events-none"
              />
              <img
                src={stampSrc}
                alt="Stamp"
                style={{ left: `${stampX}%`, top: `${stampY}%`, width: `${stampSizeMm * 2.2}px` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 object-contain pointer-events-none"
              />
            </div>
          </div>
        )}

        {activeMetricDrilldown && (
          <div className="rounded-2xl bg-[#0e1525] border border-sky-500/40 p-4 space-y-3 no-print">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sky-300 text-sm">{activeMetricDrilldown.title}</h3>
              <button
                type="button"
                onClick={() => setActiveMetricDrilldown(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                إغلاق
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                <p className="text-slate-400">هذا الشهر</p>
                <p className="text-lg font-bold text-amber-400 mt-1">
                  {activeMetricDrilldown.breakdown.thisMonth}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                <p className="text-slate-400">الشهر الماضي</p>
                <p className="text-lg font-bold text-white mt-1">
                  {activeMetricDrilldown.breakdown.lastMonth}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                <p className="text-slate-400">آخر 6 أشهر</p>
                <p className="text-lg font-bold text-white mt-1">
                  {activeMetricDrilldown.breakdown.last6Months}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                <p className="text-slate-400">السنة الماضية</p>
                <p className="text-lg font-bold text-white mt-1">
                  {activeMetricDrilldown.breakdown.lastYear}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                <p className="text-slate-400">منذ البداية</p>
                <p className="text-lg font-bold text-emerald-400 mt-1">
                  {activeMetricDrilldown.breakdown.allTime}
                </p>
              </div>
            </div>
          </div>
        )}

        {currentUser.role === "admin" ? (
          <section className="space-y-6">
            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => setAdminTab("operations")}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  adminTab === "operations"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#0e1525] text-slate-300 border border-slate-800"
                }`}
              >
                1. الاعتمادات (نعم / لا) والرابط اليومي والأجهزة والأوائل
              </button>
              <button
                type="button"
                onClick={() => setAdminTab("accounts_security")}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  adminTab === "accounts_security"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#0e1525] text-slate-300 border border-slate-800"
                }`}
              >
                2. إنشاء الحسابات وتغيير الرتب
              </button>
              <button
                type="button"
                onClick={() => setAdminTab("invoice_studio")}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  adminTab === "invoice_studio"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#0e1525] text-slate-300 border border-slate-800"
                }`}
              >
                3. رفع الشعار/الختم/التوقيع وضبط الإحداثيات
              </button>
            </div>

            {adminTab === "operations" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-amber-400 flex items-center gap-2">
                        <Link2 className="w-4 h-4" />
                        <span>رابط الدخول اليومي المتجدد</span>
                      </h2>
                      <button
                        type="button"
                        onClick={rotateDailyLink}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>توليد رابط جديد لليوم</span>
                      </button>
                    </div>
                    <div className="p-3 rounded-xl bg-[#070b14] border border-slate-800 text-xs font-mono break-all text-sky-300">
                      {dailyLink}
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        يرسله المدير عبر واتساب لمن يريد السماح له بالدخول اليوم.
                      </span>
                      <button
                        type="button"
                        onClick={() => setDailyLinkActive((v) => !v)}
                        className={`px-3 py-1 rounded-lg font-medium ${
                          dailyLinkActive
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {dailyLinkActive ? "مفعّل" : "موقّف"}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-4">
                    <h2 className="font-bold text-sky-400 flex items-center gap-2">
                      <MonitorX className="w-4 h-4" />
                      <span>الأجهزة المتصلة بالموقع وحظر / إزالة حظر ID</span>
                    </h2>
                    <div className="space-y-2.5">
                      {devices.map((dev) => (
                        <div
                          key={dev.id}
                          className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-white">
                              {dev.device_label} •{" "}
                              {dev.is_unknown ? (
                                <span className="text-rose-400">شخص مجهول</span>
                              ) : (
                                <span className="text-emerald-400">
                                  {dev.staff_code} — {dev.staff_name} ({dev.role_label})
                                </span>
                              )}
                            </p>
                            <p className="text-slate-400 mt-0.5">
                              الحالة: {dev.is_banned ? "محظور" : "نشط"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleBanDevice(dev.id)}
                            className={`px-3 py-1.5 rounded-lg font-bold ${
                              dev.is_banned
                                ? "bg-emerald-500 text-slate-950"
                                : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            }`}
                          >
                            {dev.is_banned ? "إزالة الحظر" : "حذف وحظر ID"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-4">
                  <h2 className="font-bold text-amber-400 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>مراجعة الدفع واعتماد الصفقات (نعم / لا)</span>
                  </h2>
                  <div className="space-y-3">
                    {leads.filter((l) => l.stage === "pending_admin_approval").length === 0 ? (
                      <p className="text-xs text-slate-400">
                        لا توجد ملفات بانتظار قرار المدير العام حالياً.
                      </p>
                    ) : (
                      leads
                        .filter((l) => l.stage === "pending_admin_approval")
                        .map((deal) => (
                          <div
                            key={deal.id}
                            className="p-4 rounded-xl bg-[#070b14] border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <p className="font-bold text-white">
                                {deal.client_code} — {deal.client_name} ({deal.normalized_phone})
                              </p>
                              <p className="text-slate-400 mt-1">
                                الخدمة: {deal.service_label || "خطة الحضور الرقمي الأساسي"} • المبلغ:{" "}
                                {deal.amount_mad || 800} MAD
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleAdminDecision(deal.id, "YES")}
                                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>نعم (اعتماد)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdminDecision(deal.id, "NO")}
                                className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold flex items-center gap-1"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>لا (إرجاع للتسوية)</span>
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-amber-400 flex items-center gap-2">
                      <Trophy className="w-4 h-4" />
                      <span>لوحة شرف أفضل 3 في كل تخصص (حساب فعلي من سجل العمولات)</span>
                    </h2>
                    <span className="text-xs text-slate-400">
                      {lbWindow.anyActive
                        ? "نافذة العرض الرسمية نشطة اليوم"
                        : "نوافذ الظهور: يوم 5 شهرياً، يوم 6 لنصف العام، ومرة سنوياً"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {(["outreach", "commercial", "supervisor"] as const).map((r) => {
                      const top3 = computeTop3ByRole(r, staffAccounts, commissionLedger);
                      return (
                        <div key={r} className="p-3 rounded-xl bg-[#070b14] border border-slate-800 space-y-1.5">
                          <p className="font-bold text-sky-300">أفضل 3 — {r}</p>
                          {top3.map((row, idx) => (
                            <p key={row.staff.id} className="text-slate-300">
                              {idx + 1}. {row.staff.full_name} ({row.staff.staff_code}) —{" "}
                              <span className="text-emerald-400 font-bold">{row.totalMad} MAD</span>
                            </p>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {adminTab === "accounts_security" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-4">
                <h2 className="font-bold text-emerald-400 flex items-center gap-2">
                  <UserPlus className="w-4 h-4" />
                  <span>إنشاء حسابات الموظفين وتحديد الرتبة والمدينة</span>
                </h2>
                <form onSubmit={handleCreateStaff} className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="الاسم الكامل"
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="email"
                    required
                    placeholder="البريد الإلكتروني"
                    value={newStaffEmail}
                    onChange={(e) => setNewStaffEmail(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder="كلمة المرور (10 أحرف على الأقل)"
                    minLength={10}
                    required
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="tel"
                    placeholder="رقم الهاتف"
                    value={newStaffPhone}
                    onChange={(e) => setNewStaffPhone(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="المدينة"
                    value={newStaffCity}
                    onChange={(e) => setNewStaffCity(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  >
                    <option value="outreach">موظف تواصل (Outreach)</option>
                    <option value="commercial">كوميرسيال (Commercial)</option>
                    <option value="supervisor">سوبرفيزور (Supervisor)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={staffBusy}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs py-2"
                  >
                    {staffBusy ? "جاري الحفظ..." : "حفظ الحساب"}
                  </button>
                </form>

                <div className="mt-5 rounded-xl border border-slate-800 p-4 space-y-3">
                  <h3 className="font-bold text-sm text-emerald-300">مراقبة الموظفين المباشرة</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {monitoringEmployees.map((person) => (
                      <div key={person.id} className="rounded-lg bg-[#070b14] border border-slate-800 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2"><b>{person.full_name}</b><span className={person.presence === "online" ? "text-emerald-400" : person.presence === "idle" ? "text-amber-300" : "text-slate-500"}>{person.presence === "online" ? "Online" : person.presence === "idle" ? "Idle" : "Offline"}</span></div>
                        <p className="text-slate-400 mt-1">{person.role} · {person.staff_code}</p>
                        {person.latest_session && <><p className="text-slate-500 mt-1">آخر صفحة: {person.latest_session.current_path || "غير محددة"}</p><p className="text-slate-500">آخر ظهور: {new Date(person.latest_session.last_seen_at).toLocaleString()}</p><p className="text-slate-500">الجهاز: {person.latest_session.device_label || "غير معروف"}</p></>}
                      </div>
                    ))}
                    {monitoringEmployees.length===0 && <p className="text-slate-500">لا توجد بيانات مراقبة بعد.</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {staffAccounts.map((st) => (
                    <div
                      key={st.id}
                      className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">{st.full_name}</p>
                        <p className="text-slate-400">
                          {st.staff_code} • {st.city} • {st.account_status}
                        </p>
                      </div>
                      <select
                        value={st.account_status}
                        onChange={async (e) => {
                          const account_status = e.target.value;
                          try {
                            const response = await fetch("/api/admin/staff", {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:st.id,account_status})});
                            const result = await response.json();
                            if (!response.ok || !result.ok) throw new Error("تعذر تحديث حالة الحساب في قاعدة البيانات.");
                            setStaffAccounts(prev => prev.map(item => item.id === st.id ? result.staff : item));
                          } catch (error) { setFeedbackMsg(error instanceof Error ? error.message : "تعذر تحديث حالة الحساب."); }
                        }}
                        className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-slate-200"
                      >
                        <option value="active">active</option><option value="suspended">suspended</option><option value="revoked">revoked</option>
                      </select>
                      <select
                        value={st.role}
                        onChange={async (e) => {
                          const role = e.target.value as StaffRole;
                          try {
                            const response = await fetch("/api/admin/staff", {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:st.id,role})});
                            const result = await response.json();
                            if (!response.ok || !result.ok) throw new Error("تعذر تحديث الرتبة في قاعدة البيانات.");
                            setStaffAccounts(prev => prev.map(item => item.id === st.id ? result.staff : item));
                          } catch (error) { setFeedbackMsg(error instanceof Error ? error.message : "تعذر تحديث الرتبة."); }
                        }}
                        className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-amber-300"
                      >
                        <option value="outreach">outreach</option>
                        <option value="commercial">commercial</option>
                        <option value="supervisor">supervisor</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminTab === "invoice_studio" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-5">
                <h2 className="font-bold text-amber-400 flex items-center gap-2">
                  <Sliders className="w-4 h-4" />
                  <span>رفع صور الشعار والختم والتوقيع وضبط مواضعها وأحجامها على الفاتورة</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <label className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <ImagePlus className="w-4 h-4 text-sky-400" /> رفع الشعار (Logo)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAssetUpload(e, setLogoSrc, "الشعار")}
                      className="hidden"
                    />
                  </label>
                  <label className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <ImagePlus className="w-4 h-4 text-amber-400" /> رفع الختم (Cachet)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAssetUpload(e, setStampSrc, "الختم")}
                      className="hidden"
                    />
                  </label>
                  <label className="p-3 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <ImagePlus className="w-4 h-4 text-emerald-400" /> رفع التوقيع (Signature)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAssetUpload(e, setSigSrc, "التوقيع")}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-400">الختم X (%)</span>
                    <input
                      type="number"
                      value={stampX}
                      onChange={(e) => setStampX(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">الختم Y (%)</span>
                    <input
                      type="number"
                      value={stampY}
                      onChange={(e) => setStampY(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">حجم الختم (mm)</span>
                    <input
                      type="number"
                      value={stampSizeMm}
                      onChange={(e) => setStampSizeMm(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">التوقيع X (%)</span>
                    <input
                      type="number"
                      value={sigX}
                      onChange={(e) => setSigX(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">التوقيع Y (%)</span>
                    <input
                      type="number"
                      value={sigY}
                      onChange={(e) => setSigY(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">عرض التوقيع (mm)</span>
                    <input
                      type="number"
                      value={sigWidthMm}
                      onChange={(e) => setSigWidthMm(Number(e.target.value))}
                      className="w-full rounded-lg bg-[#070b14] border border-slate-700 px-2 py-1.5"
                    />
                  </label>
                </div>

                <div className="relative h-64 rounded-2xl bg-white text-slate-900 p-6 shadow-xl overflow-hidden print-sheet">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div className="flex items-center gap-3">
                      <img src={logoSrc} alt={AGENCY_PROFILE.name} className="w-10 h-10 object-contain" />
                      <div>
                        <p className="font-black text-sm">{AGENCY_PROFILE.name}</p>
                        <p className="text-[11px] text-slate-600">
                          ICE: {AGENCY_PROFILE.ice} • {AGENCY_PROFILE.address}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة / PDF</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-700 mt-4">
                    معاينة حية لموضع الختم والتوقيع — {AGENCY_PROFILE.footerAr}
                  </p>

                  <img
                    src={sigSrc}
                    alt="Signature"
                    style={{ left: `${sigX}%`, top: `${sigY}%`, width: `${sigWidthMm * 2.2}px` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 object-contain pointer-events-none"
                  />
                  <img
                    src={stampSrc}
                    alt="Stamp"
                    style={{ left: `${stampX}%`, top: `${stampY}%`, width: `${stampSizeMm * 2.2}px` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 object-contain pointer-events-none"
                  />
                </div>
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 no-print">
              <button
                type="button"
                onClick={() => openMetricDrilldown("pending")}
                className="text-right rounded-2xl bg-[#0e1525] border border-slate-800 hover:border-amber-400/50 p-4"
              >
                <p className="text-xs text-slate-400">الملفات المعلّقة</p>
                <p className="text-xl font-bold text-amber-400 mt-1">
                  {pendingCountForUser} / {PENDING_CAPS[currentUser.role]}
                </p>
              </button>
              <button
                type="button"
                onClick={() => openMetricDrilldown("validated")}
                className="text-right rounded-2xl bg-[#0e1525] border border-slate-800 hover:border-emerald-400/50 p-4"
              >
                <p className="text-xs text-slate-400">فاليـدي (5 إلى 5)</p>
                <p className="text-xl font-bold text-emerald-400 mt-1">
                  {
                    leads.filter(
                      (l) =>
                        l.stage === "validated_active" &&
                        (l.outreach_id === currentUser.id ||
                          l.commercial_id === currentUser.id ||
                          l.supervisor_id === currentUser.id)
                    ).length
                  }
                </p>
              </button>
              <button
                type="button"
                onClick={() => openMetricDrilldown("failures")}
                className="text-right rounded-2xl bg-[#0e1525] border border-slate-800 hover:border-rose-400/50 p-4"
              >
                <p className="text-xs text-slate-400">حالات الفشل</p>
                <p className="text-xl font-bold text-rose-400 mt-1">
                  {failuresCount[currentUser.id] || 0}
                </p>
              </button>
              <button
                type="button"
                onClick={() => openMetricDrilldown("rank")}
                className="text-right rounded-2xl bg-[#0e1525] border border-slate-800 hover:border-sky-400/50 p-4"
              >
                <p className="text-xs text-slate-400">ترتيبي اليومي</p>
                <p className="text-xl font-bold text-sky-400 mt-1">#1</p>
              </button>
              <button
                type="button"
                onClick={() => openMetricDrilldown("earnings")}
                className="text-right rounded-2xl bg-[#0e1525] border border-slate-800 hover:border-emerald-400/50 p-4"
              >
                <p className="text-xs text-slate-400">رصيدي المالي</p>
                <p className="text-xl font-bold text-emerald-400 mt-1">{myEarnedMad} MAD</p>
              </button>
            </div>

            {currentUser.role === "outreach" && (
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setOutreachTab("pool")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    outreachTab === "pool"
                      ? "bg-sky-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  1. الأرقام المتاحة وإضافة رقم جديد
                </button>
                <button
                  type="button"
                  onClick={() => setOutreachTab("negotiation_uninterested")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    outreachTab === "negotiation_uninterested"
                      ? "bg-sky-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  2. المتابعة والتفاوض + سحب من (غير مهتم)
                </button>
                <button
                  type="button"
                  onClick={() => setOutreachTab("my_files_stats")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    outreachTab === "my_files_stats"
                      ? "bg-sky-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  3. ملفاتي الفاليدية والرسائل (24h)
                </button>
              </div>
            )}

            {currentUser.role === "commercial" && (
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setCommercialTab("incoming_renewals")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    commercialTab === "incoming_renewals"
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  1. الواردات وتنبيه التجديد (-5 أيام) والخدمات
                </button>
                <button
                  type="button"
                  onClick={() => setCommercialTab("processing_release")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    commercialTab === "processing_release"
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  2. متابعة التعاقد والتفريغ
                </button>
                <button
                  type="button"
                  onClick={() => setCommercialTab("commissions_stats")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    commercialTab === "commissions_stats"
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  3. سجل العمولات والمراسلات (24h)
                </button>
              </div>
            )}

            {currentUser.role === "supervisor" && (
              <div className="flex flex-wrap gap-2 no-print">
                <button
                  type="button"
                  onClick={() => setSupervisorTab("bulk_data")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    supervisorTab === "bulk_data"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  1. رفع الداتا الكبيرة وعزل المكرر
                </button>
                <button
                  type="button"
                  onClick={() => setSupervisorTab("payment_validi")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    supervisorTab === "payment_validi"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  2. الدفع والتفعيل (Validi) والتسوية
                </button>
                <button
                  type="button"
                  onClick={() => setSupervisorTab("invoices_stats")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    supervisorTab === "invoices_stats"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-[#0e1525] text-slate-300 border border-slate-800"
                  }`}
                >
                  3. الفواتير الرسمية والمراسلات (24h)
                </button>
              </div>
            )}

            {currentUser.role === "outreach" && outreachTab === "pool" && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddLeadZeroReentry}
                  className="rounded-2xl bg-[#0e1525] border border-slate-800 p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
                >
                  <input
                    type="text"
                    required
                    placeholder="رقم الهاتف (06... / +212... / دولي)"
                    value={newPhoneInput}
                    onChange={(e) => setNewPhoneInput(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="اسم العميل أو النشاط"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="المدينة"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2"
                  >
                    إضافة رقم (فحص عدم التكرار)
                  </button>
                </form>

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                  <h2 className="font-bold text-sky-400 text-sm">
                    الأرقام المتاحة في المخزون (قفل بنقرة واحدة)
                  </h2>
                  {leads
                    .filter((l) => l.stage === "available_pool" && l.owner_id === null)
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {lead.client_code} • {lead.client_name}
                          </p>
                          <p className="text-slate-400">
                            الرقم الموحّد: {lead.normalized_phone} • المدينة: {lead.city}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleClaimLead(lead.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold"
                        >
                          قفل بنقرة واحدة
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {currentUser.role === "outreach" && outreachTab === "negotiation_uninterested" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                  <h2 className="font-bold text-emerald-400 text-sm">
                    ملفاتي قيد المتابعة والتفاوض
                  </h2>
                  {leads
                    .filter((l) => l.owner_id === currentUser.id && l.stage === "outreach_working")
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {lead.client_code} • {lead.client_name}
                          </p>
                          <p className="text-slate-400">
                            الرقم الموحّد: {lead.normalized_phone} • المدينة: {lead.city}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleMoveToCommercial(lead.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                          >
                            تحويل للكوميرسيال
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReleaseFailure(lead.id, true)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          >
                            غير مهتم (فشل)
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                  <h2 className="font-bold text-amber-400 text-sm">
                    خانة (غير مهتم) — متاحة للسحب وإعادة الإقناع ومنح شارة التميز عند الفاليداسيون
                  </h2>
                  {leads
                    .filter((l) => l.stage === "not_interested")
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {lead.client_code} • {lead.client_name}
                          </p>
                          <p className="text-slate-400">
                            الرقم الموحّد: {lead.normalized_phone} • المدينة: {lead.city}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReclaimNotInterested(lead.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold"
                        >
                          سحب لإعادة الإقناع
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {currentUser.role === "outreach" && outreachTab === "my_files_stats" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                <h2 className="font-bold text-emerald-400 text-sm">
                  ملفاتي الفاليدية (الأرقام محمية بعد الفاليداسيون)
                </h2>
                {leads
                  .filter((l) => l.stage === "validated_active" && l.outreach_id === currentUser.id)
                  .map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {lead.client_code} • {lead.client_name}
                        </p>
                        <p className="text-emerald-400 mt-0.5 inline-flex items-center gap-1">
                          <EyeOff className="w-3.5 h-3.5" /> الرقم محمي بعد الفاليداسيون • المدينة:{" "}
                          {lead.city}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-bold">
                        مفعّل / فاليدي
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {currentUser.role === "commercial" && commercialTab === "incoming_renewals" && (
              <div className="space-y-4">
                {renewalAlerts.length > 0 && (
                  <div className="rounded-2xl bg-amber-500/15 border border-amber-500/40 p-4 space-y-2 text-xs">
                    <p className="font-bold text-amber-300 flex items-center gap-1.5">
                      <BellRing className="w-4 h-4" />
                      <span>تنبيهات التجديد قبل انتهاء الاشتراك بـ 5 أيام أو أقل:</span>
                    </p>
                    {renewalAlerts.map((r) => (
                      <p key={r.id} className="text-amber-100">
                        • {r.client_code} — {r.client_name}: متبقٍ ({r.days_until_renewal}) أيام على نهاية
                        الاشتراك.
                      </p>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4" />
                      <span>اختيار الخدمة / الباقة من كتالوج الـ 18 خدمة:</span>
                    </span>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => setSelectedServiceId(e.target.value)}
                      className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                    >
                      {SERVICES_CATALOG.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.name_ar} — {svc.price_mad} MAD ({svc.billing_type})
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-slate-300">الوصف: {activeService.description}</p>
                  <p className="text-slate-400">الشروط: {activeService.terms}</p>
                </div>

                <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                  <h2 className="font-bold text-emerald-400 text-sm">
                    العملاء المحوّلون من التواصل والمستعدون للتعاقد
                  </h2>
                  {leads
                    .filter(
                      (l) => l.stage === "ready_for_commercial" || l.owner_id === currentUser.id
                    )
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white">
                            {lead.client_code} • {lead.client_name}
                          </p>
                          <p className="text-slate-400">
                            الرقم الموحّد: {lead.normalized_phone} • المدينة: {lead.city}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleMoveToSupervisor(lead.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold"
                          >
                            إرسال للسوبرفيزور
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReleaseFailure(lead.id, false)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          >
                            تفريغ (فشل)
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {currentUser.role === "commercial" && commercialTab === "processing_release" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                <h2 className="font-bold text-amber-400 text-sm">
                  إضافة عميل مباشر والتفريغ عند تعذر الإتمام
                </h2>
                <form onSubmit={handleAddLeadZeroReentry} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="رقم الهاتف"
                    value={newPhoneInput}
                    onChange={(e) => setNewPhoneInput(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="اسم العميل"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="المدينة"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs py-2"
                  >
                    إضافة عميل لحسابي
                  </button>
                </form>
              </div>
            )}

            {currentUser.role === "commercial" && commercialTab === "commissions_stats" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                <h2 className="font-bold text-emerald-400 text-sm">
                  سجل عمولاتي المعتمدة ({cycleLabel})
                </h2>
                {commissionLedger
                  .filter((c) => c.staff_id === currentUser.id)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {c.client_code} — {c.service_label}
                        </p>
                        <p className="text-slate-400">
                          النوع: {c.commission_kind} • الدورة: {c.cycle_label}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-400">{c.amount_mad} MAD</span>
                    </div>
                  ))}
              </div>
            )}

            {currentUser.role === "supervisor" && supervisorTab === "bulk_data" && (
              <form
                onSubmit={handleBulkImportSupervisor}
                className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3"
              >
                <h3 className="font-bold text-amber-400 text-xs flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  <span>
                    رفع الداتا الكبيرة مع الفرز التلقائي وعزل الأرقام المكررة (هاتف,الاسم,المجال,المدينة)
                  </span>
                </h3>
                <textarea
                  rows={4}
                  value={bulkTextInput}
                  onChange={(e) => setBulkTextInput(e.target.value)}
                  placeholder="0661122334,مطعم الأطلس,مطاعم,Casablanca"
                  className="w-full rounded-xl bg-[#070b14] border border-slate-700 p-3 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
                >
                  فرز وعزل المكرر ونشر الأرقام الجديدة
                </button>
              </form>
            )}

            {currentUser.role === "supervisor" && supervisorTab === "payment_validi" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                <h2 className="font-bold text-amber-400 text-sm">
                  تأكيد الدفع (Validi) أو معالجة الملفات المرتجعة للتسوية
                </h2>
                {leads
                  .filter((l) => l.stage === "supervisor_review" || l.stage === "needs_correction")
                  .map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {lead.client_code} • {lead.client_name} ({lead.amount_mad || 800} MAD)
                        </p>
                        <p className="text-slate-400">
                          الرقم الموحّد: {lead.normalized_phone} • الحالة: {lead.stage}
                        </p>
                        {lead.admin_note && (
                          <p className="text-rose-300 mt-1">ملاحظة المدير: {lead.admin_note}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSupervisorValidi(lead.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                        >
                          Validi (إرسال للمدير)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReleaseFailure(lead.id, false)}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        >
                          تفريغ (فشل)
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {currentUser.role === "supervisor" && supervisorTab === "invoices_stats" && (
              <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-3">
                <h2 className="font-bold text-emerald-400 text-sm">
                  الفواتير الرسمية المعتمدة (معاينة وطباعة / PDF)
                </h2>
                {invoices.map((inv) => (
                  <div
                    key={inv.invoice_number}
                    className="p-4 rounded-xl bg-[#070b14] border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {inv.invoice_number} — {inv.client_name} ({inv.amount_mad} MAD)
                      </p>
                      <p className="text-slate-400">
                        الخدمة: {inv.service_label} • رمز التحقق: {inv.verification_hash}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold"
                    >
                      عرض وطباعة الفاتورة
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl bg-[#0e1525] border border-slate-800 p-5 space-y-4 no-print">
              <h3 className="font-bold text-sky-300 text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                <span>المراسلات الداخلية عبر الـ ID (كتابة فقط — تُحذف تلقائياً بعد 24 ساعة)</span>
              </h3>
              <form onSubmit={handleSendMessage24h} className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <input
                  type="text"
                  value={msgToCode}
                  onChange={(e) => setMsgToCode(e.target.value)}
                  placeholder="معرف المستلم (مثال: ID457222)"
                  className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={msgRelatedClient}
                  onChange={(e) => setMsgRelatedClient(e.target.value)}
                  placeholder="Client ID (اختياري)"
                  className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="اكتب رسالتك النصية هنا..."
                  className="rounded-xl bg-[#070b14] border border-slate-700 px-3 py-2 text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-sky-500 text-slate-950 font-bold py-2 flex items-center justify-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>إرسال</span>
                </button>
              </form>
              <div className="space-y-2 text-xs">
                {messages24h.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[#070b14] border border-slate-800">
                    <p className="text-slate-300">
                      <span className="text-amber-300 font-bold">{m.from_code}</span> ←{" "}
                      <span className="text-sky-300 font-bold">{m.to_code}</span>
                      {m.related_client_code ? ` • عميل: ${m.related_client_code}` : ""}
                    </p>
                    <p className="text-white mt-1">{m.text}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{m.created_at_label}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
