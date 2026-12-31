"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, PenLine, Upload } from "lucide-react";

interface SignaturePadProps {
  onChange: (dataUrl: string | null) => void;
  clearLabel?: string;
  placeholder?: string;
  drawTabLabel?: string;
  uploadTabLabel?: string;
}

/**
 * Dual-mode Zero-OTP Signature Pad:
 * - Draw Signature: high-DPI HTML5 finger/mouse canvas
 * - Upload Image: accepts PNG/JPG/WebP and normalizes via offscreen canvas to PNG data URL
 *   so pdf-lib's embedPng() works seamlessly on any uploaded signature image.
 */
export function SignaturePad({
  onChange,
  clearLabel = "Clear",
  placeholder = "Sign here with your finger or mouse",
  drawTabLabel = "Draw Signature",
  uploadTabLabel = "Upload Image",
}: SignaturePadProps) {
  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== "draw") return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(rect.width, 300);
    const height = Math.max(rect.height, 160);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#0f172a";
  }, [mode]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pt = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();

    if (!hasStrokeRef.current) {
      hasStrokeRef.current = true;
      setHasStroke(true);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function finishStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) return;
    onChange(canvas.toDataURL("image/png"));
  }

  function handleClear() {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    hasStrokeRef.current = false;
    setHasStroke(false);
    setUploadedPreview(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onChange(null);
  }

  function switchMode(next: "draw" | "upload") {
    if (next === mode) return;
    handleClear();
    setMode(next);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select a valid PNG, JPG, or WebP image.");
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const maxW = 600;
      const maxH = 240;
      const scale = Math.min(maxW / bitmap.width, maxH / bitmap.height, 1);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      const offscreen = document.createElement("canvas");
      offscreen.width = width;
      offscreen.height = height;
      const ctx = offscreen.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);

      const pngDataUrl = offscreen.toDataURL("image/png");
      bitmap.close();
      if (pngDataUrl.length > 690_000) {
        setUploadError("Signature image is too large. Please crop or pick a smaller image.");
        return;
      }

      setUploadedPreview(pngDataUrl);
      onChange(pngDataUrl);
    } catch {
      setUploadError("Could not read that image file. Please try another PNG or JPG.");
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode("draw")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === "draw"
                ? "bg-teal-700 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            {drawTabLabel}
          </button>
          <button
            type="button"
            onClick={() => switchMode("upload")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === "upload"
                ? "bg-teal-700 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploadTabLabel}
          </button>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Eraser className="h-3.5 w-3.5" />
          {clearLabel}
        </button>
      </div>

      {mode === "draw" ? (
        <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-white">
          {!hasStroke && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-slate-400">
              {placeholder}
            </span>
          )}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{ touchAction: "none" }}
            className="block h-44 w-full cursor-crosshair select-none"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-teal-500 hover:bg-teal-50/40">
            <Upload className="mb-1.5 h-5 w-5 text-teal-700" />
            <span className="text-sm font-semibold text-slate-800">
              Tap to upload signature image
            </span>
            <span className="mt-0.5 text-xs text-slate-500">
              PNG, JPG, or WebP (auto-converted to PNG for Consent PDF)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          {uploadError && (
            <p className="text-xs font-medium text-red-600">{uploadError}</p>
          )}
          {uploadedPreview && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center">
              <img
                src={uploadedPreview}
                alt="Uploaded signature preview"
                className="mx-auto max-h-28 object-contain"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
