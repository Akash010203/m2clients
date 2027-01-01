import type { Metadata } from "next";
import { PitchDemoDeck, type PitchNiche } from "@/components/demo/PitchDemoDeck";

export const metadata: Metadata = {
  title: "Live Pitch Demo — Recall, Zero-OTP Consent & Smart Review OS",
  description:
    "Interactive product walkthrough and ROI calculator for Dental, Veterinary, Physiotherapy, Gym, Salon, and Cafe businesses.",
};

const VALID_NICHES = new Set<PitchNiche>([
  "dental",
  "vet",
  "physio",
  "gym",
  "salon",
  "cafe",
]);

export default async function PublicDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ niche?: string }>;
}) {
  const sp = await searchParams;
  const raw = (sp.niche ?? "").toLowerCase() as PitchNiche;
  const initialNiche: PitchNiche = VALID_NICHES.has(raw) ? raw : "dental";
  return <PitchDemoDeck initialNiche={initialNiche} />;
}
