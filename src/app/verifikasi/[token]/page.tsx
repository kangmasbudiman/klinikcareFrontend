"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, BadgeCheck, CircleX, History } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Verification {
  result: "valid" | "superseded" | "altered";
  resume_number: string;
  version: number;
  type: "rawat_jalan" | "rawat_inap";
  clinic_name: string | null;
  doctor_name: string;
  sip_number: string;
  signed_at: string;
  patient_initials: string;
}

const RESULT = {
  valid: {
    icon: BadgeCheck,
    tone: "bg-emerald-600",
    title: "Dokumen asli",
    text: "Resume medis ini tercatat di Clinexa dan isinya tidak berubah sejak ditandatangani.",
  },
  superseded: {
    icon: History,
    tone: "bg-amber-500",
    title: "Sudah ada versi baru",
    text: "Dokumen ini asli, tetapi sudah diganti dokter dengan versi yang lebih baru.",
  },
  altered: {
    icon: AlertTriangle,
    tone: "bg-red-600",
    title: "Dokumen tidak valid",
    text: "Data dokumen ini berubah setelah ditandatangani. Hubungi klinik penerbit.",
  },
};

/** Dibuka dari QR di resume medis: cek keaslian tanpa menampilkan isi medis. */
export default function VerifyDocumentPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<Verification | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");

  useEffect(() => {
    fetch(`${API_URL}/api/public/resumes/verify/${encodeURIComponent(token)}`, { headers: { Accept: "application/json" } })
      .then(async (r) => {
        if (r.status === 404) return setState("missing");
        if (!r.ok) return setState("error");
        setData((await r.json()).data);
        setState("ok");
      })
      .catch(() => setState("error"));
  }, [token]);

  const view = data ? RESULT[data.result] : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-blue-50 to-white p-5">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl shadow-blue-100">
        {state === "loading" && <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />}

        {(state === "missing" || state === "error") && (
          <>
            <CircleX className="mx-auto mb-3 h-14 w-14 text-red-600" />
            <h1 className="text-xl font-bold text-slate-900">
              {state === "missing" ? "Dokumen tidak ditemukan" : "Belum bisa diperiksa"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {state === "missing"
                ? "Kode ini tidak tercatat di Clinexa. Pastikan ke klinik penerbit sebelum memakai dokumennya."
                : "Terjadi gangguan koneksi. Muat ulang halaman ini."}
            </p>
          </>
        )}

        {state === "ok" && data && view && (
          <>
            <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-white ${view.tone}`}>
              <view.icon className="h-9 w-9" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">{view.title}</h1>
            <p className="mt-2 text-sm text-slate-600">{view.text}</p>
            <dl className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm">
              {[
                ["Dokumen", `Resume medis ${data.type === "rawat_inap" ? "rawat inap" : "rawat jalan"}`],
                ["Nomor", `${data.resume_number}${data.version > 1 ? ` (versi ${data.version})` : ""}`],
                ["Klinik", data.clinic_name],
                ["Dokter", data.doctor_name],
                ["SIP", data.sip_number],
                [
                  "Ditandatangani",
                  new Date(data.signed_at).toLocaleString("id-ID", {
                    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
                  }),
                ],
                ["Pasien", data.patient_initials],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="shrink-0 text-slate-500">{k}</dt>
                  <dd className="text-right font-medium text-slate-900">{v || "-"}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-slate-500">Cocokkan nomor, dokter, dan inisial pasien dengan dokumen di tangan Anda.</p>
          </>
        )}
      </div>
    </main>
  );
}
