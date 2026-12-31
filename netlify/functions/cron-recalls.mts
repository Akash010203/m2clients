import type { Config } from "@netlify/functions";

// Daily 4:00 AM UTC = 9:30 AM IST
export const config: Config = {
  schedule: "0 4 * * *",
};

export default async function handler() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    ""
  ).replace(/\/$/, "");
  const secret = process.env.CRON_SECRET || "";

  if (!baseUrl || !secret) {
    console.error("[cron-recalls] Missing NEXT_PUBLIC_APP_URL or CRON_SECRET");
    return;
  }

  const res = await fetch(`${baseUrl}/api/cron/run-recalls`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
    },
  });

  const summary = await res.json().catch(() => ({ status: res.status }));
  if (!res.ok) {
    console.error("[cron-recalls] failed:", res.status, JSON.stringify(summary));
    return;
  }
  console.log("[cron-recalls] completed:", JSON.stringify(summary));
}
