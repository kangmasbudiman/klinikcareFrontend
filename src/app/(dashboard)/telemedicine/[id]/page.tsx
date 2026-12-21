"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  Pill,
  PlayCircle,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LoadErrorBanner } from "@/components/shared/load-error-banner";
import { ChatPanel } from "@/components/telemedicine/chat-panel";
import { CompleteConsultationDialog } from "@/components/telemedicine/complete-consultation-dialog";
import { PaymentReviewDialog } from "@/components/telemedicine/payment-review-dialog";
import { TeleStatusBadge } from "@/components/telemedicine/tele-status-badge";
import { VideoPanel } from "@/components/telemedicine/video-panel";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import {
  TELE_PAYMENT_ROLES,
  TELE_SESSION_ROLES,
  canRole,
  formatDateOnly,
  formatDateTime,
  formatSchedule,
  notifyTelemedicineChanged,
} from "@/lib/telemedicine";
import { useAuth } from "@/providers/auth-provider";
import { useConfirm } from "@/providers/confirm-provider";
import telemedicineService from "@/services/telemedicine.service";
import type { Teleconsultation, TeleMessagesMeta } from "@/types/telemedicine";

const CANCELLABLE = ["pending_payment", "awaiting_confirmation", "rejected", "confirmed", "in_progress"];

