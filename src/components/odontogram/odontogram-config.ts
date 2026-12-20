import type { OdontogramCondition, ToothSurface } from "@/types/odontogram";

/** Baris peta gigi FDI sesuai sudut pandang dokter (kanan pasien di kiri layar). */
export const PERMANENT_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const PERMANENT_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
export const PRIMARY_UPPER = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
export const PRIMARY_LOWER = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

export const SURFACE_LABEL: Record<ToothSurface, string> = {
  O: "Oklusal/Insisal",
  M: "Mesial",
  D: "Distal",
  B: "Bukal/Labial",
  L: "Lingual/Palatal",
};

export interface ConditionInfo {
  label: string;
  short: string;
  scope: "surface" | "tooth" | "any";
  /** warna isi permukaan / tanda */
  color: string;
}

export const CONDITIONS: Record<OdontogramCondition, ConditionInfo> = {
  sehat: { label: "Sehat / normal", short: "SOU", scope: "any", color: "#ffffff" },
  karies: { label: "Karies", short: "CAR", scope: "surface", color: "#ef4444" },
  tambalan_amalgam: { label: "Tambalan amalgam", short: "AMF", scope: "surface", color: "#475569" },
  tambalan_komposit: { label: "Tambalan komposit/GIC", short: "COF", scope: "surface", color: "#22c55e" },
  sealant: { label: "Sealant", short: "FIS", scope: "surface", color: "#a855f7" },
  fraktur: { label: "Fraktur", short: "CFR", scope: "surface", color: "#f97316" },
  mahkota: { label: "Mahkota (crown)", short: "FMC", scope: "tooth", color: "#eab308" },
  non_vital: { label: "Gigi non-vital", short: "NVT", scope: "tooth", color: "#64748b" },
  perawatan_saluran_akar: { label: "Perawatan saluran akar", short: "RCT", scope: "tooth", color: "#0ea5e9" },
  sisa_akar: { label: "Sisa akar", short: "RRX", scope: "tooth", color: "#b91c1c" },
  perlu_cabut: { label: "Indikasi cabut", short: "EXT", scope: "tooth", color: "#dc2626" },
  hilang: { label: "Hilang / sudah dicabut", short: "MIS", scope: "tooth", color: "#94a3b8" },
  belum_erupsi: { label: "Belum erupsi", short: "UNE", scope: "tooth", color: "#cbd5e1" },
  impaksi: { label: "Impaksi", short: "IPX", scope: "tooth", color: "#7c3aed" },
  implan: { label: "Implan", short: "IMP", scope: "tooth", color: "#0d9488" },
  gigi_tiruan: { label: "Gigi tiruan", short: "PRD", scope: "tooth", color: "#d97706" },
};

export const SURFACE_CONDITIONS = (Object.keys(CONDITIONS) as OdontogramCondition[]).filter(
  (c) => CONDITIONS[c].scope !== "tooth",
);
export const TOOTH_CONDITIONS = (Object.keys(CONDITIONS) as OdontogramCondition[]).filter(
  (c) => CONDITIONS[c].scope !== "surface",
);

export function isUpper(tooth: number) {
  const q = Math.floor(tooth / 10);
  return q === 1 || q === 2 || q === 5 || q === 6;
}

/** Kuadran di sisi kanan pasien (tampil di kiri layar): mesial ada di sisi kanan gigi. */
function isPatientRight(tooth: number) {
  const q = Math.floor(tooth / 10);
  return q === 1 || q === 4 || q === 5 || q === 8;
}

/** Posisi gambar (atas/bawah/kiri/kanan/tengah) → permukaan gigi. */
export function surfaceAt(tooth: number, pos: "top" | "bottom" | "left" | "right" | "center"): ToothSurface {
  if (pos === "center") return "O";
  if (pos === "top") return isUpper(tooth) ? "B" : "L";
  if (pos === "bottom") return isUpper(tooth) ? "L" : "B";
  const mesialOnRight = isPatientRight(tooth);
  if (pos === "right") return mesialOnRight ? "M" : "D";
  return mesialOnRight ? "D" : "M";
}

export function toothLabel(tooth: number) {
  const n = tooth % 10;
  const primary = tooth >= 50;
  const kind =
    n <= 2 ? "insisivus" : n === 3 ? "kaninus" : primary ? "molar" : n <= 5 ? "premolar" : "molar";
  return `Gigi ${tooth} · ${kind}${primary ? " susu" : ""}`;
}
