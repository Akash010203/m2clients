"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, MessageCircle, X } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface CounterQrModalProps {
  open: boolean;
  onClose: () => void;
  patientName: string;
  treatmentLabel: string;
  consentUrl: string;
  manualConsentWaUrl: string | null;
}

export function CounterQrModal({
  open,
  onClose,
  patientName,
  treatmentLabel,
  consentUrl,
  manualConsentWaUrl,
}: CounterQrModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(consentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-qr-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-sm sm:p-4"
    >
      <LiquidGlass
        radius={34}
        bezel={28}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="max-h-[92dvh] w-full max-w-sm overflow-y-auto overscroll-contain p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="consent-qr-title"
              className="text-lg font-bold text-slate-900"
            >
              Counter Consent QR
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {patientName} • {treatmentLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 rounded-2xl border border-sky-200/80 bg-sky-50/75 px-3 py-2 text-xs font-medium text-sky-900 backdrop-blur-sm">
          Ask the patient to scan with their phone camera and sign with their
          finger. Zero OTP required.
        </p>

        <div className="my-4 flex justify-center rounded-2xl border border-white/90 bg-white/90 p-4 shadow-inner sm:my-5 sm:p-5">
          <QRCodeSVG
            value={consentUrl}
            size={200}
            level="M"
            className="h-auto w-full max-w-[196px]"
          />
        </div>

        <div className="space-y-2.5">
          {manualConsentWaUrl && (
            <a
              href={manualConsentWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:scale-[1.02] hover:bg-emerald-700 active:scale-[0.97]"
            >
              <MessageCircle className="h-4 w-4" />
              Send Consent Link on WhatsApp
            </a>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="glass-pill flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold text-slate-800 sm:text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Link
                </>
              )}
            </button>
            <a
              href={consentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-pill flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold text-slate-800 sm:text-sm"
            >
              <ExternalLink className="h-4 w-4" />
              Open Here
            </a>
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
