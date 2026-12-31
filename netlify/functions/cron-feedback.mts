import type { Config } from "@netlify/functions";

// Every 30 minutes
export const config: Config = {
  schedule: "*/30 * * * *",
};

export default async function handler() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    ""
  ).replace(/\/$/, "");
  const secret = process.env.CRON_SECRET || "";

  if (!baseUrl || !secret) {
    console.error("[cron-feedback] Missing NEXT_PUBLIC_APP_URL or CRON_SECRET");
    return;
  }

  const res = await fetch(`${baseUrl}/api/cron/run-feedback`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
    },
  });

  const summary = await res.json().catch(() => ({ status: res.status }));
  if (!res.ok) {
    console.error("[cron-feedback] failed:", res.status, JSON.stringify(summary));
    return;
  }
  console.log("[cron-feedback] completed:", JSON.stringify(summary));
}
