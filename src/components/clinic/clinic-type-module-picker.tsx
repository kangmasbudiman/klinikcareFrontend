"use client";

import { useState } from "react";
import { Check, Lock, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CLINIC_MODULES,
  CLINIC_TYPES,
  type ClinicModule,
  type ClinicType,
} from "@/lib/clinic-modules";

interface Props {
  type: ClinicType;
  modules: ClinicModule[];
  onChange: (type: ClinicType, modules: ClinicModule[]) => void;
  /** Tampilan ringkas untuk form daftar: modul diringkas, bisa dibuka. */
  compact?: boolean;
  /**
   * Mode admin klinik: hanya modul ini yang boleh dinyalakan (isi paket +
   * add-on). Modul lain tampil terkunci.
   */
  entitled?: ClinicModule[];
  /** Nama paket untuk pesan modul terkunci, mis. "Klinik". */
  planLabel?: string;
  /**
   * Mode admin platform: isi paket klinik ini. Modul dicentang di luar
   * daftar ini ditandai "Add-on".
   */
  planModules?: ClinicModule[];
}

/**
 * Pilih jenis klinik (mengisi modul bawaan) lalu sesuaikan modul satu per satu.
 */
export function ClinicTypeModulePicker({
  type,
  modules,
  onChange,
  compact,
  entitled,
  planLabel,
  planModules,
}: Props) {
  const [expanded, setExpanded] = useState(!compact);
  const isLocked = (key: ClinicModule) => !!entitled && !entitled.includes(key);
  const allow = (list: ClinicModule[]) => (entitled ? list.filter((m) => entitled.includes(m)) : list);
  const toggle = (key: ClinicModule) => {
    if (isLocked(key)) return;
    onChange(
      type,
      modules.includes(key) ? modules.filter((m) => m !== key) : [...modules, key],
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium">Jenis klinik</p>
        <div
          className={cn(
            "grid gap-2",
            compact ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3",
          )}
        >
          {CLINIC_TYPES.map((t) => {
            const active = t.key === type;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onChange(t.key, allow([...t.modules]))}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted/60",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  <t.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{t.label}</span>
                  {!compact && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {t.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!expanded ? (
        <div className="rounded-xl border border-dashed p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Modul yang dipakai</p>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Sesuaikan
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CLINIC_MODULES.filter((m) => modules.includes(m.key)).map((m) => (
              <span
                key={m.key}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                <m.icon className="h-3 w-3" />
                {m.label}
                {!m.available && " (segera)"}
              </span>
            ))}
            {modules.length === 0 && (
              <span className="text-xs text-muted-foreground">Belum ada modul tambahan</span>
            )}
          </div>
        </div>
      ) : (
      <div>
        <p className="mb-1 text-sm font-medium">Modul yang dipakai</p>
        <p className="mb-2 text-xs text-muted-foreground">
          {entitled
            ? `Nyalakan modul yang dipakai klinik. Modul bergembok tidak termasuk paket ${planLabel ?? "Anda"}.`
            : planModules
              ? "Centang modul yang aktif. Modul di luar paket otomatis tercatat sebagai add-on."
              : "Sudah diisi sesuai jenis klinik. Menu aplikasi mengikuti pilihan ini dan bisa diubah kapan saja."}
        </p>
        <div className={cn("grid gap-2", compact ? "grid-cols-1 sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3")}>
          {CLINIC_MODULES.map((m) => {
            const locked = isLocked(m.key);
            const on = !locked && modules.includes(m.key);
            const addOn = on && !!planModules && !planModules.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggle(m.key)}
                aria-pressed={on}
                aria-disabled={locked}
                title={locked ? `Tidak termasuk paket ${planLabel ?? ""}`.trim() : undefined}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                  locked
                    ? "cursor-not-allowed border-dashed border-border bg-muted/30 opacity-70"
                    : on
                      ? "border-primary/40 bg-primary/5"
                      : "border-border hover:bg-muted/60",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                    locked
                      ? "border-transparent text-muted-foreground"
                      : on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input",
                  )}
                >
                  {locked ? <Lock className="h-3.5 w-3.5" /> : on && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium leading-tight">
                    <m.icon className="h-4 w-4 text-muted-foreground" />
                    {m.label}
                    {!m.available && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                        Segera hadir
                      </span>
                    )}
                    {addOn && (
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                        Add-on
                      </span>
                    )}
                  </span>
                  {!compact && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {locked ? `Tidak termasuk paket ${planLabel ?? "Anda"} — upgrade untuk memakai.` : m.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {modules.some((k) => !CLINIC_MODULES.find((m) => m.key === k)?.available) && (
          <p className="mt-2 text-xs text-muted-foreground">
            Modul bertanda &quot;Segera hadir&quot; otomatis aktif begitu fiturnya tersedia.
          </p>
        )}
      </div>
      )}
    </div>
  );
}
