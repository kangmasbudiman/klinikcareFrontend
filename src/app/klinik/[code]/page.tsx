"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Copy, MapPin, Phone, Smartphone } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface ClinicInfo {
  code: string | null;
  name: string;
  tagline: string | null;
  logo: string | null;
  address: string | null;
  phone: string | null;
}

/**
 * Halaman yang dibuka QR klinik bila di-scan dengan kamera biasa.
 * Aplikasi pasien Clinexa membaca kode klinik langsung dari tautan ini.
 */
export default function ClinicQrLandingPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) return;
    fetch(`${API_URL}/api/clinic-info`, {
      headers: { Accept: "application/json", "X-Clinic-Code": code },
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const json = await r.json();
        setClinic(json.data);
        setState("ok");
      })
      .catch(() => setState("missing"));
  }, [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-blue-50 to-white p-5">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl shadow-blue-100">
        {state === "loading" && <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}

        {state === "missing" && (
          <>
            <h1 className="text-lg font-semibold text-slate-900">Klinik tidak ditemukan</h1>
            <p className="mt-2 text-sm text-slate-500">
              Kode <b>{code}</b> tidak terdaftar atau klinik sedang tidak aktif. Tanyakan kode yang benar ke petugas
              pendaftaran.
            </p>
          </>
        )}

        {state === "ok" && clinic && (
          <>
            {clinic.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={clinic.logo} alt="" className="mx-auto mb-3 h-16 w-16 rounded-2xl object-contain" />
            ) : (
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
                {clinic.name.charAt(0)}
              </div>
            )}
            <h1 className="text-xl font-bold text-slate-900">{clinic.name}</h1>
            {clinic.tagline && <p className="text-sm text-slate-500">{clinic.tagline}</p>}
            <div className="mt-3 space-y-1 text-sm text-slate-600">
              {clinic.address && (
                <p className="flex items-start justify-center gap-1.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  {clinic.address}
                </p>
              )}
              {clinic.phone && (
                <p className="flex items-center justify-center gap-1.5">
                  <Phone className="h-4 w-4 text-slate-400" />
                  {clinic.phone}
                </p>
              )}
            </div>

            <div className="mt-5 rounded-2xl bg-blue-50 p-4">
              <div className="text-xs text-slate-500">Kode klinik</div>
              <div className="font-mono text-3xl font-bold tracking-[0.25em] text-slate-900">{code}</div>
              <button
                type="button"
                onClick={copy}
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700"
              >
                <Copy className="h-4 w-4" />
                {copied ? "Tersalin" : "Salin kode"}
              </button>
            </div>

            <div className="mt-5 text-left text-sm text-slate-600">
              <p className="mb-2 flex items-center gap-1.5 font-semibold text-slate-900">
                <Smartphone className="h-4 w-4 text-blue-600" />
                Ambil antrean &amp; konsultasi dari HP
              </p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Buka aplikasi pasien <b>Clinexa</b>.</li>
                <li>Di layar <b>Pilih Klinik</b>, ketuk <b>Scan QR</b> atau masukkan kode di atas.</li>
                <li>Masuk atau aktifkan akun dengan No. Rekam Medis Anda.</li>
              </ol>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
