/**
 * Nomor loket/ruangan disimpan per perangkat, supaya petugas tidak perlu
 * mengetiknya setiap kali memanggil antrian.
 */
const KEY = "clinexa:counter-number";

export function getCounterNumber(): number {
  if (typeof window === "undefined") return 1;
  const n = parseInt(localStorage.getItem(KEY) || "", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function setCounterNumber(n: number): void {
  if (typeof window === "undefined" || !Number.isFinite(n) || n < 1) return;
  localStorage.setItem(KEY, String(Math.floor(n)));
}
