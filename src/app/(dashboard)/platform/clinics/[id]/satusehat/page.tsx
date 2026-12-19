"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SatuSehatPanel } from "@/components/satusehat/satusehat-panel";
import platformService, { type PlatformClinic } from "@/services/platform.service";

/** Admin platform melihat panel SATUSEHAT satu klinik (lihat saja). */
export default function PlatformClinicSatuSehatPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [clinic, setClinic] = useState<PlatformClinic | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!Number.isInteger(id)) {
      setNotFound(true);
      return;
    }
    platformService
      .getClinic(id)
      .then(setClinic)
      .catch(() => setNotFound(true));
  }, [id]);

  return (
    <div className="space-y-4">
      <Link
        href="/platform/clinics"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke daftar klinik
      </Link>

      {notFound ? (
        <p className="py-16 text-center text-muted-foreground">Klinik tidak ditemukan.</p>
      ) : !clinic ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="outline" className="font-mono">
              {clinic.code}
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <Eye className="h-3.5 w-3.5" />
              Mode lihat saja
            </Badge>
          </div>
          <SatuSehatPanel
            base={`/api/platform/clinics/${clinic.id}/satusehat`}
            readOnly
            title={`SATUSEHAT · ${clinic.name}`}
            description="Status integrasi SATUSEHAT klinik ini: koneksi, kesiapan data, kunjungan terkirim, dan log panggilan API."
          />
        </>
      )}
    </div>
  );
}
