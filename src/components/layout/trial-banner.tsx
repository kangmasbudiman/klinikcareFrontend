"use client";

import { Sparkles } from "lucide-react";
import type { UserClinic } from "@/types/auth";

/**
 * Selisih hari kalender dari hari ini ke `endsAt` (YYYY-MM-DD).
 * 0 = hari terakhir trial (klinik masih bisa dipakai sampai akhir hari itu).
 */
function daysLeft(endsAt: string): number {
  const [y, m, d] = endsAt.slice(0, 10).split("-").map(Number);
  const end = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((end.getTime() - today.getTime()) / 86_400_000));
}

/**
 * Pengingat masa trial untuk klinik yang mendaftar sendiri. Muncul di atas
 * semua halaman dashboard selama paket klinik masih trial.
 */
export function TrialBanner({ clinic }: { clinic?: UserClinic | null }) {
  if (!clinic || clinic.plan !== "trial" || !clinic.subscription_ends_at) {
    return null;
  }
  const left = daysLeft(clinic.subscription_ends_at);
  const endLabel = new Date(clinic.subscription_ends_at).toLocaleDateString(
    "id-ID",
    { day: "numeric", month: "long", year: "numeric" },
  );
  const urgent = left <= 3;
  const contact = process.env.NEXT_PUBLIC_SALES_WHATSAPP;

  return (
    <div
      className={`mb-6 flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
        urgent
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-primary/20 bg-primary/5 text-foreground"
      }`}
    >
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        <span>
          Masa trial klinik Anda{" "}
          <strong>
            {left === 0 ? "berakhir hari ini" : `tersisa ${left} hari`}
          </strong>{" "}
          (sampai {endLabel}). Data Anda tetap tersimpan saat berlangganan.
        </span>
      </div>
      {contact && (
        <a
          href={`https://wa.me/${contact}?text=${encodeURIComponent(
            `Halo, saya ingin berlangganan Clinexa untuk klinik ${clinic.name} (kode ${clinic.code}).`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 font-semibold text-primary hover:underline"
        >
          Berlangganan sekarang →
        </a>
      )}
    </div>
  );
}
