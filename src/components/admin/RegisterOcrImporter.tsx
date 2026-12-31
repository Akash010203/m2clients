"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Trash2,
} from "lucide-react";
import type { ClinicRow } from "@/lib/types";
import { normalizeIndianPhone } from "@/lib/validation";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface PreviewRow {
  id: string;
  phone: string;
  name: string;
  petName: string;
  treatmentTag: string;
  treatmentLabel: string;
  visitDate: string;
  nextDueDate: string;
  language: "hi" | "en";
  confidence: "high" | "medium" | "low";
}

interface RegisterOcrImporterProps {
  clinics: Pick<ClinicRow, "id" | "name" | "specialty">[];
}

/**
 * Compresses any phone camera photo client-side via <canvas> to max width 1600px,
 * JPEG quality 0.8 (strictly <3.5 MB) before sending to Groq Vision.
 */
async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 1600;
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let quality = 0.8;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length * 0.75 > 3.5 * 1024 * 1024 && quality > 0.35) {
    quality -= 0.15;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

export function RegisterOcrImporter({ clinics }: RegisterOcrImporterProps) {
  const [clinicId, setClinicId] = useState(clinics[0]?.id ?? "");
  const [tab, setTab] = useState<"photo" | "csv">("photo");
  const [csvText, setCsvText] = useState("");
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedClinic = clinics.find((c) => c.id === clinicId);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !clinicId) return;

    setParsing(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      const res = await fetch("/api/admin/ocr-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicId, imageBase64: compressed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "OCR parsing failed.");
        return;
      }

      const mapped: PreviewRow[] = (data.rows ?? []).map(
        (r: Partial<PreviewRow>, idx: number) => ({
          id: `${Date.now()}-${idx}`,
          phone: r.phone ?? "",
          name: r.name ?? "",
          petName: r.petName ?? "",
          treatmentTag: r.treatmentTag ?? "CUSTOM",
          treatmentLabel: r.treatmentLabel ?? "Follow-up",
          visitDate: r.visitDate ?? "",
          nextDueDate: r.nextDueDate ?? "",
          language: r.language === "en" ? "en" : "hi",
          confidence: r.confidence ?? "medium",
        })
      );

      if (mapped.length === 0) {
        setError("No readable patient rows found in this photo.");
      }
      setRows(mapped);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to process register photo."
      );
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  }

  function splitCsvLine(line: string): string[] {
    if (line.includes("\t") && !line.includes(",")) {
      return line.split("\t").map((c) => c.trim());
    }
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  }

  function handleParseCsv() {
    setError(null);
    setSuccessMsg(null);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: PreviewRow[] = lines
      .filter((line, idx) => {
        if (idx !== 0) return true;
        const lower = line.toLowerCase();
        return !(
          (lower.includes("phone") || lower.includes("mobile")) &&
          lower.includes("name")
        );
      })
      .map((line, idx) => {
        const cols = splitCsvLine(line);
        const rawPhone = cols[0] ?? "";
        const norm = normalizeIndianPhone(rawPhone);
        return {
          id: `csv-${Date.now()}-${idx}`,
          phone: norm ?? rawPhone,
          name: cols[1] ?? "",
          petName: "",
          treatmentTag: "CUSTOM",
          treatmentLabel: cols[2] || "Follow-up",
          visitDate: "",
          nextDueDate: cols[3] || "",
          language: "hi",
          confidence: norm ? "high" : "low",
        };
      });

    setRows(parsed);
  }

  function updateRow(id: string, patch: Partial<PreviewRow>) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  }

  function deleteRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  const invalidCount = rows.filter(
    (r) => !normalizeIndianPhone(r.phone) || !r.name.trim()
  ).length;

  async function handleConfirmBatch() {
    if (!clinicId || rows.length === 0 || invalidCount > 0) return;

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/admin/batch-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicId,
          rows: rows.map((r) => ({
            phone: r.phone,
            name: r.name.trim(),
            petName: r.petName.trim() || null,
            treatmentTag: r.treatmentTag || "CUSTOM",
            treatmentLabel: r.treatmentLabel.trim() || "Follow-up",
            visitDate: r.visitDate || null,
            nextDueDate: r.nextDueDate || null,
            language: r.language,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Batch save failed.");
        return;
      }

      setSuccessMsg(
        `Saved ${data.visitsInserted} visits across ${data.patientsUpserted} patients!`
      );
      setRows([]);
      setCsvText("");
    } catch {
      setError("Network error saving batch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <LiquidGlass
        radius={32}
        bezel={28}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Target Clinic
            </label>
            <select
              value={clinicId}
              onChange={(e) => setClinicId(e.target.value)}
              className="glass-input min-h-[44px] w-full rounded-2xl px-3.5 text-sm font-medium text-slate-900"
            >
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.specialty})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
            <button
              type="button"
              onClick={() => setTab("photo")}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold transition ${
                tab === "photo"
                  ? "border border-sky-400/70 bg-white/85 text-blue-700 shadow-sm"
                  : "glass-pill text-slate-700"
              }`}
            >
              <Camera className="h-4 w-4 shrink-0" />
              Register Photo OCR
            </button>
            <button
              type="button"
              onClick={() => setTab("csv")}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold transition ${
                tab === "csv"
                  ? "border border-sky-400/70 bg-white/85 text-blue-700 shadow-sm"
                  : "glass-pill text-slate-700"
              }`}
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              Paste CSV
            </button>
          </div>
        </div>

        {tab === "photo" ? (
          <div className="mt-4">
            <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-300/80 bg-white/40 p-6 text-center backdrop-blur-sm transition hover:border-sky-500 hover:bg-white/60">
              {parsing ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
                  <span className="text-sm font-semibold text-blue-800">
                    Compressing &amp; extracting via Groq Vision...
                  </span>
                </>
              ) : (
                <>
                  <Camera className="h-7 w-7 text-sky-600" />
                  <span className="text-sm font-semibold text-slate-900">
                    Upload Handwritten Register Photo
                  </span>
                  <span className="text-xs text-slate-600">
                    Auto-compressed client-side (&lt;3.5 MB). Preview-only — zero
                    DB writes until you confirm.
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={parsing || !clinicId}
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="9826012345, Rajesh Sharma, RCT Crown, 2027-01-15&#10;9826099999, Sunita Verma, Scaling 6M, 2027-06-30"
              className="glass-input w-full rounded-2xl p-3 font-mono text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={handleParseCsv}
              className="rounded-full bg-slate-900/90 px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:scale-[1.03] active:scale-[0.97]"
            >
              Parse CSV to Preview Grid
            </button>
          </div>
        )}
      </LiquidGlass>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {successMsg}
        </div>
      )}

      {rows.length > 0 && (
        <LiquidGlass
          radius={32}
          bezel={28}
          depth={46}
          zoom={1.09}
          fringe={0.18}
          blur={0.9}
          className="space-y-3 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Human Verification Grid ({rows.length} rows)
              </h2>
              <p className="text-xs text-slate-500">
                Amber/Red rows need phone or name verification before saving.
              </p>
            </div>
            {invalidCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {invalidCount} invalid row{invalidCount > 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* Phone-friendly stacked editor cards */}
          <div className="space-y-3 md:hidden">
            {rows.map((r) => {
              const phoneValid = Boolean(normalizeIndianPhone(r.phone));
              const cardBorder = !phoneValid
                ? "border-red-300 bg-red-50/70"
                : r.confidence === "low"
                  ? "border-amber-300 bg-amber-50/70"
                  : "border-white/85 bg-white/45";
              return (
                <div
                  key={r.id}
                  className={`space-y-2.5 rounded-2xl border p-3.5 text-xs backdrop-blur-sm ${cardBorder}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold capitalize text-slate-700">
                      Confidence: {r.confidence}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteRow(r.id)}
                      aria-label="Remove row"
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/75 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={r.phone}
                      onChange={(e) =>
                        updateRow(r.id, { phone: e.target.value })
                      }
                      placeholder="10-digit mobile"
                      className={`glass-input min-h-[44px] w-full rounded-xl px-3 font-mono ${
                        phoneValid ? "" : "border-red-400 text-red-700"
                      }`}
                    />
                    <input
                      type="text"
                      value={r.name}
                      onChange={(e) =>
                        updateRow(r.id, { name: e.target.value })
                      }
                      placeholder="Patient name"
                      className="glass-input min-h-[44px] w-full rounded-xl px-3"
                    />
                    {selectedClinic?.specialty === "vet" && (
                      <input
                        type="text"
                        value={r.petName}
                        onChange={(e) =>
                          updateRow(r.id, { petName: e.target.value })
                        }
                        placeholder="Pet name"
                        className="glass-input min-h-[44px] w-full rounded-xl px-3"
                      />
                    )}
                    <input
                      type="text"
                      value={r.treatmentLabel}
                      onChange={(e) =>
                        updateRow(r.id, { treatmentLabel: e.target.value })
                      }
                      placeholder="Treatment"
                      className="glass-input min-h-[44px] w-full rounded-xl px-3"
                    />
                    <input
                      type="date"
                      value={r.nextDueDate}
                      onChange={(e) =>
                        updateRow(r.id, { nextDueDate: e.target.value })
                      }
                      className="glass-input min-h-[44px] w-full rounded-xl px-3"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop/Tablet table view */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2">Mobile (10d)</th>
                  <th className="py-2 pr-2">Patient Name</th>
                  {selectedClinic?.specialty === "vet" && (
                    <th className="py-2 pr-2">Pet</th>
                  )}
                  <th className="py-2 pr-2">Treatment</th>
                  <th className="py-2 pr-2">Next Due Date</th>
                  <th className="py-2 pr-2">Conf.</th>
                  <th className="py-2 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const phoneValid = Boolean(normalizeIndianPhone(r.phone));
                  const rowBg = !phoneValid
                    ? "bg-red-50/70"
                    : r.confidence === "low"
                      ? "bg-amber-50/70"
                      : "";

                  return (
                    <tr key={r.id} className={rowBg}>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.phone}
                          onChange={(e) =>
                            updateRow(r.id, { phone: e.target.value })
                          }
                          className={`w-32 rounded-lg border px-2 py-1.5 font-mono ${
                            phoneValid
                              ? "border-slate-300 bg-white"
                              : "border-red-400 bg-white text-red-700"
                          }`}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) =>
                            updateRow(r.id, { name: e.target.value })
                          }
                          className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                        />
                      </td>
                      {selectedClinic?.specialty === "vet" && (
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={r.petName}
                            onChange={(e) =>
                              updateRow(r.id, { petName: e.target.value })
                            }
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                          />
                        </td>
                      )}
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={r.treatmentLabel}
                          onChange={(e) =>
                            updateRow(r.id, { treatmentLabel: e.target.value })
                          }
                          className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="date"
                          value={r.nextDueDate}
                          onChange={(e) =>
                            updateRow(r.id, { nextDueDate: e.target.value })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                        />
                      </td>
                      <td className="py-2 pr-2 capitalize">{r.confidence}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteRow(r.id)}
                          aria-label="Remove row"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={saving || invalidCount > 0}
              onClick={() => void handleConfirmBatch()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Confirm &amp; Save Batch ({rows.length} rows)
            </button>
          </div>
        </LiquidGlass>
      )}
    </div>
  );
}
