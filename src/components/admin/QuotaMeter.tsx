"use client";

interface QuotaMeterProps {
  used: number;
  cap: number;
}

export function QuotaMeter({ used, cap }: QuotaMeterProps) {
  const safeCap = Math.max(1, cap);
  const pct = Math.min(100, Math.round((used / safeCap) * 100));

  const barColor =
    pct >= 95
      ? "bg-red-600"
      : pct >= 80
        ? "bg-amber-500"
        : "bg-emerald-600";

  const textColor =
    pct >= 95
      ? "text-red-700"
      : pct >= 80
        ? "text-amber-700"
        : "text-emerald-700";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-600">Monthly Fast2SMS Quota</span>
        <span className={textColor}>
          {used.toLocaleString("en-IN")} / {safeCap.toLocaleString("en-IN")} (
          {pct}%)
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
