import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BRANDIRASCK — Prospect & Deal Hub",
  description: "منصة BRANDIRASCK لإدارة العملاء المحتملين والصفقات والعمولات والفواتير الرسمية",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
