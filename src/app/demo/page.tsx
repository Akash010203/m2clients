import type { Metadata } from "next";
import { PitchDemoDeck } from "@/components/demo/PitchDemoDeck";

export const metadata: Metadata = {
  title: "Live Pitch Demo — Recall, Zero-OTP Consent & Smart Review OS",
  description:
    "Interactive product walkthrough and ROI calculator for Dental Clinics, Veterinary Clinics, Gyms, and Cafes.",
};

export default function PublicDemoPage() {
  return <PitchDemoDeck />;
}
