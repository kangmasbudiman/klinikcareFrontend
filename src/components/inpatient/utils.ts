/** Selisih hari kalender (malam) dari tanggal masuk sampai sekarang/tanggal tertentu. */
export function daysSince(date: string, until?: string | null) {
  const start = new Date(date);
  const end = until ? new Date(until) : new Date();
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000));
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
