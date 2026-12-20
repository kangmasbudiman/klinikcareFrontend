import { Badge } from "@/components/ui/badge";
import { localDateString } from "@/lib/utils";

/**
 * Penanda tanggal untuk data yang bukan dari hari ini (mis. pasien/tagihan
 * yang tertinggal dari kemarin). Tidak menampilkan apa pun untuk hari ini.
 */
export function PastDateBadge({ date }: { date?: string | null }) {
  const day = date?.slice(0, 10);
  if (!day || day === localDateString()) return null;
  const label = new Date(`${day}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
  return (
    <Badge
      variant="outline"
      title="Bukan dari hari ini"
      className="mt-1 w-fit border-amber-300 bg-amber-50 text-[10px] font-normal text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
    >
      {label}
    </Badge>
  );
}
