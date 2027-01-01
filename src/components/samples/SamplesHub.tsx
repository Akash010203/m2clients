"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Coffee,
  Dumbbell,
  ExternalLink,
  Layers,
  MessageCircle,
  QrCode,
  ReceiptIndianRupee,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  UserPlus,
  Users,
  Wallet,
  Briefcase,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { PrintableQrGenerator } from "@/components/admin/PrintableQrGenerator";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import { formatInr } from "@/lib/gym/validation";
import {
  PREVIEW_CAFE_CLINIC_ID,
  PREVIEW_CAFE_SLUG,
  PREVIEW_CLINIC_ID,
  PREVIEW_CONSENT_TOKEN,
  PREVIEW_FEEDBACK_TOKEN,
  PREVIEW_GYM_CLINIC_ID,
  PREVIEW_PHYSIO_CLINIC_ID,
  PREVIEW_VET_CLINIC_ID,
} from "@/lib/preview";

type SampleTab = "overview" | "cafe" | "gym";

interface GymOverviewLite {
  gymName: string;
  kpis: {
    activeMembers: number;
    todayCheckIns: number;
    monthlyCollections: number;
    pendingDues: number;
    openLeads: number;
    expiringSoonCount: number;
    expiredCount: number;
    netCashflow: number;
  };
  expiringSoon: Array<{
    subscriptionId: string;
    memberName: string;
    planName: string;
    daysLeft: number;
  }>;
}

const SAMPLE_BUSINESSES = [
  {
    id: PREVIEW_CLINIC_ID,
    name: "SmileCare Dental Bhopal",
    niche: "Dental Clinic",
    badge: "Dental OS + 2-hr Review",
    desc: "DCMS Dental OS (FDI tooth chart, split insurance billing, appointments, fee codes) + 10-sec desk recalls & zero-OTP consent PDFs.",
    links: [
      { label: "Open Dental OS", href: "/clinic?niche=dental", primary: true },
      { label: "Reception Desk", href: "/desk" },
      { label: "Consent Sample", href: `/c/${PREVIEW_CONSENT_TOKEN}` },
      { label: "Admin Setup", href: `/admin/clinics/${PREVIEW_CLINIC_ID}` },
    ],
    accent: "bg-sky-500/15 text-sky-700",
    icon: Stethoscope,
  },
  {
    id: PREVIEW_GYM_CLINIC_ID,
    name: "IronPeak Fitness Bhopal",
    niche: "Gym / Fitness",
    badge: "Full Gym OS",
    desc: "14-table Gymie-style management system: members, plans, attendance, leads CRM, GST invoices, expenses & staff.",
    links: [
      { label: "Open Gym OS", href: "/gym", primary: true },
      { label: "Members", href: "/gym/members" },
      { label: "Billing", href: "/gym/billing" },
      { label: "Admin Setup", href: `/admin/clinics/${PREVIEW_GYM_CLINIC_ID}` },
    ],
    accent: "bg-blue-500/15 text-blue-700",
    icon: Dumbbell,
  },
  {
    id: PREVIEW_CAFE_CLINIC_ID,
    name: "Brew House Cafe Bhopal",
    niche: "Cafe / Restaurant",
    badge: "Table QR Only",
    desc: "Zero staff data entry: printable A5 standee QR → 4–5★ to Google Reviews, 1–3★ instant Manager WhatsApp alert.",
    links: [
      { label: "Open Customer QR", href: `/r/${PREVIEW_CAFE_SLUG}`, primary: true },
      { label: "Admin & Standee", href: `/admin/clinics/${PREVIEW_CAFE_CLINIC_ID}` },
    ],
    accent: "bg-amber-500/15 text-amber-700",
    icon: Coffee,
  },
  {
    id: PREVIEW_VET_CLINIC_ID,
    name: "Paws & Care Vet Clinic",
    niche: "Veterinary Clinic",
    badge: "Vet OS + Fast2SMS",
    desc: "Pet species/breed/weight profiles, exam notes, vaccine fee catalog, split billing & AI Hinglish safety.",
    links: [
      { label: "Open Vet OS", href: "/clinic?niche=vet", primary: true },
      { label: "Admin Setup", href: `/admin/clinics/${PREVIEW_VET_CLINIC_ID}` },
      { label: "5★ Feedback Demo", href: `/f/${PREVIEW_FEEDBACK_TOKEN}` },
    ],
    accent: "bg-teal-500/15 text-teal-700",
    icon: ShieldCheck,
  },
  {
    id: PREVIEW_PHYSIO_CLINIC_ID,
    name: "FlexFit Physio Center",
    niche: "Physiotherapy",
    badge: "Fast2SMS Auto",
    desc: "2-day / weekly / monthly rehab recalls & quota tracking (shown at 96% quota warning in /admin).",
    links: [{ label: "Admin Setup", href: `/admin/clinics/${PREVIEW_PHYSIO_CLINIC_ID}` }],
    accent: "bg-indigo-500/15 text-indigo-700",
    icon: CalendarCheck,
  },
];

