"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { FileText, Loader2, Lock } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface OpenedResume {
  resume_number: string;
  clinic_name: string | null;
  patient_name: string | null;
  doctor_name: string;
  visit_date: string | null;
  pdf_url: string;
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const field =
  "h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200";

/** Dibuka pasien dari WhatsApp/email: isi tanggal lahir → lihat PDF. */
export default function PatientResumePage() {
  const { token } = useParams<{ token: string }>();
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resume, setResume] = useState<OpenedResume | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!day || !month || year.length !== 4) return setError("Lengkapi tanggal lahir pasien.");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/public/resumes/open`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ token, birth_date: `${year}-${month}-${day.padStart(2, "0")}` }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok) setResume(json.data);
      else if (res.status === 429) setError("Terlalu banyak percobaan. Coba lagi sebentar.");
      else if (json?.errors?.birth_date) setError("Tanggal lahir tidak valid.");
      else if (json?.errors?.token) setError("Tautan tidak lengkap. Buka lagi dari pesan yang Anda terima.");
      else setError(json?.message || "Resume tidak bisa dibuka. Coba lagi.");
    } catch {
      setError("Tidak bisa terhubung. Periksa internet Anda lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-blue-50 to-white p-5">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl shadow-blue-100">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
          {resume ? <FileText className="h-7 w-7" /> : <Lock className="h-7 w-7" />}
        </div>

        {resume ? (
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-900">Resume medis</h1>
            <p className="mt-1 text-slate-600">{resume.patient_name}</p>
            <dl className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm">
              {[
                ["Klinik", resume.clinic_name],
                ["Dokter", resume.doctor_name],
                [
                  "Tanggal",
                  resume.visit_date &&
                    new Date(resume.visit_date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
                ],
                ["Nomor", resume.resume_number],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-right font-medium text-slate-900">{v || "-"}</dd>
                </div>
              ))}
            </dl>
            <a
              href={`${API_URL}${resume.pdf_url}`}
              className="mt-5 flex h-12 items-center justify-center rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700"
            >
              Buka PDF
            </a>
            <p className="mt-3 text-xs text-slate-500">Dokumen ini berisi data kesehatan. Simpan dan bagikan dengan hati-hati.</p>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h1 className="text-center text-xl font-bold text-slate-900">Buka resume medis</h1>
            <p className="mt-1 text-center text-sm text-slate-600">Masukkan tanggal lahir pasien.</p>
            <div className="mt-5 grid grid-cols-[1fr_1.7fr_1.3fr] gap-2">
              <input
                aria-label="Tanggal"
                placeholder="Tgl"
                inputMode="numeric"
                maxLength={2}
                className={field}
                value={day}
                onChange={(e) => setDay(e.target.value.replace(/\D/g, ""))}
              />
              <select aria-label="Bulan" className={field} value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="">Bulan</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1).padStart(2, "0")}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                aria-label="Tahun"
                placeholder="Tahun"
                inputMode="numeric"
                maxLength={4}
                className={field}
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            {error && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Buka"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
