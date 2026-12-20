"use client";

import Link from "next/link";
import { CalendarClock, Sparkles } from "lucide-react";
import type { UserClinic } from "@/types/auth";

/** Mulai diingatkan sekian hari sebelum langganan berbayar berakhir. */
const REMIND_DAYS = 14;

/**
 * Selisih hari kalender dari hari ini ke `endsAt` (YYYY-MM-DD).
 * 0 = hari terakhir (klinik masih bisa dipakai sampai akhir hari itu).
 */
function daysLeft(endsAt: string): number {
  const [y, m, d] = endsAt.slice(0, 10).split("-").map(Number);
  const end = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((end.getTime() - today.getTime()) / 86_400_000));
}

/**
 * Pengingat langganan di atas semua halaman dashboard:
 * - paket Trial: selama masa trial,
 * - paket berbayar: mulai H-14 sebelum berakhir.
 * Admin diarahkan ke halaman Langganan; staf lain diminta menghubungi admin.
 */
export function TrialBanner({
  clinic,
  canManage = false,
}: {
  clinic?: UserClinic | null;
  /** Admin klinik / super admin: tampilkan tautan ke halaman Langganan */
  canManage?: boolean;
}) {
  if (!clinic?.subscription_ends_at) return null;

  if (clinic.subscription_expired) {
    return (
      <div className="mb-6 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200">
        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Langganan klinik sudah berakhir</strong> pada{" "}
          {new Date(clinic.subscription_ends_at).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          . Semua fitur terkunci sampai pembayaran dikonfirmasi. Data klinik tetap aman.
        </span>
      </div>
    );
  }

  const trial = clinic.plan === "trial";
  const left = daysLeft(clinic.subscription_ends_at);
  if (!trial && left > REMIND_DAYS) return null;

  const endLabel = new Date(clinic.subscription_ends_at).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const urgent = left <= 3;
  const when = left === 0 ? "berakhir hari ini" : `tersisa ${left} hari`;
  const Icon = trial ? Sparkles : CalendarClock;

  return (
    <div
      className={`mb-6 flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
        urgent || !trial
          ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
          : "border-primary/20 bg-primary/5 text-foreground"
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0 text-primary" />
        <span>
          {trial ? "Masa trial klinik Anda" : `Langganan paket ${clinic.plan_label ?? clinic.plan}`}{" "}
          <strong>{when}</strong> (sampai {endLabel}).{" "}
          {trial
            ? "Data Anda tetap tersimpan saat berlangganan."
            : "Perpanjang agar aplikasi tidak terkunci."}
        </span>
      </div>
      {canManage ? (
        <Link
          href="/settings/subscription"
          className="shrink-0 font-semibold text-primary hover:underline"
        >
          {trial ? "Berlangganan sekarang →" : "Perpanjang →"}
        </Link>
      ) : (
        <span className="shrink-0 text-xs opacity-80">Hubungi admin klinik Anda</span>
      )}
    </div>
  );
}
