import type { TeleconsultationStatus } from "@/types/telemedicine";

/** Peran yang boleh membuka menu Telemedisin & aksinya (cermin routes/api.php). */
export const TELE_VIEW_ROLES = ["super_admin", "admin_klinik", "dokter", "kasir"];
export const TELE_PAYMENT_ROLES = ["super_admin", "admin_klinik", "kasir"];
export const TELE_SESSION_ROLES = ["super_admin", "admin_klinik", "dokter"];
export const TELE_ADMIN_ROLES = ["super_admin", "admin_klinik"];

export const canRole = (roles: string[], role?: string | null) => !!role && roles.includes(role);

export const TELE_STATUS_LABELS: Record<TeleconsultationStatus, string> = {
  pending_payment: "Menunggu pembayaran",
  awaiting_confirmation: "Menunggu konfirmasi",
  rejected: "Bukti ditolak",
  confirmed: "Terjadwal",
  in_progress: "Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  expired: "Kedaluwarsa",
};

export const TELE_STATUS_VARIANT: Record<
  TeleconsultationStatus,
  "warning" | "info" | "success" | "error" | "secondary" | "default" | "outline"
> = {
  pending_payment: "outline",
  awaiting_confirmation: "warning",
  rejected: "error",
  confirmed: "info",
  in_progress: "success",
  completed: "secondary",
  cancelled: "error",
  expired: "secondary",
};

/** Durasi sesi yang diizinkan backend. */
export const TELE_DURATIONS = [10, 15, 20, 30, 45, 60];

/** Ruang video dibuka N menit sebelum jadwal. */
export const VIDEO_OPEN_BEFORE_MINUTES = 10;

/**
 * Jadwal dari backend = jam dinding klinik "Y-m-d H:i:s" tanpa zona waktu.
 * Diurai sebagai waktu lokal browser (klinik & staf berada di zona yang sama).
 */
export function parseClinicTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
}

export function formatScheduleDate(value: string | null | undefined): string {
  const d = parseClinicTime(value);
  return d
    ? d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : "-";
}

export function formatClock(value: string | null | undefined): string {
  const d = parseClinicTime(value);
  return d ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-";
}

/** "Sen, 21 Des 2026 · 09.45–10.00" */
export function formatSchedule(start: string | null | undefined, end?: string | null): string {
  if (!start) return "-";
  return `${formatScheduleDate(start)} · ${formatClock(start)}${end ? `–${formatClock(end)}` : ""}`;
}

/** Timestamp ISO (created_at dsb.) → "21 Des 2026 09.45" */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatDateOnly(value: string | null | undefined): string {
  const d = parseClinicTime(value?.length === 10 ? `${value} 00:00:00` : value);
  return d ? d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";
}

export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Event agar lencana menu ikut diperbarui setelah aksi di halaman. */
export const TELE_REFRESH_EVENT = "telemedicine:refresh";
export function notifyTelemedicineChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TELE_REFRESH_EVENT));
}
