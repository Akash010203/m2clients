"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarCheck2,
  CheckCircle2,
  Coffee,
  Dumbbell,
  MessageCircle,
  PawPrint,
  QrCode,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  TrendingUp,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

export type PitchNiche = "dental" | "vet" | "physio" | "gym" | "salon" | "cafe";

interface NicheCopy {
  label: string;
  shortLabel: string;
  icon: typeof Stethoscope;
  accentText: string;
  accentGradient: string;
  accentSoft: string;
  headline: string;
  subheadline: string;
  painPoints: string[];
  solutionBullets: string[];
  recallExample: { tag: string; gap: string; msg: string }[];
  modules: string[];
  defaultAvgTicket: number;
  unitWord: string;
}

const NICHES: Record<PitchNiche, NicheCopy> = {
  dental: {
    label: "Dental Clinic",
    shortLabel: "Dental",
    icon: Stethoscope,
    accentText: "text-sky-700",
    accentGradient: "from-sky-500 to-blue-600",
    accentSoft: "bg-sky-500/10 text-sky-800 border-sky-200/70",
    headline: "Bring back every pending crown, scaling & braces patient automatically.",
    subheadline:
      "10-second reception entry + zero-OTP digital consent PDFs + smart 5-star Google review router. Optional full Dental OS included.",
    painPoints: [
      "40%+ of RCT patients skip the crown sitting because nobody reminds them on time.",
      "Paper consent registers are messy, hard to find, and patients fear banking OTP links.",
      "One unhappy 1★ Google review cancels out 10 happy patients.",
    ],
    solutionBullets: [
      "Automated WhatsApp recalls at 7d, 2d, Day 0 & +3d overdue — stops the moment they visit or send STOP.",
      "Zero-OTP bilingual Hindi/English consent (finger signature OR 1-tap WhatsApp Quick Reply) saved as a timestamped PDF.",
      "2 hours post-visit review link: 4–5★ goes to Google Reviews; 1–3★ alerts the doctor privately on WhatsApp.",
    ],
    recallExample: [
      { tag: "RCT Crown", gap: "+14 days", msg: "Namaste Aarav ji, SmileCare Dental mein aapki Crown sitting 2 din baad due hai." },
      { tag: "6M Scaling", gap: "+180 days", msg: "Time for your 6-month dental cleaning & checkup at SmileCare Dental." },
      { tag: "Braces Check", gap: "+30 days", msg: "Monthly braces tightening reminder — reply CONFIRM or RESCHEDULE." },
    ],
    modules: [
      "Messaging & Reviews Only",
      "Full Dental OS (FDI Tooth Chart, Billing & Claims)",
      "Both Modules Together",
    ],
    defaultAvgTicket: 3500,
    unitWord: "patient",
  },
  vet: {
    label: "Veterinary Clinic",
    shortLabel: "Vet",
    icon: PawPrint,
    accentText: "text-emerald-700",
    accentGradient: "from-emerald-500 to-teal-600",
    accentSoft: "bg-emerald-500/10 text-emerald-800 border-emerald-200/70",
    headline: "Never miss a puppy booster, annual rabies shot, or deworming recall.",
    subheadline:
      "Pet-name personalized WhatsApp reminders, zero-OTP procedure consent PDFs, and instant doctor alerts for post-visit issues.",
    painPoints: [
      "Pet parents forget exact booster and annual rabies dates unless reminded.",
      "Receptionists waste hours calling manually from paper registers.",
      "Post-surgery discomfort messages need instant doctor escalation, never bot advice.",
    ],
    solutionBullets: [
      "Recalls include the pet's name (e.g., Bruno / Rocky) for much higher show-up rates.",
      "Hard medical safety guardrail: keywords like pain, bleeding, vomiting immediately alert the vet on WhatsApp.",
      "Optional Vet OS with pet profiles, exam notes, vaccine fee codes & split billing.",
    ],
    recallExample: [
      { tag: "Puppy Booster", gap: "+21 days", msg: "Namaste Priya ji, Bruno ka Puppy Booster vaccine 2 din baad due hai." },
      { tag: "Annual Rabies", gap: "+365 days", msg: "Annual Rabies vaccination due for Bruno at Paws & Care Vet Clinic." },
      { tag: "Deworming", gap: "+90 days", msg: "Time for Bruno's 90-day deworming checkup." },
    ],
    modules: [
      "Messaging & Reviews Only",
      "Full Vet OS (Pet Profiles, Exam Notes & Billing)",
      "Both Modules Together",
    ],
    defaultAvgTicket: 1200,
    unitWord: "pet visit",
  },
  physio: {
    label: "Physiotherapy",
    shortLabel: "Physio",
    icon: Activity,
    accentText: "text-teal-700",
    accentGradient: "from-teal-500 to-cyan-600",
    accentSoft: "bg-teal-500/10 text-teal-800 border-teal-200/70",
    headline: "Keep rehab patients completing their full 2-day, weekly & monthly sessions.",
    subheadline:
      "Automated post-visit follow-ups, bilingual zero-OTP consent PDFs, and smart Google review routing for busy physiotherapy clinics.",
    painPoints: [
      "Patients drop off after session 2 or 3 once pain reduces slightly.",
      "Receptionists spend too long chasing missed physio appointments on phone calls.",
      "Happy recovery stories rarely turn into public 5★ Google reviews.",
    ],
    solutionBullets: [
      "Auto-reminders for +2d session, +7d weekly & +30d monthly rehab follow-ups.",
      "Zero-OTP finger signature or 1-tap WhatsApp consent saved securely as a PDF.",
      "2-hr post-visit router sends 4–5★ to Google and alerts the therapist privately on 1–3★.",
    ],
    recallExample: [
      { tag: "Physio Session", gap: "+2 days", msg: "Namaste Rahul ji, FlexFit Physio mein aapka agla session 2 din baad due hai." },
      { tag: "Weekly Review", gap: "+7 days", msg: "Weekly progress checkup reminder — reply CONFIRM or RESCHEDULE." },
      { tag: "Monthly Rehab", gap: "+30 days", msg: "Time for your monthly mobility checkup at FlexFit Physio." },
    ],
    modules: [
      "Automated Recall & Review Router",
      "Zero-OTP Digital Consent PDFs",
      "Sunday Weekly WhatsApp Summary",
    ],
    defaultAvgTicket: 800,
    unitWord: "session",
  },
  salon: {
    label: "Salon & Studio",
    shortLabel: "Salon",
    icon: Scissors,
    accentText: "text-pink-700",
    accentGradient: "from-pink-500 to-rose-600",
    accentSoft: "bg-pink-500/10 text-pink-800 border-pink-200/70",
    headline: "Bring back hair, skin & bridal clients before they try another salon.",
    subheadline:
      "Automated 14d / 30d / 45d rebooking reminders, 2-hr Google review routing, and private owner alerts for unhappy visits.",
    painPoints: [
      "Customers forget when their keratin, facial, or grooming touch-up is due.",
      "One unhappy haircut or skin reaction review hurts local Google rankings.",
      "WhatsApp broadcasts feel spammy — timed personal reminders convert better.",
    ],
    solutionBullets: [
      "Service presets: Hair/Grooming (+30d), Skin/Keratin (+45d), Bridal Sitting (+14d).",
      "Zero-OTP treatment consent PDFs for chemical/skin procedures.",
      "4–5★ clients go straight to Google Reviews; 1–3★ alerts the owner privately.",
    ],
    recallExample: [
      { tag: "Hair / Grooming", gap: "+30 days", msg: "Hi Neha! It's almost 30 days since your last visit. Reply YES to reserve your slot." },
      { tag: "Skin / Keratin", gap: "+45 days", msg: "Time for your keratin / skin follow-up touch-up at Studio Glow." },
      { tag: "Bridal Sitting", gap: "+14 days", msg: "Your next bridal package sitting is coming up in 2 days." },
    ],
    modules: [
      "Automated Rebooking & Review Router",
      "Zero-OTP Service Consent PDFs",
      "Sunday Weekly WhatsApp Summary",
    ],
    defaultAvgTicket: 1500,
    unitWord: "booking",
  },
  gym: {
    label: "Gym / Fitness",
    shortLabel: "Gym",
    icon: Dumbbell,
    accentText: "text-blue-700",
    accentGradient: "from-blue-500 to-indigo-600",
    accentSoft: "bg-blue-500/10 text-blue-800 border-blue-200/70",
    headline: "Renew expiring memberships automatically & run your whole floor from one phone.",
    subheadline:
      "Renewal WhatsApp nudges, absent 7+ day win-back alerts, and a complete Gym OS (members, plans, enquiries, GST invoices & staff).",
    painPoints: [
      "Members quietly lapse because nobody pings them before their plan expires.",
      "Instagram & walk-in leads get forgotten in notebooks instead of converting.",
      "Tracking partial UPI/cash dues, PT fees, and trainer attendance takes too long.",
    ],
    solutionBullets: [
      "Automated renewal reminders for Monthly (+30d), Quarterly (+90d), Half-Yearly (+180d) & PT plans.",
      "2-hour post-trial Google review router captures happy 5★ ratings while catching complaints privately.",
      "Full 14-table Gym OS: manual typed invoices, enquiries CRM, expenses ledger & staff leaves.",
    ],
    recallExample: [
      { tag: "Monthly Plan", gap: "+30 days", msg: "Hey Rohan! Your IronPeak Fitness membership expires in 2 days. Reply YES to renew." },
      { tag: "PT Renewal", gap: "+30 days", msg: "Your Personal Training package renewal is due this week." },
      { tag: "Quarterly", gap: "+90 days", msg: "Quarterly plan due — lock in your renewal rate at reception." },
    ],
    modules: [
      "Renewals & Reviews Only",
      "Full Gym Management OS (Members, CRM & GST Billing)",
      "Both Modules Together",
    ],
    defaultAvgTicket: 2000,
    unitWord: "renewal",
  },
  cafe: {
    label: "Cafe & Restaurant",
    shortLabel: "Cafe",
    icon: Coffee,
    accentText: "text-amber-700",
    accentGradient: "from-amber-500 to-orange-600",
    accentSoft: "bg-amber-500/10 text-amber-800 border-amber-200/70",
    headline: "Turn every table into 5-star Google reviews — catch complaints before they go public.",
    subheadline:
      "Printable Table Standee QR with zero staff entry, optional Cafe POS/Kitchen Display, and full Cashier drawer + thermal GST receipts.",
    painPoints: [
      "Happy guests leave without reviewing, while angry guests post 1★ immediately.",
      "No staff member has time to type guest phone numbers during rush hour.",
      "Pranksters or fake reviews waste owner time without spam protection.",
    ],
    solutionBullets: [
      "Zero-entry table QR (/r/slug): 4–5★ goes to Google Reviews; 1–3★ alerts the manager privately on WhatsApp.",
      "Built-in 6-hour anti-spam guard on both phone and server before any WhatsApp alert fires.",
      "3 independent modules: QR Reviews, POS/KDS/Menu/Loyalty, and Cashier (shifts, Z-Report, split pay & receipts).",
    ],
    recallExample: [
      { tag: "4–5★ Scan", gap: "Instant", msg: "Thank you! Redirects guest straight to your Google Reviews page." },
      { tag: "1–3★ Scan", gap: "Instant", msg: "Private Manager Alert on WhatsApp: Table 4 rated 2★ — 'Cold coffee took 25 min'." },
      { tag: "Sunday Digest", gap: "9:00 AM", msg: "Weekly WhatsApp summary: total scans, 4–5★ Google routes & issues caught." },
    ],
    modules: [
      "Module 1: Static QR Reviews & Standee",
      "Module 2: Cafe POS, Kitchen KDS, Tables & Loyalty",
      "Module 3: Cashier Shifts, Split Pay & GST Receipts",
    ],
    defaultAvgTicket: 650,
    unitWord: "table order",
  },
};