export default function TeleconsultationRoomPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user } = useAuth();
  const confirm = useConfirm();
  const canSession = canRole(TELE_SESSION_ROLES, user?.role);
  const canPay = canRole(TELE_PAYMENT_ROLES, user?.role);

  const [c, setC] = useState<Teleconsultation | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        setC(await telemedicineService.getConsultation(id));
        setLoadError(null);
      } catch (e) {
        if (!silent) setLoadError(getApiErrorMessage(e, "Konsultasi gagal dimuat."));
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    load();
  }, [load]);

  // Status/ruang video berubah (pasien batal, waktu video tiba) → muat ulang detail
  const cRef = useRef(c);
  useEffect(() => {
    cRef.current = c;
  }, [c]);
  const handleMeta = useCallback(
    (meta: TeleMessagesMeta) => {
      const cur = cRef.current;
      if (cur && (meta.status !== cur.status || meta.can_join_video !== cur.can_join_video)) {
        load(true);
      }
    },
    [load],
  );

  const startSession = async () => {
    if (!c) return;
    setStarting(true);
    try {
      const res = await telemedicineService.start(c.id);
      setC(res.data);
      toast.success("Konsultasi dimulai", { description: "Pasien diberi tahu. Ruang video terbuka." });
      notifyTelemedicineChanged();
    } catch (e) {
      toast.error("Gagal memulai konsultasi", { description: getApiErrorMessage(e) });
    } finally {
      setStarting(false);
    }
  };

  const openComplete = async () => {
    if (!c) return;
    if (c.status === "confirmed") {
      const ok = await confirm({
        title: "Selesaikan tanpa memulai sesi?",
        description: "Konsultasi belum dimulai. Anda tetap bisa menyelesaikan dan menulis catatan dokter.",
        confirmText: "Lanjutkan",
      });
      if (!ok) return;
    }
    setCompleteOpen(true);
  };

  const submitCancel = async () => {
    if (!c) return;
    if (!cancelReason.trim()) {
      toast.error("Tulis alasan pembatalan untuk pasien");
      return;
    }
    setCancelling(true);
    try {
      const res = await telemedicineService.cancel(c.id, cancelReason.trim());
      setC(res.data);
      setCancelOpen(false);
      setCancelReason("");
      toast.success("Konsultasi dibatalkan", { description: "Pasien diberi tahu beserta alasannya." });
      notifyTelemedicineChanged();
    } catch (e) {
      toast.error("Gagal membatalkan", { description: getApiErrorMessage(e) });
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!c) {
    return (
      <div className="space-y-4">
        <BackLink />
        <LoadErrorBanner message={loadError ?? "Konsultasi tidak ditemukan."} onRetry={() => load()} />
      </div>
    );
  }

  const p = c.patient;
  const active = c.status === "confirmed" || c.status === "in_progress";
  const record = c.medical_record;
  const prescriptionItems = record?.prescriptions?.flatMap((rx) => rx.items ?? []) ?? [];
  // Riwayat chat tetap bisa dibaca setelah selesai/dibatalkan (bila sempat terbuka)
  const showRoom =
    canSession && (active || c.status === "completed" || (c.status === "cancelled" && !!c.payment_confirmed_at));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <BackLink />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold md:text-3xl">{p?.name ?? "Pasien"}</h1>
              <TeleStatusBadge status={c.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              <span className="font-mono">{c.consult_number}</span> · {formatSchedule(c.scheduled_at, c.ends_at)} ·{" "}
              {c.doctor?.name}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canPay && c.status === "awaiting_confirmation" && (
              <Button onClick={() => setReviewOpen(true)}>
                <Wallet className="mr-2 h-4 w-4" />
                Periksa Pembayaran
              </Button>
            )}
            {canSession && c.status === "confirmed" && (
              <Button onClick={startSession} disabled={starting}>
                {starting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />}
                Mulai Konsultasi
              </Button>
            )}
            {canSession && active && (
              <Button
                variant={c.status === "in_progress" ? "default" : "outline"}
                onClick={openComplete}
              >
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Selesaikan
              </Button>
            )}
            {canSession && CANCELLABLE.includes(c.status) && (
              <Button variant="outline" className="text-destructive" onClick={() => setCancelOpen(true)}>
                <XCircle className="mr-2 h-4 w-4" />
                Batalkan
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Kolom info */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="h-5 w-5 text-primary" />
                Pasien
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow label="No. RM" value={<span className="font-mono">{p?.medical_record_number ?? "-"}</span>} />
              <InfoRow
                label="Umur / JK"
                value={`${p?.age != null ? `${p.age} th` : "-"} · ${p?.gender_label ?? "-"}`}
              />
              <InfoRow label="Telepon" value={p?.phone ?? "-"} />
              <div>
                <p className="text-xs text-muted-foreground">Alergi</p>
                {p?.allergies ? (
                  <p className="mt-0.5 flex items-start gap-1.5 rounded-md bg-red-50 px-2 py-1 font-medium text-red-700 dark:bg-red-950 dark:text-red-400">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {p.allergies}
                  </p>
                ) : (
                  <p className="mt-0.5">Tidak ada catatan alergi</p>
                )}
              </div>
              {p?.medical_notes && <InfoRow label="Catatan medis" value={p.medical_notes} />}
              <div>
                <p className="text-xs text-muted-foreground">Keluhan saat booking</p>
                <p className="mt-0.5 whitespace-pre-wrap rounded-md bg-muted/50 px-2 py-1.5">{c.complaint || "-"}</p>
              </div>
              {p && (
                <Button variant="link" size="sm" className="h-auto px-0" asChild>
                  <Link href={`/patients/${p.id}`}>
                    Riwayat rekam medis pasien
                    <ExternalLink className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarClock className="h-5 w-5 text-primary" />
                Jadwal & Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow label="Jadwal" value={formatSchedule(c.scheduled_at, c.ends_at)} />
              <InfoRow label="Durasi" value={`${c.duration_minutes} menit`} />
              <InfoRow label="Dokter" value={`${c.doctor?.name ?? "-"}${c.department ? ` · ${c.department.name}` : ""}`} />
              <InfoRow label="Biaya" value={<strong>{formatRupiah(c.fee)}</strong>} />
              {c.payer_name && <InfoRow label="Transfer dari" value={`${c.payer_name} · ${c.payer_bank ?? "-"}`} />}
              {c.payment_confirmed_at && (
                <InfoRow
                  label="Lunas"
                  value={`${formatDateTime(c.payment_confirmed_at)}${c.confirmer ? ` · ${c.confirmer.name}` : ""}`}
                />
              )}
              {c.started_at && <InfoRow label="Dimulai" value={formatDateTime(c.started_at)} />}
              {c.ended_at && <InfoRow label="Berakhir" value={formatDateTime(c.ended_at)} />}
              {c.status === "rejected" && c.payment_note && (
                <InfoRow label="Alasan penolakan" value={c.payment_note} />
              )}
              {c.status === "cancelled" && c.cancel_reason && (
                <p className="rounded-md bg-destructive/5 px-2 py-1.5 text-destructive">
                  Dibatalkan: {c.cancel_reason}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Kolom ruang konsultasi */}
        <div className="space-y-6 lg:col-span-2">
          {c.status === "completed" && (
            <Card className="border-emerald-200 dark:border-emerald-900">
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-lg">
                  <span className="flex items-center gap-2">
                    <ClipboardList className="h-5 w-5 text-emerald-600" />
                    Catatan Dokter
                  </span>
                  {record && (
                    <Badge variant="success" className="font-mono">
                      {record.record_number}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {record ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <SoapBlock letter="S" color="bg-blue-500" text={record.soap_subjective} />
                      <SoapBlock letter="O" color="bg-green-500" text={record.soap_objective} />
                      <SoapBlock letter="A" color="bg-amber-500" text={record.soap_assessment} />
                      <SoapBlock letter="P" color="bg-purple-500" text={record.soap_plan} />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <InfoRow label="Diagnosis" value={record.diagnosis || "-"} />
                      <InfoRow label="Kontrol" value={record.follow_up_date ? formatDateOnly(record.follow_up_date.slice(0, 10)) : "-"} />
                    </div>
                    {record.recommendations && <InfoRow label="Saran" value={record.recommendations} />}
                    {prescriptionItems.length > 0 && (
                      <div>
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Pill className="h-3.5 w-3.5" />
                          Resep ({record.prescriptions?.[0]?.status_label ?? "dikirim ke farmasi"})
                        </p>
                        <ul className="divide-y rounded-lg border">
                          {prescriptionItems.map((it) => (
                            <li key={it.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                              <span className="font-medium">{it.medicine_name}</span>
                              <span className="text-muted-foreground">
                                {[it.dosage, it.frequency, it.duration, `${it.quantity} pcs`, it.instructions]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/patients/${c.patient_id}`}>
                        Lihat di rekam medis pasien
                        <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </>
                ) : (
                  <p className="text-muted-foreground">Rekam medis tersimpan.</p>
                )}
              </CardContent>
            </Card>
          )}

          {showRoom ? (
            // Layar lebar: video & chat berdampingan agar dokter bisa mengetik sambil video call
            <div className={active ? "grid gap-6 2xl:grid-cols-5" : ""}>
              {active && (
                <VideoPanel
                  consultationId={c.id}
                  canJoinVideo={c.can_join_video}
                  scheduledAt={c.scheduled_at}
                  durationMinutes={c.duration_minutes}
                  status={c.status}
                  className="2xl:col-span-3 2xl:h-[640px]"
                />
              )}
              <ChatPanel
                consultationId={c.id}
                canChat={c.can_chat}
                onMeta={handleMeta}
                className={active ? "h-[560px] 2xl:col-span-2 2xl:h-[640px]" : "h-[560px]"}
              />
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {!canSession
                  ? "Chat & video hanya untuk dokter dan admin klinik."
                  : c.status === "awaiting_confirmation" || c.status === "pending_payment" || c.status === "rejected"
                    ? "Chat & video terbuka setelah pembayaran dikonfirmasi."
                    : "Konsultasi ini sudah tidak aktif."}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {canSession && active && (
        <CompleteConsultationDialog
          consultation={c}
          open={completeOpen}
          onOpenChange={setCompleteOpen}
          onCompleted={() => load(true)}
        />
      )}

      <PaymentReviewDialog
        consultation={reviewOpen ? c : null}
        onClose={() => setReviewOpen(false)}
        onDone={() => {
          setReviewOpen(false);
          load(true);
        }}
      />

      <Dialog open={cancelOpen} onOpenChange={(o) => !cancelling && setCancelOpen(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Batalkan konsultasi?</DialogTitle>
            <DialogDescription>
              {c.consult_number} · {p?.name}. Pasien menerima notifikasi beserta alasan pembatalan.
              {c.payment_confirmed_at && " Pengembalian dana diproses manual oleh klinik."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="tele_cancel_reason">Alasan pembatalan *</Label>
            <Textarea
              id="tele_cancel_reason"
              rows={3}
              autoFocus
              placeholder="mis. Dokter berhalangan, silakan booking ulang di jadwal lain."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              maxLength={500}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              Kembali
            </Button>
            <Button variant="destructive" onClick={submitCancel} disabled={cancelling || !cancelReason.trim()}>
              {cancelling ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
              Batalkan Konsultasi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackLink() {
  return (
    <Button variant="ghost" size="sm" className="-ml-2" asChild>
      <Link href="/telemedicine">
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Daftar konsultasi
      </Link>
    </Button>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-0.5 whitespace-pre-wrap">{value}</div>
    </div>
  );
}

function SoapBlock({ letter, color, text }: { letter: string; color: string; text: string | null }) {
  return (
    <div className="rounded-lg border p-3">
      <span className={`mb-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold text-white ${color}`}>
        {letter}
      </span>
      <p className="whitespace-pre-wrap">{text || "-"}</p>
    </div>
  );
}
