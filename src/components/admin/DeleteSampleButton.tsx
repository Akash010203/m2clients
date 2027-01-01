"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

export function DeleteSampleButton({
  clinicId,
  clinicName,
}: {
  clinicId: string;
  clinicName: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/clinics/${clinicId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error ?? "Failed to delete sample business.");
        setConfirming(false);
        return;
      }
      router.refresh();
    } catch {
      alert("Network error deleting sample business.");
      setConfirming(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={deleting}
      onClick={handleDelete}
      onBlur={() => setConfirming(false)}
      aria-label={`Delete sample ${clinicName}`}
      className={
        confirming
          ? "inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-rose-600 px-3.5 text-xs font-bold text-white shadow-sm"
          : "glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 text-xs font-bold text-rose-700"
      }
    >
      {deleting ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Trash2 className="h-3.5 w-3.5" />
      )}
      {confirming ? "Confirm Delete" : "Delete"}
    </button>
  );
}
