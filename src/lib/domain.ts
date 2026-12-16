export type StaffRole = "outreach" | "commercial" | "supervisor" | "admin";
export type AccountStatus = "active" | "suspended" | "revoked";
export type BillingType = "monthly" | "one_time" | "free" | "custom";

export interface StaffProfile {
  id: string;
  staff_code: string;
  full_name: string;
  email: string;
  role: StaffRole;
  account_status: AccountStatus;
  city: string;
  phone?: string;
  avatar_url?: string | null;
}

export interface ServiceItem {
  id: string;
  name_ar: string;
  name_en: string;
  name_fr: string;
  category: string;
  billing_type: BillingType;
  price_mad: number;
  description: string;
  terms: string;
}

export interface TimeBreakdown {
  thisMonth: number;
  lastMonth: number;
  last6Months: number;
  lastYear: number;
  allTime: number;
}

export interface CommissionLedgerEntry {
  id: string;
  staff_id: string;
  staff_name: string;
  staff_code: string;
  role: Exclude<StaffRole, "admin">;
  client_code: string;
  service_label: string;
  commission_kind: "new_client" | "renewal" | "one_time";
  amount_mad: number;
  cycle_label: string;
  created_at: string;
}

export interface InvoiceRecord {
  invoice_number: string;
  verification_hash: string;
  client_code: string;
  client_name: string;
  city: string;
  service_label: string;
  billing_type: BillingType;
  amount_mad: number;
  issued_at: string;
}

export const PENDING_CAPS: Record<Exclude<StaffRole, "admin">, number> = {
  outreach: 100,
  commercial: 50,
  supervisor: 30,
};

export const COMMISSION_RATES = {
  outreach: { new_client: 150, renewal: 100, one_time: 150 },
  commercial: { new_client: 200, renewal: 150, one_time: 200 },
  supervisor: { new_client: 250, renewal: 200, one_time: 250 },
} as const;

export const AGENCY_PROFILE = {
  name: "BRANDIRASCK",
  ice: "0040670180000043",
  phone: "0650320470",
  email: "brandirasck@gmail.com",
  address: "Casablanca, Maroc",
  addressEn: "Casablanca, Morocco",
  footerAr: "شكراً لثقتكم بوكالة براندي راسك (BRANDIRASCK)",
  footerFr: "Merci pour votre confiance",
  footerEn: "Thank you for your trust",
  logoPath: "/assets/logo.png",
  stampPath: "/assets/stamp.png",
  signaturePath: "/assets/signature.png",
};

export function normalizePhone(raw: string): string {
  const cleaned = (raw || "").replace(/[^\d+]/g, "");
  if (!cleaned) return "";

  let digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (/^0[5-8]\d{8}$/.test(digits)) {
    digits = "212" + digits.slice(1);
  }

  return "+" + digits;
}

export function getCycleLabel(dateInput: Date = new Date()): string {
  const year = dateInput.getFullYear();
  const month = dateInput.getMonth();
  const day = dateInput.getDate();

  let startYear = year;
  let startMonth = month;
  if (day < 5) {
    startMonth = month - 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear = year - 1;
    }
  }

  const startDate = new Date(startYear, startMonth, 5);
  const endMonth = startMonth + 1 > 11 ? 0 : startMonth + 1;
  const endYear = startMonth + 1 > 11 ? startYear + 1 : startYear;
  const endDate = new Date(endYear, endMonth, 5);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  return `${fmt(startDate)} -> ${fmt(endDate)}`;
}

export function isLeaderboardWindow(dateInput: Date = new Date()): {
  monthlyTop3: boolean;
  halfYearTop3: boolean;
  annualTop3: boolean;
  anyActive: boolean;
} {
  const day = dateInput.getDate();
  const month = dateInput.getMonth() + 1;
  const monthlyTop3 = day === 5;
  const halfYearTop3 = day === 6;
  const annualTop3 = month === 12 && day === 31;
  return {
    monthlyTop3,
    halfYearTop3,
    annualTop3,
    anyActive: monthlyTop3 || halfYearTop3 || annualTop3,
  };
}

export function computeTop3ByRole(
  role: Exclude<StaffRole, "admin">,
  staffList: StaffProfile[],
  ledger: CommissionLedgerEntry[]
): Array<{ staff: StaffProfile; totalMad: number; dealsCount: number }> {
  const roleStaff = staffList.filter((s) => s.role === role && s.account_status === "active");
  return roleStaff
    .map((st) => {
      const entries = ledger.filter((e) => e.staff_id === st.id && e.role === role);
      const totalMad = entries.reduce((sum, item) => sum + item.amount_mad, 0);
      return {
        staff: st,
        totalMad,
        dealsCount: entries.length,
      };
    })
    .sort((a, b) => b.totalMad - a.totalMad || b.dealsCount - a.dealsCount)
    .slice(0, 3);
}