const GYM_MODULES = [
  { href: "/gym", title: "Dashboard", desc: "KPIs, cashflow bar, renewals & inactive alerts", icon: Sparkles },
  { href: "/gym/members", title: "Members & Subs", desc: "Enroll, auto-invoice, renew, freeze & resume", icon: Users },
  { href: "/gym/attendance", title: "Attendance", desc: "1-tap check-in & absent 7+ day WhatsApp nudges", icon: CalendarCheck },
  { href: "/gym/enquiries", title: "Enquiries CRM", desc: "Walk-in/IG leads, follow-ups & 1-click convert", icon: UserPlus },
  { href: "/gym/billing", title: "Billing & Invoices", desc: "Partial UPI/Cash/Card payments & printable receipts", icon: ReceiptIndianRupee },
  { href: "/gym/plans", title: "Services & Plans", desc: "Gym floor, CrossFit, PT fees & admission fee", icon: Layers },
  { href: "/gym/expenses", title: "Expenses Ledger", desc: "Rent, power bills, categories & paid/pending status", icon: Wallet },
  { href: "/gym/staff", title: "Staff & Leaves", desc: "Trainers, payroll total, check-in/out & leave approvals", icon: Briefcase },
  { href: "/gym/settings", title: "Gym Settings", desc: "Invoice prefix, GST %, expiry & inactive thresholds", icon: Settings },
];

interface SamplesHubProps {
  appUrl: string;
  initialTab: SampleTab;
}

