"use client";

import { useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Loader2,
  Send,
  Trash2,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface ExtractedContact {
  phone: string;
  name: string;
  treatmentLabel: string;
  confidence: "high" | "medium" | "low";
}

interface SheetAutoSenderModalProps {
  open: boolean;
  onClose: () => void;
}

export function SheetAutoSenderModal({
  open,
  onClose,
}: SheetAutoSenderModalProps) {
  const [rawText, setRawText] = useState("");
  const [defaultTreatment, setDefaultTreatment] = useState("Follow-up Recall");
  const [language, setLanguage] = useState<"en" | "hi">("hi");
  const [contacts, setContacts] = useState<ExtractedContact[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResultMsg(null);
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("defaultTreatment", defaultTreatment);

      const res = await fetch("/api/import/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not extract numbers from file.");
        return;
      }
      setContacts(data.contacts ?? []);
      if ((data.contacts ?? []).length === 0) {
        setError("No valid 10-digit Indian mobile numbers found in that file.");
      }
    } catch {
      setError("Network error while extracting numbers.");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  }

  async function handleTextExtract() {
    if (!rawText.trim()) return;
    setError(null);
    setResultMsg(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/import/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText, defaultTreatment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Extraction failed.");
        return;
      }
      setContacts(data.contacts ?? []);
      if ((data.contacts ?? []).length === 0) {
        setError("No valid 10-digit Indian mobile numbers found in pasted text.");
      }
    } catch {
      setError("Network error while extracting numbers.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleAutoSend() {
    if (contacts.length === 0) return;
    setError(null);
    setResultMsg(null);
    setSending(true);
    try {
      const res = await fetch("/api/import/auto-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: contacts.map((c) => ({
            phone: c.phone,
            name: c.name,
            treatmentLabel: c.treatmentLabel || defaultTreatment,
            language,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Auto-send failed.");
        return;
      }
      setResultMsg(
        `Sent ${data.sent} of ${data.total} automatic WhatsApp messages${
          data.blocked ? ` (${data.blocked} skipped for opt-out/quota)` : ""
        }.`
      );
      setContacts([]);
      setRawText("");
    } catch {
      setError("Network error while dispatching WhatsApp messages.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Excel CSV PDF Auto-Sender"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/35 p-2 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Excel / CSV / PDF Auto-Sender
              </h2>
              <p className="text-xs text-slate-600">
                Extracts &amp; deduplicates 10-digit Indian numbers and auto-sends WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close extractor"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Default Recall Message Label
              </label>
              <input
                type="text"
                value={defaultTreatment}
                onChange={(e) => setDefaultTreatment(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-white/80 bg-white/65 px-3.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                placeholder="e.g., 6-Month Dental Scaling"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Language
              </label>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value === "en" ? "en" : "hi")
                }
                className="min-h-[44px] w-full rounded-2xl border border-white/80 bg-white/65 px-3 text-sm font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              >
                <option value="hi">Hindi / Hinglish</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <label className="glass-sub flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-sky-400/60 p-4 text-center hover:bg-white/60">
            <Upload className="h-5 w-5 text-sky-600" />
            <span className="text-xs font-bold text-slate-800">
              {extracting ? "Extracting numbers..." : "Tap to Upload CSV, TXT, or PDF Sheet"}
            </span>
            <span className="text-[11px] text-slate-500">
              Auto-normalizes +91, spaces, hyphens &amp; skips duplicates
            </span>
            <input
              type="file"
              accept=".csv,.txt,.pdf,.tsv"
              onChange={handleFileUpload}
              disabled={extracting}
              className="hidden"
            />
          </label>

          <div className="space-y-2">
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Or paste Excel/WhatsApp rows here (e.g. Rajesh Sharma, +91 98260-12345, RCT Crown)"
              className="w-full rounded-2xl border border-white/80 bg-white/65 p-3 text-xs text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleTextExtract}
              disabled={extracting || !rawText.trim()}
              className="min-h-[42px] w-full rounded-2xl border border-white/90 bg-white/75 px-4 text-xs font-bold text-slate-800 shadow-sm hover:bg-white disabled:opacity-50"
            >
              {extracting ? "Scanning text..." : "Extract Numbers from Pasted Text"}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-300/70 bg-rose-50/90 p-3 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {resultMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-300/70 bg-emerald-50/90 p-3 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{resultMsg}</span>
            </div>
          )}

          {contacts.length > 0 && (
            <div className="glass-sub space-y-2 rounded-2xl p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Extracted Contacts ({contacts.length})
                </span>
                <button
                  type="button"
                  onClick={() => setContacts([])}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Clear all
                </button>
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {contacts.map((c) => (
                  <div
                    key={c.phone}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {c.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-600">
                        +91 {c.phone} • {c.treatmentLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setContacts((prev) =>
                          prev.filter((item) => item.phone !== c.phone)
                        )
                      }
                      aria-label={`Remove ${c.phone}`}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAutoSend}
                disabled={sending}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:brightness-105 disabled:opacity-60"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {sending
                  ? "Auto-Sending via Fast2SMS..."
                  : `Auto-Send WhatsApp to ${contacts.length} Patients`}
              </button>
            </div>
          )}
        </div>
      </LiquidGlass>
    </div>
  );
}
