"use client";

import { useState } from "react";
import Image from "next/image";
import { Loader2, Upload } from "lucide-react";

interface CloudinaryLogoUploaderProps {
  clinicId?: string;
  currentUrl: string;
  onUploaded: (secureUrl: string) => void;
}

export function CloudinaryLogoUploader({
  clinicId,
  currentUrl,
  onUploaded,
}: CloudinaryLogoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!clinicId) {
      setError("Save the clinic first to upload a logo directly to Cloudinary.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const signRes = await fetch("/api/upload/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderType: "clinic_logos",
          clinicId,
        }),
      });
      const signed = await signRes.json();
      if (!signRes.ok) {
        setError(signed.error ?? "Failed to sign upload.");
        return;
      }

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", signed.apiKey);
      form.append("timestamp", String(signed.timestamp));
      form.append("signature", signed.signature);
      form.append("folder", signed.folder);
      form.append("transformation", signed.transformation);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`,
        {
          method: "POST",
          body: form,
        }
      );
      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || !uploaded.secure_url) {
        setError(uploaded.error?.message ?? "Cloudinary upload failed.");
        return;
      }

      onUploaded(uploaded.secure_url);
    } catch {
      setError("Network error uploading logo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {currentUrl ? (
          <Image
            src={currentUrl}
            alt="Clinic logo"
            width={48}
            height={48}
            unoptimized={
              !currentUrl.startsWith("https://res.cloudinary.com/")
            }
            className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
            Logo
          </div>
        )}

        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload Logo (Cloudinary)
            </>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploading || !clinicId}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
