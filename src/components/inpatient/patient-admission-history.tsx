"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BedDouble, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/providers/auth-provider";
import { activeModules } from "@/lib/clinic-modules";
import { formatCurrency } from "@/lib/utils";
import inpatientService from "@/services/inpatient.service";
import { DISCHARGE_TYPE_LABELS, type Admission } from "@/types/inpatient";
import { daysSince, formatDateTime } from "./utils";

const STATUS: Record<Admission["status"], { label: string; className: string }> = {
  active: { label: "Dirawat", className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  discharged: { label: "Pulang", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  cancelled: { label: "Dibatalkan", className: "bg-muted text-muted-foreground" },
};

/**
 * Riwayat rawat inap pasien (detail pasien). Tidak tampil bila modul rawat
 * inap mati atau pasien belum pernah dirawat.
 */
export function PatientAdmissionHistory({ patientId }: { patientId: number }) {
  const { user } = useAuth();
  const enabled = activeModules(user).includes("rawat_inap");
  const [admissions, setAdmissions] = useState<Admission[]>([]);

  useEffect(() => {
    if (!enabled || !patientId) return;
    inpatientService
      .getAdmissions({ status: "all", patient_id: patientId, per_page: 50 })
      .then((r) => setAdmissions(r.data))
      .catch(() => setAdmissions([]));
  }, [enabled, patientId]);

  if (!enabled || admissions.length === 0) return null;

  return (
    <Card className="mt-6">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BedDouble className="h-5 w-5" />
            Riwayat Rawat Inap
          </CardTitle>
          <Badge variant="secondary">{admissions.length} kali dirawat</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {admissions.map((a) => {
          const status = STATUS[a.status];
          const nights = daysSince(a.admitted_at, a.discharged_at);
          return (
            <Link
              key={a.id}
              href={`/inpatient/${a.id}`}
              className="flex items-center gap-4 rounded-xl border p-4 transition-colors hover:bg-muted/50"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BedDouble className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{a.admission_number}</span>
                  <Badge className={status.className} variant="secondary">
                    {status.label}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatDateTime(a.admitted_at)}
                  {a.discharged_at ? ` – ${formatDateTime(a.discharged_at)}` : " – sekarang"}
                  {a.status !== "cancelled" && ` · ${nights} malam`}
                </p>
                <p className="truncate text-sm">
                  {a.discharge_diagnosis || a.admission_diagnosis}
                  <span className="text-muted-foreground">
                    {" "}
                    · DPJP {a.doctor?.name ?? "-"}
                    {a.discharge_type && ` · ${DISCHARGE_TYPE_LABELS[a.discharge_type]}`}
                  </span>
                </p>
              </div>
              {a.invoice && (
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold">{formatCurrency(Number(a.invoice.total_amount))}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.invoice.payment_status === "paid" ? "Lunas" : "Belum bayar"}
                  </p>
                </div>
              )}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
