import type { BedStatus } from "@/types/inpatient";

/** Warna per status bed, dipakai papan bed & master kamar. */
export const BED_STATUS_STYLES: Record<BedStatus, { chip: string; card: string; dot: string }> = {
  available: {
    chip: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
    card: "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-500/10",
    dot: "bg-emerald-500",
  },
  occupied: {
    chip: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300",
    card: "border-blue-200 bg-blue-50/70 hover:border-blue-400 dark:border-blue-500/30 dark:bg-blue-500/10",
    dot: "bg-blue-500",
  },
  cleaning: {
    chip: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    card: "border-amber-200 bg-amber-50/60 hover:border-amber-400 dark:border-amber-500/30 dark:bg-amber-500/10",
    dot: "bg-amber-500",
  },
  maintenance: {
    chip: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-300",
    card: "border-slate-200 bg-slate-100/70 hover:border-slate-400 dark:border-slate-500/30 dark:bg-slate-500/10",
    dot: "bg-slate-400",
  },
};
