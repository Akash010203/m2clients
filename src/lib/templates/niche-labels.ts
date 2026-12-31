import type { Specialty } from "@/lib/types";

export interface NicheLabels {
  specialtyDisplayName: string;
  personLabel: string;
  personPlaceholder: string;
  itemLabel: string;
  customItemLabel: string;
  customItemPlaceholder: string;
  consentTitleEn: string;
  consentTitleHi: string;
  consentCheckboxLabel: string;
  reviewOnly: boolean;
  ownerLabel: string;
  showTableRef: boolean;
}

export const NICHE_LABELS: Record<Specialty, NicheLabels> = {
  dental: {
    specialtyDisplayName: "Dental Clinic",
    personLabel: "Patient Name",
    personPlaceholder: "e.g., Rajesh Sharma",
    itemLabel: "Treatment / Follow-up",
    customItemLabel: "Custom Treatment Label",
    customItemPlaceholder: "e.g., Bridge Cementation",
    consentTitleEn: "Digital Treatment & Reminder Consent (DPDP 2023)",
    consentTitleHi: "डिजिटल उपचार एवं रिमाइंडर सहमति (DPDP 2023)",
    consentCheckboxLabel: "Needs zero-OTP treatment consent (Counter QR / WA)",
    reviewOnly: false,
    ownerLabel: "Doctor",
    showTableRef: false,
  },
  vet: {
    specialtyDisplayName: "Veterinary Clinic",
    personLabel: "Pet Parent Name",
    personPlaceholder: "e.g., Rajesh Sharma",
    itemLabel: "Treatment / Vaccine",
    customItemLabel: "Custom Vet Care Label",
    customItemPlaceholder: "e.g., Dental Scaling for Bruno",
    consentTitleEn: "Digital Treatment & Reminder Consent (DPDP 2023)",
    consentTitleHi: "डिजिटल उपचार एवं रिमाइंडर सहमति (DPDP 2023)",
    consentCheckboxLabel: "Needs zero-OTP treatment consent (Counter QR / WA)",
    reviewOnly: false,
    ownerLabel: "Doctor",
    showTableRef: false,
  },
  physio: {
    specialtyDisplayName: "Physiotherapy Center",
    personLabel: "Patient Name",
    personPlaceholder: "e.g., Rajesh Sharma",
    itemLabel: "Treatment / Session",
    customItemLabel: "Custom Rehab Label",
    customItemPlaceholder: "e.g., Shoulder Mobility Rehab",
    consentTitleEn: "Digital Treatment & Reminder Consent (DPDP 2023)",
    consentTitleHi: "डिजिटल उपचार एवं रिमाइंडर सहमति (DPDP 2023)",
    consentCheckboxLabel: "Needs zero-OTP treatment consent (Counter QR / WA)",
    reviewOnly: false,
    ownerLabel: "Doctor",
    showTableRef: false,
  },
  gym: {
    specialtyDisplayName: "Gym / Fitness",
    personLabel: "Member Name",
    personPlaceholder: "e.g., Arjun Mehta",
    itemLabel: "Membership Plan",
    customItemLabel: "Custom Plan Label",
    customItemPlaceholder: "e.g., Annual Couple Membership",
    consentTitleEn: "Member Rules & Injury Waiver (DPDP 2023)",
    consentTitleHi: "सदस्य नियम एवं इंजरी वेवर सहमति (DPDP 2023)",
    consentCheckboxLabel: "Needs member rules & injury waiver (Counter QR / WA)",
    reviewOnly: false,
    ownerLabel: "Manager / Trainer",
    showTableRef: false,
  },
  salon: {
    specialtyDisplayName: "Salon / Studio",
    personLabel: "Customer Name",
    personPlaceholder: "e.g., Neha Gupta",
    itemLabel: "Service",
    customItemLabel: "Custom Service Label",
    customItemPlaceholder: "e.g., HydraFacial Sitting",
    consentTitleEn: "Digital Service & Reminder Consent (DPDP 2023)",
    consentTitleHi: "डिजिटल सेवा एवं रिमाइंडर सहमति (DPDP 2023)",
    consentCheckboxLabel: "Needs zero-OTP service consent (Counter QR / WA)",
    reviewOnly: false,
    ownerLabel: "Manager / Stylist",
    showTableRef: false,
  },
  cafe: {
    specialtyDisplayName: "Cafe / Restaurant",
    personLabel: "Guest",
    personPlaceholder: "Optional name",
    itemLabel: "Experience",
    customItemLabel: "Notes",
    customItemPlaceholder: "Optional note",
    consentTitleEn: "Guest Feedback Notice",
    consentTitleHi: "अतिथि फ़ीडबैक सूचना",
    consentCheckboxLabel: "Optional consent",
    reviewOnly: true,
    ownerLabel: "Manager",
    showTableRef: true,
  },
};

export function getNicheLabels(specialty: Specialty): NicheLabels {
  return NICHE_LABELS[specialty] ?? NICHE_LABELS.dental;
}
