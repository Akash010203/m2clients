"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Download, ExternalLink, Loader2, QrCode } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface PrintableQrGeneratorProps {
  slug: string | null | undefined;
  businessName: string;
  city: string;
  logoUrl: string | null;
  appUrl: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function loadImageCorsSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function PrintableQrGenerator({
  slug,
  businessName,
  city,
  logoUrl,
  appUrl,
}: PrintableQrGeneratorProps) {
  const hiResCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);

  if (!slug) {
    return (
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={44}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Printable Counter / Table QR Standee
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Set a URL <strong>Slug</strong> above (e.g.,{" "}
              <code className="rounded bg-white/70 px-1.5 py-0.5">
                brew-house-bhopal
              </code>
              ) and click <strong>Save Changes</strong> to unlock the live QR
              preview and 1-click printable standee downloads.
            </p>
          </div>
        </div>
      </LiquidGlass>
    );
  }

  const baseUrl = appUrl.replace(/\/$/, "");
  const qrUrl = `${baseUrl}/r/${slug}`;
  const shortUrl = qrUrl.replace(/^https?:\/\//, "");

  function handleDownloadRawQr() {
    const canvas = hiResCanvasRef.current;
    if (!canvas) return;
    triggerDownload(canvas.toDataURL("image/png"), `${slug}-qr-1024.png`);
  }

  async function handleDownloadStandee() {
    const qrCanvas = hiResCanvasRef.current;
    if (!qrCanvas) return;
    setRendering(true);
    try {
      const W = 1200;
      const H = 1800;
      const out = document.createElement("canvas");
      out.width = W;
      out.height = H;
      const ctx = out.getContext("2d");
      if (!ctx) return;

      // Clean luminous vertical gradient background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#f0f9ff");
      bg.addColorStop(0.5, "#ffffff");
      bg.addColorStop(1, "#e0f2fe");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft decorative outer print border
      drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 56);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#0284c7";
      ctx.stroke();

      // Top accent banner inside border
      const barGrad = ctx.createLinearGradient(48, 48, W - 48, 280);
      barGrad.addColorStop(0, "#0ea5e9");
      barGrad.addColorStop(1, "#0f766e");
      ctx.save();
      drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 56);
      ctx.clip();
      ctx.fillStyle = barGrad;
      ctx.fillRect(48, 48, W - 96, 300);
      ctx.restore();

      // Logo circle or clean monogram badge overlapping banner
      const logoCenterX = W / 2;
      const logoCenterY = 340;
      ctx.save();
      ctx.beginPath();
      ctx.arc(logoCenterX, logoCenterY, 96, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();

      let drewLogo = false;
      if (logoUrl) {
        const img = await loadImageCorsSafe(logoUrl);
        if (img) {
          ctx.beginPath();
          ctx.arc(logoCenterX, logoCenterY, 84, 0, Math.PI * 2);
          ctx.clip();
          const scale = Math.max(168 / img.width, 168 / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, logoCenterX - dw / 2, logoCenterY - dh / 2, dw, dh);
          drewLogo = true;
        }
      }
      ctx.restore();

      if (!drewLogo) {
        ctx.fillStyle = "#0284c7";
        ctx.font = "bold 72px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          businessName.slice(0, 2).toUpperCase(),
          logoCenterX,
          logoCenterY + 4
        );
      }

      // Business name
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 62px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const nameLines = wrapText(ctx, businessName, W - 180);
      let y = 468;
      for (const line of nameLines) {
        ctx.fillText(line, W / 2, y);
        y += 74;
      }

      // City pill
      ctx.fillStyle = "#0369a1";
      ctx.font = "600 32px system-ui, -apple-system, sans-serif";
      ctx.fillText(city.toUpperCase(), W / 2, y + 6);
      y += 66;

      // 5 crisp vector gold stars
      ctx.fillStyle = "#f59e0b";
      const starSpacing = 96;
      const startX = W / 2 - starSpacing * 2;
      for (let i = 0; i < 5; i++) {
        drawStar(ctx, startX + i * starSpacing, y + 40, 38, 17);
      }
      y += 108;

      // Headline
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 52px system-ui, -apple-system, sans-serif";
      ctx.fillText("Loved your experience?", W / 2, y);
      y += 68;

      ctx.fillStyle = "#0284c7";
      ctx.font = "700 42px system-ui, -apple-system, sans-serif";
      ctx.fillText("Scan & Rate in 5 Seconds", W / 2, y);
      y += 78;

      // White framed QR container
      const qrBoxSize = 720;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = Math.max(y, 820);
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 40);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrCanvas, qrBoxX + 36, qrBoxY + 36, qrBoxSize - 72, qrBoxSize - 72);
      ctx.imageSmoothingEnabled = true;

      // Bottom footer instructions & short URL
      const footerY = qrBoxY + qrBoxSize + 52;
      ctx.fillStyle = "#475569";
      ctx.font = "600 32px system-ui, -apple-system, sans-serif";
      ctx.fillText("Point your phone camera at the QR code", W / 2, footerY);

      ctx.fillStyle = "#0f766e";
      ctx.font = "bold 30px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(shortUrl, W / 2, footerY + 54);

      triggerDownload(out.toDataURL("image/png"), `${slug}-standee-a5.png`);
    } finally {
      setRendering(false);
    }
  }

  return (
    <LiquidGlass
      radius={32}
      bezel={26}
      depth={44}
      zoom={1.09}
      fringe={0.18}
      blur={0.9}
      className="space-y-4 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Printable Counter / Table QR Standee
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            100% client-side PNG generation (0 Netlify compute credits). Ready
            for your local print shop.
          </p>
        </div>
        <a
          href={`/r/${slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="glass-pill inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-blue-700"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open /r/{slug}
        </a>
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-2xl border border-white/90 bg-white/95 p-4 shadow-sm">
          <QRCodeCanvas value={qrUrl} size={184} level="H" includeMargin />
        </div>

        {/* Hidden high-DPI 1024x1024 canvas for print-ready PNG downloads */}
        <div className="hidden" aria-hidden="true">
          <QRCodeCanvas
            ref={hiResCanvasRef}
            value={qrUrl}
            size={1024}
            level="H"
            includeMargin
          />
        </div>

        <div className="w-full space-y-3">
          <div className="rounded-2xl border border-white/85 bg-white/45 p-3 text-xs backdrop-blur-sm">
            <span className="font-semibold text-slate-600">Public Review URL</span>
            <p className="mt-0.5 break-all font-mono font-bold text-slate-900">
              {qrUrl}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={handleDownloadRawQr}
              className="glass-pill inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-bold text-slate-800 sm:flex-none"
            >
              <Download className="h-4 w-4 text-sky-700" />
              Download Raw QR (1024×1024 PNG)
            </button>
            <button
              type="button"
              disabled={rendering}
              onClick={() => void handleDownloadStandee()}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-xs font-bold text-white shadow-lg shadow-blue-500/25 transition active:scale-[0.97] disabled:opacity-60 sm:flex-none"
            >
              {rendering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download Print-Ready Standee Card (1200×1800 PNG)
            </button>
          </div>
        </div>
      </div>
    </LiquidGlass>
  );
}
