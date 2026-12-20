import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Pesan "gagal memuat" + tombol coba lagi, agar error tidak terlihat seperti "data kosong". */
export function LoadErrorBanner({
  message = "Data gagal dimuat. Periksa koneksi lalu coba lagi.",
  onRetry,
  retrying = false,
}: {
  message?: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <span>{message}</span>
      </div>
      <Button size="sm" variant="outline" onClick={onRetry} disabled={retrying}>
        <RotateCw className={`mr-1.5 h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
        Coba lagi
      </Button>
    </div>
  );
}
