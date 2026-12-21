import { Badge } from "@/components/ui/badge";
import { TELE_STATUS_LABELS, TELE_STATUS_VARIANT } from "@/lib/telemedicine";
import type { TeleconsultationStatus } from "@/types/telemedicine";

export function TeleStatusBadge({
  status,
  className,
}: {
  status: TeleconsultationStatus;
  className?: string;
}) {
  return (
    <Badge variant={TELE_STATUS_VARIANT[status] ?? "secondary"} className={className}>
      {status === "in_progress" && (
        <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
      )}
      {TELE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