export function PitchDemoDeck({
  initialNiche = "dental",
}: {
  initialNiche?: PitchNiche;
}) {
  const [niche, setNiche] = useState<PitchNiche>(initialNiche);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [rating, setRating] = useState<number>(0);
  const [simSent, setSimSent] = useState(false);
  const [recoveredCount, setRecoveredCount] = useState(4);
  const [avgTicket, setAvgTicket] = useState(NICHES[initialNiche].defaultAvgTicket);

  const info = NICHES[niche];
  const monthlyValue = recoveredCount * avgTicket;
  const roiMultiple = Math.max(1, Math.round((monthlyValue / 2000) * 10) / 10);

  const handleSelectNiche = (next: PitchNiche) => {
    setNiche(next);
    setRating(0);
    setSimSent(false);
    setAvgTicket(NICHES[next].defaultAvgTicket);
  };

  return (
    <main className="mx-auto min-h-[100dvh] max-w-5xl space-y-5 px-3 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:space-y-6 sm:px-5 sm:py-8">
      {/* Top Pitch Header */}
      <LiquidGlass
        radius={999}
        bezel={26}
        depth={40}
        zoom={1.08}
        fringe={0.18}
        blur={0.85}
        className="glass-header px-4 py-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-b ${info.accentGradient} text-white shadow-md`}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                Recall &amp; Review OS
              </p>
              <p className="truncate text-[10px] font-medium text-slate-600 sm:text-[11px]">
                Live Pitch Demo • Zero Login
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/sign-in"
              className="glass-pill inline-flex min-h-[34px] items-center rounded-full px-3 text-[11px] font-bold text-slate-800 sm:text-xs"
            >
              Sign In
            </Link>
          </div>
        </div>
      </LiquidGlass>

      {/* Niche Switcher */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
        {(Object.keys(NICHES) as PitchNiche[]).map((key) => {
          const item = NICHES[key];
          const Icon = item.icon;
          const active = key === niche;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectNiche(key)}
              className={
                active
                  ? `inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b ${item.accentGradient} px-4 text-xs font-bold text-white shadow-lg transition sm:text-sm`
                  : "glass-pill inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800 transition sm:text-sm"
              }
            >
              <Icon className="h-4 w-4" />
              <span className="sm:hidden">{item.shortLabel}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Hero Pitch Card */}
      <LiquidGlass radius={34} bezel={28} depth={44} className="p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${info.accentSoft}`}
          >
            {info.label} Edition
          </span>
          <span className="rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-[11px] font-bold text-emerald-800">
            ₹3,500 Setup + ₹2,000 / mo
          </span>
          <span className="rounded-full border border-white/80 bg-white/60 px-3 py-1 text-[11px] font-semibold text-slate-700">
            1,500 WhatsApp msgs included
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl">
          {info.headline}
        </h1>
        <p className="mt-2.5 max-w-2xl text-sm text-slate-700 sm:text-base">
          {info.subheadline}
        </p>

        {/* Problem vs Solution Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-rose-200/70 bg-rose-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Without This
            </p>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-800 sm:text-sm">
              {info.painPoints.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              With Our System
            </p>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-800 sm:text-sm">
              {info.solutionBullets.map((s) => (
                <li key={s} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </LiquidGlass>

      {/* Interactive Live Phone Simulator + Recall Timeline */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 1. Interactive 5-Star Smart Review Router */}
        <LiquidGlass radius={32} bezel={24} depth={38} className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-wide ${info.accentText}`}>
                Try It Live (Tap a Star)
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                Smart 5-Star Review Router
              </h2>
            </div>

            <div className="flex rounded-full border border-white/90 bg-white/60 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === "en" ? "bg-slate-900 text-white" : "text-slate-700"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("hi")}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === "hi" ? "bg-slate-900 text-white" : "text-slate-700"
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-white/90 bg-white/75 p-5 text-center shadow-inner">
            <p className="text-sm font-bold text-slate-900">
              {lang === "hi"
                ? `${info.label} mein aapka anubhav kaisa raha?`
                : `How was your experience at ${info.label}?`}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {lang === "hi"
                ? "5 second mein rate karein • Koi OTP nahi"
                : "Rate in 5 seconds • Zero OTP • Zero login"}
            </p>

            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} stars`}
                  onClick={() => {
                    setRating(n);
                    setSimSent(false);
                  }}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:scale-110 active:scale-95"
                >
                  <Star
                    className={`h-7 w-7 ${
                      n <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }`}
                  />
                </button>
              ))}
            </div>

            {rating >= 4 && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-left">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  {lang === "hi"
                    ? `${rating}★ Mila! Google Reviews par bhej rahe hain`
                    : `${rating}★ Happy Customer → Google Reviews`}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  {lang === "hi"
                    ? "Public 5-star review seedha Google par khul jata hai."
                    : "Automatically directs straight to your static Google Review link."}
                </p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white">
                  Open Google Review Page
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </div>
            )}

            {rating > 0 && rating <= 3 && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-left">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <MessageCircle className="h-4 w-4" />
                  {lang === "hi"
                    ? `${rating}★ Private Box — Seedha Owner WhatsApp par Alert`
                    : `${rating}★ Private Apology → Instant Owner WhatsApp Alert`}
                </p>
                <p className="mt-1 text-xs text-amber-800">
                  {lang === "hi"
                    ? "Pehle owner ko call karne ka mauka milta hai, issue privately solve hota hai."
                    : "Owner receives an instant alert to call & resolve the issue privately."}
                </p>

                {!simSent ? (
                  <button
                    type="button"
                    onClick={() => setSimSent(true)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    Simulate WhatsApp Alert to Owner
                  </button>
                ) : (
                  <div className="mt-2.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-[11px] text-slate-800">
                    <span className="font-bold text-emerald-700">
                      WhatsApp Alert Sent:
                    </span>{" "}
                    &ldquo;{info.label}: {rating}★ feedback received. Call customer now to resolve privately.&rdquo;
                  </div>
                )}

                {niche === "cafe" && (
                  <p className="mt-2 text-[10px] text-slate-500 underline">
                    Or leave a public Google review (Google policy-safe link)
                  </p>
                )}
              </div>
            )}

            {rating > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRating(0);
                  setSimSent(false);
                }}
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Demo
              </button>
            )}
          </div>
        </LiquidGlass>

        {/* 2. Automated Timeline & Optional Modules */}
        <LiquidGlass radius={32} bezel={24} depth={38} className="p-5 sm:p-6">
          <p className={`text-[11px] font-bold uppercase tracking-wide ${info.accentText}`}>
            Runs on Autopilot
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900">
            {niche === "cafe"
              ? "3-in-1 Cafe Flow"
              : "Automated WhatsApp Timeline"}
          </h2>

          <div className="mt-4 space-y-2.5">
            {info.recallExample.map((item) => (
              <div
                key={item.tag}
                className="rounded-2xl border border-white/85 bg-white/65 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {item.tag}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${info.accentSoft}`}
                  >
                    {item.gap}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700">{item.msg}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-white/80 pt-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <QrCode className="h-3.5 w-3.5 text-slate-600" />
              Turn Modules ON/OFF Per Client
            </p>
            <div className="mt-2 space-y-1.5">
              {info.modules.map((mod) => (
                <div
                  key={mod}
                  className="flex items-center gap-2 text-xs font-medium text-slate-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{mod}</span>
                </div>
              ))}
            </div>
          </div>
        </LiquidGlass>
      </div>

      {/* Interactive ROI / Payback Calculator */}
      <LiquidGlass radius={34} bezel={28} depth={44} className="p-5 sm:p-7">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex-1 space-y-4">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                <TrendingUp className="h-3.5 w-3.5" />
                Live ROI Calculator for Pitching
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-slate-900">
                Pays for itself with just 1–2 recovered {info.unitWord}s
              </h2>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Extra {info.unitWord}s brought back / month</span>
                <span className="font-bold text-slate-900">
                  {recoveredCount}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={recoveredCount}
                onChange={(e) => setRecoveredCount(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Average bill / {info.unitWord} value</span>
                <span className="font-bold text-slate-900">
                  ₹{avgTicket.toLocaleString("en-IN")}
                </span>
              </div>
              <input
                type="range"
                min={300}
                max={10000}
                step={100}
                value={avgTicket}
                onChange={(e) => setAvgTicket(Number(e.target.value))}
                className="mt-1.5 w-full accent-sky-600"
              />
            </div>
          </div>

          <div className="w-full rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-sky-50/90 p-5 text-center md:w-72">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
              Extra Monthly Revenue
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-700">
              ₹{monthlyValue.toLocaleString("en-IN")}
            </p>
            <p className="mt-2 text-xs font-semibold text-slate-700">
              Monthly Fee: <span className="text-slate-900">₹2,000</span>
            </p>
            <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
              {roiMultiple}x Return on Spend
            </div>
          </div>
        </div>
      </LiquidGlass>

      {/* Why We Beat Heavy ERPs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <LiquidGlass radius={26} bezel={20} depth={30} className="p-4">
          <ShieldCheck className="h-5 w-5 text-teal-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">Zero OTP Fear</p>
          <p className="mt-1 text-xs text-slate-700">
            DPDP-aligned finger signature or 1-tap WhatsApp consent PDFs — never asks Indian patients for scary OTPs.
          </p>
        </LiquidGlass>
        <LiquidGlass radius={26} bezel={20} depth={30} className="p-4">
          <CalendarCheck2 className="h-5 w-5 text-sky-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">No Complex ERP</p>
          <p className="mt-1 text-xs text-slate-700">
            Strictly 3 mobile tabs for reception. Keep your paper register — we bring back lost revenue on autopilot.
          </p>
        </LiquidGlass>
        <LiquidGlass radius={26} bezel={20} depth={30} className="p-4">
          <Banknote className="h-5 w-5 text-amber-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">Simple Flat Fee</p>
          <p className="mt-1 text-xs text-slate-700">
            ₹3,500 one-time setup + ₹2,000/month with 1,500 automated WhatsApp Utility messages included.
          </p>
        </LiquidGlass>
      </div>
    </main>
  );
}
