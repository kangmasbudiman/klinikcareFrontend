"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, FileText, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import {
  formatDateOnly,
  formatDateTime,
  formatSchedule,
  notifyTelemedicineChanged,
} from "@/lib/telemedicine";
import telemedicineService from "@/services/telemedicine.service";
import type { Teleconsultation } from "@/types/telemedicine";
import { TeleStatusBadge } from "./tele-status-badge";

/**
 * Periksa bukti transfer konsultasi telemedisin lalu Konfirmasi / Tolak
 * (admin klinik & kasir). Konfirmasi membuat invoice lunas di backend.
 */
export function PaymentReviewDialog({
  consultation,
  onClose,
  onDone,
}: {
  consultation: Teleconsultation | null;
  onClose: () => void;
  onDone: (updated: Teleconsultation) => void;
}) {
  const [proof, setProof] = useState<{ url: string; type: string } | null>(null);
  const [proofError, setProofError] = useState(false);
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [deciding, setDeciding] = useState<"" | "confirm" | "reject">("");

  const c = consultation;

  useEffect(() => {
    setNote("");
    setRejecting(false);
    setProof(null);
    setProofError(false);
    if (!c?.has_proof) return;
    let url: string | null = null;
    let cancelled = false;
    telemedicineService
      .getProof(c.id)
      .then((p) => {
        url = p.url;
        if (cancelled) URL.revokeObjectURL(p.url);
        else setProof(p);
      })
      .catch(() => !cancelled && setProofError(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [c?.id, c?.has_proof]);

  const decidable = c?.status === "awaiting_confirmation";

  const decide = async (kind: "confirm" | "reject") => {
    if (!c) return;
    if (kind === "reject" && !note.trim()) {
      toast.error("Tulis alasan penolakan untuk pasien");
      return;
    }
    setDeciding(kind);
    try {
      const res =
        kind === "confirm"
          ? await telemedicineService.confirmPayment(c.id, note.trim() || undefined)
          : await telemedicineService.rejectPayment(c.id, note.trim());
      toast.success(res.message ?? (kind === "confirm" ? "Pembayaran dikonfirmasi" : "Bukti ditolak"), {
        description:
          kind === "confirm"
            ? `Konsultasi ${c.consult_number} terjadwal. Pasien diberi tahu & bisa mulai chat.`
            : "Pasien diberi tahu dan bisa mengunggah ulang bukti transfer.",
      });
      notifyTelemedicineChanged();
      onDone(res.data);
    } catch (e) {
      toast.error("Gagal memproses pembayaran", { description: getApiErrorMessage(e) });
    } finally {
      setDeciding("");
    }
  };

  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && !deciding && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        {c && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                Pembayaran {c.consult_number}
                <TeleStatusBadge status={c.status} />
              </DialogTitle>
              <DialogDescription>
                {c.patient?.name ?? "-"} · {c.doctor?.name ?? "-"} · {formatSchedule(c.scheduled_at, c.ends_at)}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-2">
              <p>
                Tagihan: <strong className="text-foreground">{formatRupiah(c.fee)}</strong>
              </p>
              <p>
                Pengirim: <strong>{c.payer_name ?? "-"}</strong>
              </p>
              <p>
                Bank pengirim: <strong>{c.payer_bank ?? "-"}</strong>
              </p>
              <p>
                Tanggal transfer: <strong>{formatDateOnly(c.transfer_date)}</strong>
              </p>
              <p>
                Bukti dikirim: <strong>{formatDateTime(c.submitted_at)}</strong>
              </p>
              {c.payment_due_at && decidable && (
                <p>
                  Batas bayar: <strong>{formatDateTime(c.payment_due_at)}</strong>
                </p>
              )}
              {c.payment_confirmed_at && (
                <p className="sm:col-span-2">
                  Dikonfirmasi {formatDateTime(c.payment_confirmed_at)}
                  {c.confirmer ? ` oleh ${c.confirmer.name}` : ""}
                </p>
              )}
              {c.payment_note && <p className="sm:col-span-2">Catatan: {c.payment_note}</p>}
              {c.complaint && (
                <p className="sm:col-span-2 text-muted-foreground">Keluhan: {c.complaint}</p>
              )}
            </div>

            {c.has_proof ? (
              proof ? (
                proof.type === "application/pdf" ? (
                  <div className="space-y-2">
                    <iframe src={proof.url} title="Bukti transfer" className="h-[420px] w-full rounded-lg border" />
                    <Button asChild variant="outline" size="sm">
                      <a href={proof.url} target="_blank" rel="noopener noreferrer">
                        <FileText className="mr-2 h-4 w-4" />
                        Buka PDF di tab baru
                        <ExternalLink className="ml-2 h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                ) : (
                  <a href={proof.url} target="_blank" rel="noopener noreferrer" title="Buka ukuran penuh">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={proof.url}
                      alt="Bukti transfer"
                      className="max-h-[420px] w-full rounded-lg border bg-muted/30 object-contain"
                    />
                  </a>
                )
              ) : proofError ? (
                <p className="rounded-lg bg-destructive/5 p-3 text-sm text-destructive">
                  Gagal memuat bukti transfer.
                </p>
              ) : (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              )
            ) : (
              <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                Pasien belum mengunggah bukti transfer.
              </p>
            )}

            {decidable && (
              <>
                {rejecting ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="tele_reject_reason">Alasan penolakan *</Label>
                    <Textarea
                      id="tele_reject_reason"
                      rows={2}
                      autoFocus
                      placeholder="mis. Dana belum masuk / nominal kurang / bukti tidak terbaca"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Alasan dikirim ke pasien. Pasien bisa mengunggah ulang bukti sebelum batas waktu baru.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Pastikan dana {formatRupiah(c.fee)} sudah masuk ke rekening klinik sebelum mengonfirmasi.
                    Konfirmasi mencatat transaksi lunas (transfer) di laporan pendapatan.
                  </p>
                )}
                <DialogFooter className="gap-2">
                  {rejecting ? (
                    <>
                      <Button variant="ghost" onClick={() => setRejecting(false)} disabled={!!deciding}>
                        Kembali
                      </Button>
                      <Button variant="destructive" onClick={() => decide("reject")} disabled={!!deciding || !note.trim()}>
                        {deciding === "reject" ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <XCircle className="mr-2 h-4 w-4" />
                        )}
                        Tolak Bukti
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        className="text-destructive"
                        onClick={() => setRejecting(true)}
                        disabled={!!deciding}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Tolak
                      </Button>
                      <Button onClick={() => decide("confirm")} disabled={!!deciding}>
                        {deciding === "confirm" ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                        )}
                        Konfirmasi
                      </Button>
                    </>
                  )}
                </DialogFooter>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