export function SamplesHub({ appUrl, initialTab }: SamplesHubProps) {
  const [tab, setTab] = useState<SampleTab>(initialTab);
  const [gymOverview, setGymOverview] = useState<GymOverviewLite | null>(null);

  // Interactive Cafe QR Simulator state (zero side effects / zero localStorage lock!)
  const [simLang, setSimLang] = useState<"en" | "hi">("en");
  const [simRating, setSimRating] = useState<number>(0);
  const [simTable, setSimTable] = useState("Table 4");
  const [simName, setSimName] = useState("Aarav Patel");
  const [simPhone, setSimPhone] = useState("9826012345");
  const [simComment, setSimComment] = useState("Cold coffee took 25 minutes and ice melted.");
  const [simSubmitted, setSimSubmitted] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/gym/overview", { cache: "no-store" });
        if (res.ok) setGymOverview((await res.json()) as GymOverviewLite);
      } catch {
        // Optional preview metric load
      }
    })();
  }, []);

  const resetCafeSim = () => {
    setSimRating(0);
    setSimSubmitted(false);
  };

  return (
    <div className="mx-auto min-h-[100dvh] max-w-6xl space-y-5 px-3 py-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-4 sm:py-6">
      {/* Header */}
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/60 px-3 py-1 text-[11px] font-bold text-sky-800">
              <Sparkles className="h-3.5 w-3.5" /> Interactive Frontend Walkthrough
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Live Samples: How It&apos;s Created &amp; How It Works
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-700 sm:text-sm">
              Explore every live demo end-to-end — from creating a business in{" "}
              <strong>/admin</strong> to running the full{" "}
              <strong>Gym Management OS</strong> and scanning a{" "}
              <strong>Cafe Table QR Standee</strong>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Founder Admin
            </Link>
            <Link
              href="/"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Home
            </Link>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-full border border-white/85 bg-white/40 p-1">
          {(
            [
              { key: "overview", label: "How It Works", shortLabel: "Guide", icon: Sparkles },
              { key: "cafe", label: "Cafe QR Sample", shortLabel: "Cafe QR", icon: Coffee },
              { key: "gym", label: "Gym OS Sample", shortLabel: "Gym OS", icon: Dumbbell },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-bold transition sm:gap-1.5 sm:text-sm ${
                  tab === item.key
                    ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-md shadow-blue-500/25"
                    : "text-slate-700 hover:bg-white/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </div>
      </LiquidGlass>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "Step 1",
                title: "Create Business in /admin",
                desc: "Tap '+ Add Business', choose Dental, Vet, Physio, Gym, Salon, or Cafe. Fill WhatsApp & Google Review link.",
                cta: { label: "Open /admin", href: "/admin" },
              },
              {
                step: "Step 2",
                title: "Niche Auto-Configures",
                desc: "Cafes unlock /r/[slug] + A5 Standee QR. Gyms unlock the 9-page /gym OS. Clinics & Salons get 3-tab /desk.",
                cta: { label: "See Cafe Tab", action: () => setTab("cafe") },
              },
              {
                step: "Step 3",
                title: "Daily Customer Action",
                desc: "Reception enters phone in 10s, gym scans/taps attendance check-in, or cafe guest scans table QR in 5s.",
                cta: { label: "Try Reception /desk", href: "/desk" },
              },
              {
                step: "Step 4",
                title: "Automated Loops Fire",
                desc: "4–5★ → Google Reviews. 1–3★ → instant Manager/Doctor WhatsApp alert. Renewals & recalls remind automatically.",
                cta: { label: "See Gym Tab", action: () => setTab("gym") },
              },
            ].map((card) => (
              <LiquidGlass
                key={card.step}
                interactive
                radius={28}
                bezel={22}
                depth={40}
                zoom={1.08}
                fringe={0.16}
                blur={0.9}
                className="flex flex-col justify-between gap-3 p-4"
              >
                <div>
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                    {card.step}
                  </span>
                  <h2 className="mt-2 text-sm font-bold text-slate-900">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-700">{card.desc}</p>
                </div>
                {"href" in card.cta && card.cta.href ? (
                  <Link
                    href={card.cta.href}
                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                  >
                    {card.cta.label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={card.cta.action}
                    className="inline-flex items-center gap-1 text-left text-xs font-bold text-blue-700 hover:underline"
                  >
                    {card.cta.label} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </LiquidGlass>
            ))}
          </div>

          <section className="space-y-3">
            <h2 className="px-1 text-sm font-bold text-slate-900">
              All 5 Pre-Seeded Live Sample Businesses
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {SAMPLE_BUSINESSES.map((b) => {
                const Icon = b.icon;
                return (
                  <LiquidGlass
                    key={b.id}
                    interactive
                    radius={30}
                    bezel={24}
                    depth={42}
                    zoom={1.09}
                    fringe={0.17}
                    blur={0.9}
                    className="flex flex-col justify-between gap-4 p-5"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${b.accent}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {b.name}
                          </h3>
                          <span className="rounded-full border border-white/90 bg-white/65 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {b.badge}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {b.niche}
                        </p>
                        <p className="mt-1 text-xs text-slate-700">{b.desc}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {b.links.map((l) => (
                        <Link
                          key={l.label}
                          href={l.href}
                          className={
                            "primary" in l && l.primary
                              ? "inline-flex min-h-[38px] items-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-sm"
                              : "glass-pill inline-flex min-h-[38px] items-center rounded-full px-3.5 text-xs font-bold text-slate-800"
                          }
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  </LiquidGlass>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CAFE SAMPLE */}
      {tab === "cafe" && (
        <div className="space-y-5">
          {/* Cafe Setup Banner */}
          <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700">
                  <Coffee className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Cafe Sample: Brew House Cafe Bhopal
                  </h2>
                  <p className="text-xs text-slate-600">
                    Created with compulsory slug{" "}
                    <code className="rounded bg-white/75 px-1.5 py-0.5 font-mono">
                      {PREVIEW_CAFE_SLUG}
                    </code>
                    , Google Review URL &amp; Manager WhatsApp{" "}
                    <strong>+91 98260 44444</strong>. Zero staff entry required!
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/clinics/${PREVIEW_CAFE_CLINIC_ID}`}
                  className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
                >
                  Edit Cafe Config
                </Link>
                <a
                  href={`/r/${PREVIEW_CAFE_SLUG}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-md"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Real /r/{PREVIEW_CAFE_SLUG}
                </a>
              </div>
            </div>
          </LiquidGlass>

          {/* Two-column: Interactive Guest Phone Simulator + How It Works */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Live Interactive Simulator */}
            <LiquidGlass radius={34} bezel={28} depth={46} zoom={1.09} fringe={0.18} blur={0.9} className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    <QrCode className="h-3 w-3" /> Interactive Table QR Simulator
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    Try Both 5★ &amp; 2★ Guest Flows
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex rounded-full border border-white/90 bg-white/50 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSimLang("hi")}
                      className={`rounded-full px-2.5 py-1 ${simLang === "hi" ? "bg-sky-600 text-white" : "text-slate-700"}`}
                    >
                      हिंदी
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimLang("en")}
                      className={`rounded-full px-2.5 py-1 ${simLang === "en" ? "bg-sky-600 text-white" : "text-slate-700"}`}
                    >
                      EN
                    </button>
                  </div>
                  {(simRating > 0 || simSubmitted) && (
                    <button
                      type="button"
                      onClick={resetCafeSim}
                      aria-label="Reset demo"
                      className="glass-pill inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Fake Mobile Card Frame */}
              <div className="mx-auto max-w-sm rounded-[28px] border-2 border-white/95 bg-white/75 p-5 shadow-xl backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-xs font-bold text-white shadow">
                    BH
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Brew House Cafe Bhopal</p>
                    <p className="text-[11px] text-slate-500">10 No. Market • {simTable}</p>
                  </div>
                </div>

                <div className="mt-5 text-center">
                  <p className="text-base font-bold text-slate-900">
                    {simLang === "hi" ? "आपका अनुभव कैसा रहा?" : "How was your experience?"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {simLang === "hi"
                      ? "नीचे एक स्टार टैप करें (डेमो)"
                      : "Tap any star below (safe sandbox — no spam lock)"}
                  </p>

                  <div className="mt-4 grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => {
                          setSimRating(star);
                          setSimSubmitted(star >= 4);
                        }}
                        className="flex min-h-[52px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 transition hover:scale-105 active:scale-95"
                      >
                        <Star
                          className={`h-7 w-7 ${
                            star <= simRating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                          }`}
                        />
                        <span className="text-[10px] font-bold text-slate-500">{star}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {simRating >= 4 && (
                  <div className="mt-5 space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    <p className="text-sm font-bold text-emerald-900">
                      {simLang === "hi"
                        ? "धन्यवाद! Google Review खुल रहा है..."
                        : "Thank you! Routing to Google Reviews..."}
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Saved as <code>source: &quot;static_qr&quot;</code>,{" "}
                      <code>routed_to_google: true</code>. Zero Fast2SMS credit used!
                    </p>
                    <a
                      href={`/r/${PREVIEW_CAFE_SLUG}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-xs font-bold text-white"
                    >
                      Share on Google Reviews <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}

                {simRating >= 1 && simRating <= 3 && !simSubmitted && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSimSubmitted(true);
                    }}
                    className="mt-5 space-y-2.5 text-left"
                  >
                    <p className="text-xs font-bold text-amber-900">
                      {simLang === "hi"
                        ? "सीधे मैनेजर को बताएं:"
                        : "Tell the Manager Right Now:"}
                    </p>
                    <input
                      value={simTable}
                      onChange={(e) => setSimTable(e.target.value)}
                      placeholder="Table #"
                      className="glass-input min-h-[40px] w-full rounded-xl px-3 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={simName}
                        onChange={(e) => setSimName(e.target.value)}
                        placeholder="Name (optional)"
                        className="glass-input min-h-[40px] w-full rounded-xl px-3 text-xs"
                      />
                      <input
                        value={simPhone}
                        onChange={(e) => setSimPhone(e.target.value)}
                        placeholder="Phone (optional)"
                        className="glass-input min-h-[40px] w-full rounded-xl px-3 text-xs"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={simComment}
                      onChange={(e) => setSimComment(e.target.value)}
                      className="glass-input w-full rounded-xl p-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
                    >
                      {simLang === "hi"
                        ? "मैनेजर को तुरंत भेजें"
                        : "Send Directly to Manager"}
                    </button>
                    <p className="text-center text-[10px] text-slate-500 underline">
                      Or leave a public Google review (Google policy compliant)
                    </p>
                  </form>
                )}

                {simRating >= 1 && simRating <= 3 && simSubmitted && (
                  <div className="mt-5 space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 text-left">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <MessageCircle className="h-4 w-4 text-emerald-700" />
                      WhatsApp Alert Sent to Kabir (+91 98260 44444)
                    </div>
                    <p className="rounded-xl bg-white/85 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800">
                      Alert: {simRating}★ rating at Brew House Cafe ({simTable})
                      <br />
                      Guest: {simName} (+91 {simPhone})
                      <br />
                      Issue: &quot;{simComment}&quot;
                    </p>
                    <p className="text-[10px] text-amber-800">
                      Anti-spam: same phone/IP is blocked for 6 hours (`429`) before any Fast2SMS wallet credit is spent.
                    </p>
                  </div>
                )}
              </div>
            </LiquidGlass>

            {/* Step-by-step explanation */}
            <LiquidGlass radius={34} bezel={28} depth={46} zoom={1.09} fringe={0.18} blur={0.9} className="space-y-4 p-5 sm:p-6">
              <h3 className="text-base font-bold text-slate-900">
                How a Cafe Goes Live in 3 Minutes
              </h3>
              <div className="space-y-3 text-xs text-slate-700">
                {[
                  {
                    n: "1",
                    t: "Founder creates Cafe in /admin",
                    d: "Choose 'Cafe / Restaurant'. Slug, Google Review URL, and Manager WhatsApp are enforced as compulsory.",
                  },
                  {
                    n: "2",
                    t: "Print A5 Table Standee PNG",
                    d: "Download the 1200×1800 print-ready standee directly in browser (0 Netlify compute cost) and place it on every table.",
                  },
                  {
                    n: "3",
                    t: "Customer scans /r/[slug] (No Login / No OTP)",
                    d: "4–5★ sends them to Google Reviews. 1–3★ routes privately to the manager's WhatsApp while keeping a subtle Google link for policy safety.",
                  },
                  {
                    n: "4",
                    t: "Owner checks live ratings + Sunday Digest",
                    d: "Every scan appears in the owner dashboard below (and in /due & /history for cafe logins), plus Sunday 9 AM IST WhatsApp stats.",
                  },
                ].map((s) => (
                  <div
                    key={s.n}
                    className="flex items-start gap-3 rounded-2xl border border-white/85 bg-white/55 p-3.5"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                      {s.n}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">{s.t}</p>
                      <p className="mt-0.5 text-slate-600">{s.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </LiquidGlass>
          </div>

          {/* Real Printable QR Standee Generator */}
          <PrintableQrGenerator
            slug={PREVIEW_CAFE_SLUG}
            businessName="Brew House Cafe Bhopal"
            city="Bhopal"
            logoUrl={null}
            appUrl={appUrl}
          />

          {/* Real Cafe Owner Results Dashboard */}
          <CafeQrReviewsList
            endpoint={`/api/admin/clinics/${PREVIEW_CAFE_CLINIC_ID}/qr-reviews`}
            title="Live Cafe Results Dashboard (Brew House Cafe Bhopal)"
          />
        </div>
      )}

      {/* TAB 3: GYM OS SAMPLE */}
      {tab === "gym" && (
        <div className="space-y-5">
          <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-700">
                  <Dumbbell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Gym OS Sample: IronPeak Fitness Bhopal
                  </h2>
                  <p className="text-xs text-slate-600">
                    Created with specialty <strong>gym</strong> → automatically unlocks all 9 Gymie-inspired management pages backed by 14 RLS tables.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/clinics/${PREVIEW_GYM_CLINIC_ID}`}
                  className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
                >
                  Admin Setup
                </Link>
                <Link
                  href="/gym"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-xs font-bold text-white shadow-md"
                >
                  Launch Full Gym OS <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </LiquidGlass>

          {gymOverview && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <LiquidGlass interactive radius={28} className="p-4">
                <p className="text-xs font-semibold text-slate-600">Active Members</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {gymOverview.kpis.activeMembers}
                </p>
                <p className="text-[11px] text-amber-700">
                  {gymOverview.kpis.expiringSoonCount} expiring • {gymOverview.kpis.expiredCount} expired
                </p>
              </LiquidGlass>
              <LiquidGlass interactive radius={28} className="p-4">
                <p className="text-xs font-semibold text-slate-600">Check-ins Today</p>
                <p className="mt-1 text-2xl font-bold text-teal-700">
                  {gymOverview.kpis.todayCheckIns}
                </p>
                <p className="text-[11px] text-slate-500">Live attendance desk</p>
              </LiquidGlass>
              <LiquidGlass interactive radius={28} className="p-4">
                <p className="text-xs font-semibold text-slate-600">Month Collected</p>
                <p className="mt-1 text-2xl font-bold text-blue-700">
                  {formatInr(gymOverview.kpis.monthlyCollections)}
                </p>
                <p className="text-[11px] text-amber-700">
                  {formatInr(gymOverview.kpis.pendingDues)} dues pending
                </p>
              </LiquidGlass>
              <LiquidGlass interactive radius={28} className="p-4">
                <p className="text-xs font-semibold text-slate-600">Open Leads</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {gymOverview.kpis.openLeads}
                </p>
                <p className="text-[11px] text-slate-500">1-click convert to member</p>
              </LiquidGlass>
            </div>
          )}

          <section className="space-y-2.5">
            <h3 className="px-1 text-sm font-bold text-slate-900">
              All 9 Live Gym OS Screens (Click to Open)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {GYM_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link key={mod.href} href={mod.href} className="block">
                    <LiquidGlass
                      interactive
                      radius={26}
                      bezel={20}
                      depth={38}
                      zoom={1.08}
                      fringe={0.16}
                      blur={0.9}
                      className="flex h-full items-start gap-3 p-4"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">{mod.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{mod.desc}</p>
                      </div>
                    </LiquidGlass>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
