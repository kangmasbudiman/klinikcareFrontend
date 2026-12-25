"use client";

import { useEffect, useState } from "react";
import { PenLine } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import resumeService, { type DoctorSignature } from "@/services/resume.service";
import { SignatureForm } from "./signature-form";

/** Kartu Pengaturan → Tanda tangan elektronik (dokter). */
export function SignatureCard() {
  const [signature, setSignature] = useState<DoctorSignature | null>(null);

  useEffect(() => {
    resumeService.getSignature().then(setSignature).catch(() => {});
  }, []);

  if (!signature) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-brand-soft p-2 text-brand-text">
            <PenLine className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-base">Tanda Tangan Elektronik</CardTitle>
            <CardDescription>
              {signature.configured
                ? "Dipakai untuk menandatangani resume medis. Lupa PIN? Buat PIN baru di sini."
                : "Buat sekali, lalu pakai untuk menandatangani resume medis pasien."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="max-w-xl">
        <SignatureForm key={signature.updated_at ?? "new"} signature={signature} onSaved={setSignature} />
      </CardContent>
    </Card>
  );
}
