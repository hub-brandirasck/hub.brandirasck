"use client";
import { FormEvent, useState } from "react";

export default function FirstAdminSetup() {
  const [name,setName]=useState(""); const [email,setEmail]=useState("");
  const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent) { e.preventDefault(); setError(""); setBusy(true);
    try { const res=await fetch("/api/auth/setup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:name,email,password,confirm_password:confirm})});
      const data=await res.json(); if(!res.ok||!data.ok) throw new Error(data.message||"تعذر إنشاء حساب المدير."); window.location.reload();
    } catch(err) { setError(err instanceof Error?err.message:"وقع خطأ غير متوقع."); setBusy(false); }
  }
  return <main dir="rtl" className="min-h-screen flex items-center justify-center p-4 bg-[#070b14] text-white"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-[#0e1525] border border-slate-800 p-7 space-y-5 shadow-2xl">
    <div className="space-y-2"><p className="text-emerald-400 text-xs font-bold tracking-widest">BRANDIRASCK · INITIALIZATION</p><h1 className="text-2xl font-black">إنشاء حساب المدير الأول</h1><p className="text-sm text-slate-400">هاد الإعداد كيتدار مرة واحدة فقط. من بعد التسجيل، كيتقفل إنشاء أول مدير من جهة الخادم.</p></div>
    <label className="block text-sm">الاسم الكامل<input required minLength={2} value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl bg-[#070b14] border border-slate-700 p-3" /></label>
    <label className="block text-sm">Email / Username<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl bg-[#070b14] border border-slate-700 p-3" /></label>
    <label className="block text-sm">Password<input required minLength={12} type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl bg-[#070b14] border border-slate-700 p-3" /></label>
    <label className="block text-sm">تأكيد Password<input required minLength={12} type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-2 w-full rounded-xl bg-[#070b14] border border-slate-700 p-3" /></label>
    {error&&<p role="alert" className="text-sm text-red-400">{error}</p>}
    <button disabled={busy} className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black p-3">{busy?"جاري إنشاء الحساب...":"إنشاء حساب المدير وتأمين البوابة"}</button>
  </form></main>;
}
