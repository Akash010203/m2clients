import { addDaysIso, diffDaysIso, formatDateIndian, todayIstIso } from "@/lib/templates/presets";
import { formatInr } from "@/lib/gym/validation";
import type { GymSubscriptionStatus } from "@/lib/gym/types";

export function currentMonthStartIso(today = todayIstIso()): string {
  return `${today.slice(0, 7)}-01`;
}

export function formatMemberCode(seq: number): string {
  return `GYM-${String(Math.max(1, seq)).padStart(4, "0")}`;
}

export function formatInvoiceNumber(
  prefix: string,
  todayIso: string,
  seq: number
): string {
  const cleanPrefix = (prefix || "INV").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const year = todayIso.slice(0, 4);
  return `${cleanPrefix || "INV"}-${year}-${String(Math.max(1, seq)).padStart(4, "0")}`;
}

export function computeLiveSubscriptionStatus(params: {
  storedStatus: GymSubscriptionStatus;
  startDate: string;
  endDate: string;
  todayIso: string;
  expiringSoonDays: number;
}): GymSubscriptionStatus {
  const { storedStatus, startDate, endDate, todayIso, expiringSoonDays } = params;
  if (storedStatus === "frozen" || storedStatus === "renewed") {
    return storedStatus;
  }
  if (endDate < todayIso) return "expired";
  if (startDate > todayIso) return "upcoming";
  const daysLeft = diffDaysIso(endDate, todayIso);
  if (daysLeft <= expiringSoonDays) return "expiring";
  return "ongoing";
}

export function parseMaxSeqFromCodes(codes: string[]): number {
  let max = 0;
  for (const code of codes) {
    const match = /(\d+)$/.exec(code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}

export function buildGymWaRawUrl(phone10: string, text: string): string {
  const clean = phone10.replace(/\D/g, "").slice(-10);
  return `https://wa.me/91${clean}?text=${encodeURIComponent(text)}`;
}

export function buildGymRenewalWaUrl(params: {
  phone: string;
  memberName: string;
  gymName: string;
  planName: string;
  endDate: string;
}): string {
  const text = `Hi ${params.memberName}, friendly reminder from ${params.gymName}: your "${params.planName}" membership expires on ${formatDateIndian(params.endDate)}. Renew at the desk or reply here to lock in your spot!`;
  return buildGymWaRawUrl(params.phone, text);
}

export function buildGymInactiveWaUrl(params: {
  phone: string;
  memberName: string;
  gymName: string;
  daysAbsent: number | null;
}): string {
  const gap =
    params.daysAbsent && params.daysAbsent > 0
      ? `It has been ${params.daysAbsent} days since your last workout`
      : "We haven't seen you on the gym floor yet";
  const text = `Hey ${params.memberName}! ${gap} at ${params.gymName}. Hope you're doing well — come back in for a quick session today, our trainers are ready to help!`;
  return buildGymWaRawUrl(params.phone, text);
}

export function buildGymDueWaUrl(params: {
  phone: string;
  memberName: string;
  gymName: string;
  invoiceNumber: string;
  dueAmount: number;
}): string {
  const text = `Hi ${params.memberName}, gentle reminder from ${params.gymName}: balance of ${formatInr(params.dueAmount)} is pending for invoice ${params.invoiceNumber}. You can clear it via UPI or at the front desk. Thank you!`;
  return buildGymWaRawUrl(params.phone, text);
}

export function buildGymEnquiryWaUrl(params: {
  phone: string;
  name: string;
  gymName: string;
}): string {
  const text = `Hi ${params.name}, thank you for enquiring at ${params.gymName}! Would you like to book a free trial workout session this week? Reply with a time that works best for you.`;
  return buildGymWaRawUrl(params.phone, text);
}

export function computeEndDate(startDate: string, durationDays: number): string {
  return addDaysIso(startDate, Math.max(0, durationDays - 1));
}
