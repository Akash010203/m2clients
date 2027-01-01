"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { DcStaffRow } from "@/lib/clinic-os/types";
import { formatClinicInr, getClinicOsLabels } from "@/lib/clinic-os/validation";

function ClinicStaffInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [staff, setStaff] = useState<DcStaffRow[]>([]);
  const [payroll, setPayroll] = useState(0);
  const [specialty, setSpecialty] = useState<"dental" | "vet">(niche === "vet" ? "vet" : "dental");
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"doctor" | "hygienist" | "vet_tech" | "receptionist" | "manager">("doctor");
  const [spec, setSpec] = useState("");
  const [room, setRoom] = useState("");
  const [salary, setSalary] = useState("600000");

  const load = useCallback(async () => {
    const res = await fetch(`/api/clinic-os/staff${qs}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok) {
      setSpecialty(json.specialty);
      setStaff(json.staff ?? []);
      setPayroll(json.annualPayroll ?? 0);
    }
  }, [qs]);

  useEffect(() => {
    void load();
  }, [load]);

  const labels = getClinicOsLabels(specialty);
  const isVet = specialty === "vet";

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/clinic-os/staff${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        role,
        specialization: spec || null,
        default_room: room || null,
        annual_salary: Number(salary) || 0,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setName("");
      setPhone("");
      setSpec("");
      void load();
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{labels.doctorsTab}</h1>
            <p className="text-xs text-slate-600">
              Active annual payroll: <strong>{formatClinicInr(payroll)}</strong> • Rooms, branches &amp; roles
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-md ${
              isVet
                ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                : "bg-gradient-to-b from-sky-500 to-blue-600"
            }`}
          >
            <Plus className="h-4 w-4" /> Add Staff
          </button>
        </div>
      </LiquidGlass>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {staff.map((s) => (
          <LiquidGlass key={s.id} interactive radius={28} className="flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-base font-bold text-slate-900">{s.name}</p>
                <p className="text-xs capitalize text-slate-600">
                  {s.role.replace("_", " ")} • +91 {s.phone}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                {formatClinicInr(s.annual_salary)}/yr
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {s.specialization || "General Practice"}
              {s.default_room ? ` • ${s.default_room}` : ""}
              {s.branch_city ? ` • ${s.branch_city}` : ""}
            </p>
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title={`Add to ${labels.doctorsTab}`}>
        <form onSubmit={add} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Phone *
              <input
                required
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Role
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="doctor">{isVet ? "Veterinarian" : "Dentist"}</option>
                {isVet ? (
                  <option value="vet_tech">Vet Tech</option>
                ) : (
                  <option value="hygienist">Hygienist</option>
                )}
                <option value="receptionist">Receptionist</option>
                <option value="manager">Branch Manager</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Annual Salary (₹)
              <input
                type="number"
                min="0"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Specialization
              <input
                value={spec}
                onChange={(e) => setSpec(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Default {labels.roomLabel}
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder={labels.defaultRooms[0]}
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Staff Member
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicStaffPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicStaffInner />
    </Suspense>
  );
}