export const SERVICES_CATALOG: ServiceItem[] = [
  {
    id: "sm-basic",
    name_ar: "خطة الحضور الرقمي الأساسي",
    name_en: "Basic Digital Presence Plan",
    name_fr: "Forfait de présence numérique de base",
    category: "Social Media",
    billing_type: "monthly",
    price_mad: 800,
    description: "10K Views · +600 Likes · +30 Comments · +100 Saves · +50 Reposts · 2 Story Shares · 200 Message Shares+",
    terms: "TikTok, Facebook, Instagram, YouTube, Snapchat, X / Twitter, Threads, Pinterest, LinkedIn, Telegram, Other.",
  },
  {
    id: "sm-growth",
    name_ar: "خطة النمو والترويج",
    name_en: "Growth & Promotion Plan",
    name_fr: "Forfait croissance et promotion",
    category: "Social Media",
    billing_type: "monthly",
    price_mad: 1400,
    description: "35K Views · +1K Likes · +50 Comments · +400 Saves · +310 Reposts · 4 Story Shares · 200 Message Shares+",
    terms: "TikTok, Facebook, Instagram, YouTube, Snapchat, X / Twitter, Threads, Pinterest, LinkedIn, Telegram, Other.",
  },
  {
    id: "sm-reach",
    name_ar: "خطة الانتشار",
    name_en: "Reach Expansion Plan",
    name_fr: "Forfait de développement de la portée",
    category: "Social Media",
    billing_type: "monthly",
    price_mad: 2100,
    description: "90K Views · +12K Likes · +250 Comments · +1,400 Saves · +910 Reposts · 12 Story Shares · 2,200 Message Shares+",
    terms: "TikTok, Facebook, Instagram, YouTube, Snapchat, X / Twitter, Threads, Pinterest, LinkedIn, Telegram, Other.",
  },
  {
    id: "sm-full",
    name_ar: "خطة الإشهار المتكامل",
    name_en: "Full Advertising Plan",
    name_fr: "Forfait publicité intégrale",
    category: "Social Media",
    billing_type: "monthly",
    price_mad: 3600,
    description: "210K Views · +23K Likes · +850 Comments · +4,400 Saves · +2,010 Reposts · 30 Story Shares · 10K Message Shares+",
    terms: "TikTok, Facebook, Instagram, YouTube, Snapchat, X / Twitter, Threads, Pinterest, LinkedIn, Telegram, Other.",
  },
  {
    id: "fol-stable",
    name_ar: "Followers عالميين stable 90%",
    name_en: "Global Followers — 90% Stable",
    name_fr: "Abonnés internationaux — stabilité 90 %",
    category: "Followers",
    billing_type: "one_time",
    price_mad: 260,
    description: "الثبات + ضمان 365 يوم؛ السعر لكل 10K متابع.",
    terms: "الكمية المتاحة من 10,000 إلى 10,000,000؛ السعر لكل 10K.",
  },
  {
    id: "fol-non-stable",
    name_ar: "Followers عالميين غير stable",
    name_en: "Global Followers — Non-Stable",
    name_fr: "Abonnés internationaux — non stables",
    category: "Followers",
    billing_type: "one_time",
    price_mad: 150,
    description: "Recharge عند النقص لمدة 60 يوم؛ السعر لكل 10K.",
    terms: "الكمية المتاحة من 10,000 إلى 10,000,000؛ السعر لكل 10K.",
  },
  {
    id: "fol-no-guarantee",
    name_ar: "Followers عالميين بدون ضمان",
    name_en: "Global Followers — No Guarantee",
    name_fr: "Abonnés internationaux — sans garantie",
    category: "Followers",
    billing_type: "one_time",
    price_mad: 60,
    description: "قد ينقص العدد؛ بلا ضمان؛ السعر لكل 10K.",
    terms: "الكمية المتاحة من 10,000 إلى 10,000,000؛ السعر لكل 10K.",
  },
  {
    id: "mon-photo",
    name_ar: "Montage Photo",
    name_en: "Photo Montage",
    name_fr: "Montage photo",
    category: "Montage",
    billing_type: "monthly",
    price_mad: 320,
    description: "تجهيز الصور بطريقة احترافية ومناسبة للنشر؛ شهر كامل.",
    terms: "اشتراك شهري لمدة شهر كامل.",
  },
  {
    id: "mon-video",
    name_ar: "Montage Video / Reel",
    name_en: "Video / Reel Editing",
    name_fr: "Montage vidéo / Reels",
    category: "Montage",
    billing_type: "monthly",
    price_mad: 450,
    description: "تجهيز الفيديوهات وReels بطريقة احترافية ومناسبة للنشر؛ شهر كامل.",
    terms: "اشتراك شهري لمدة شهر كامل.",
  },
  {
    id: "mon-both",
    name_ar: "Montage Photo + Video",
    name_en: "Photo + Video Montage",
    name_fr: "Montage photo + vidéo",
    category: "Montage",
    billing_type: "monthly",
    price_mad: 590,
    description: "تجهيز الصور والفيديوهات / Reels باحترافية؛ شهر كامل.",
    terms: "اشتراك شهري لمدة شهر كامل.",
  },
  {
    id: "adm-activation",
    name_ar: "تفعيل Admin",
    name_en: "Admin Activation",
    name_fr: "Activation du compte Admin",
    category: "Admin",
    billing_type: "one_time",
    price_mad: 300,
    description: "إدارة وتنظيم الحساب والسهر على جمالية وترتيب الواجهة أمام الزوار.",
    terms: "خدمة لمرة واحدة.",
  },
  {
    id: "ads-management",
    name_ar: "إدارة الحملات الإعلانية",
    name_en: "Advertising Campaign Management",
    name_fr: "Gestion des campagnes publicitaires",
    category: "Ads",
    billing_type: "monthly",
    price_mad: 550,
    description: "إعداد الحملة والاستهداف والتسيير والمتابعة والتحسين؛ شهر كامل.",
    terms: "ميزانية الإعلانات نفسها على الزبون وتحدد حسب الميزانية والنتائج المطلوبة.",
  },
  {
    id: "dig-free-presence",
    name_ar: "إضافة الحضور الرقمي المجاني",
    name_en: "Free Digital Presence Setup",
    name_fr: "Mise en place gratuite de la présence numérique",
    category: "Digital Presence",
    billing_type: "free",
    price_mad: 0,
    description: "صفحة ويب مصغرة + إعداد Google Maps والأساسيات + أساسيات تسهّل العثور على النشاط.",
    terms: "مجانية للزبناء الجدد.",
  },
  {
    id: "sec-diagnosis",
    name_ar: "تشخيص المشاكل الأمنية وحماية الحسابات",
    name_en: "Security Diagnosis & Account Protection",
    name_fr: "Diagnostic de sécurité et protection des comptes",
    category: "Security",
    billing_type: "custom",
    price_mad: 0,
    description: "السعر يحدد بعد التشخيص حسب طبيعة وتعقيد المشكلة والمنصة والوقت والجهد.",
    terms: "لا نطلب كلمة السر أو رمز التحقق أو أي معلومات سرية؛ يرسل العميل التفاصيل ولقطة شاشة اختيارياً عبر واتساب.",
  },
  {
    id: "web-basic",
    name_ar: "موقع أساسي",
    name_en: "Basic Website",
    name_fr: "Site web basique",
    category: "Website",
    billing_type: "one_time",
    price_mad: 1500,
    description: "إنشاء موقع إلكتروني أساسي.",
    terms: "خدمة لمرة واحدة.",
  },
  {
    id: "web-optimized",
    name_ar: "موقع محسّن",
    name_en: "Optimized Website",
    name_fr: "Site web optimisé",
    category: "Website",
    billing_type: "one_time",
    price_mad: 2800,
    description: "إنشاء موقع إلكتروني محسّن.",
    terms: "خدمة لمرة واحدة.",
  },
  {
    id: "web-pro",
    name_ar: "موقع احترافي",
    name_en: "Professional Website",
    name_fr: "Site web professionnel",
    category: "Website",
    billing_type: "one_time",
    price_mad: 5000,
    description: "إنشاء موقع إلكتروني احترافي؛ السعر يبدأ من 5,000 DH.",
    terms: "السعر يبدأ من 5,000 DH.",
  },
  {
    id: "web-top",
    name_ar: "Top Service",
    name_en: "Top Service Website",
    name_fr: "Site web — offre Top Service",
    category: "Website",
    billing_type: "one_time",
    price_mad: 5400,
    description: "خدمة إنشاء موقع Top Service.",
    terms: "خدمة لمرة واحدة.",
  },
];
