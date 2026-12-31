import type { Config } from "@netlify/functions";

// Sunday 3:30 AM UTC = Sunday 9:00 AM IST
export const config: Config = {
  schedule: "30 3 * * 0",
};

export default async function handler() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    ""
  ).replace(/\/$/, "");
  const secret = process.env.CRON_SECRET || "";

  if (!baseUrl || !secret) {
    console.error(
      "[cron-weekly-digest] Missing NEXT_PUBLIC_APP_URL or CRON_SECRET"
    );
    return;
  }

  const res = await fetch(`${baseUrl}/api/cron/weekly-digest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: "application/json",
    },
  });

  const summary = await res.json().catch(() => ({ status: res.status }));
  if (!res.ok) {
    console.error(
      "[cron-weekly-digest] failed:",
      res.status,
      JSON.stringify(summary)
    );
    return;
  }
  console.log("[cron-weekly-digest] completed:", JSON.stringify(summary));
}
