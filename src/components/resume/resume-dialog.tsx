"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, FileText, Loader2, Mail, MessageCircle, PenLine, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiMessage } from "@/services/inpatient.service";
import resumeService, {
  type ResumeContext,
  type ResumeFields,
  type ResumeShare,
  type ResumeSource,
} from "@/services/resume.service";
import { SignatureForm } from "./signature-form";

const CHANNEL = { email: "Email", whatsapp: "WhatsApp", link: "Tautan disalin" };

const when = (v: string) =>
  new Date(v).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function pickFields(c: ResumeFields): ResumeFields {
  const { anamnesis, findings, treatment, condition, advice, follow_up_date } = c;
  return { anamnesis, findings, treatment, condition, advice, follow_up_date };
}

/** Susun → tanda tangan → kirim resume medis, dalam satu jendela. */
export function ResumeDialog({
  source,
  open,
  onOpenChange,
}: {
  source: ResumeSource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [ctx, setCtx] = useState<ResumeContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ResumeFields | null>(null);
  const [editing, setEditing] = useState(false);
  const [setupSignature, setSetupSignature] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const key = JSON.stringify(source);

  const apply = useCallback((c: ResumeContext) => {
    setCtx(c);
    setFields(pickFields(c.signed_content ?? c.draft));
    setEditing(!c.resume);
    setEmail(c.patient.email ?? "");
    setPhone(c.patient.phone ?? "");
    setPin("");
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setCtx(null);
    setError(null);
    setSetupSignature(false);
    resumeService
      .context(JSON.parse(key) as ResumeSource)
      .then((c) => alive && apply(c))
      .catch((e) => alive && setError(apiMessage(e, "Gagal memuat resume medis")));
    return () => {
      alive = false;
    };
  }, [open, key, apply]);

  const sign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ctx || !fields) return;
    if (!ctx.signature.configured) return setSetupSignature(true);
    if (!/^\d{6}$/.test(pin)) return toast.error("Masukkan PIN 6 angka");
    setBusy("sign");
    try {
      apply(await resumeService.sign(source, fields, pin));
      toast.success("Resume medis ditandatangani");
    } catch (err) {
      setPin("");
      toast.error(apiMessage(err, "Gagal menandatangani resume"));
    } finally {
      setBusy(null);
    }
  };

  const openPdf = async (id: number) => {
    // Jendela dibuka dulu agar tidak dianggap popup oleh peramban
    const win = window.open("", "_blank");
    setBusy("pdf");
    try {
      const url = await resumeService.pdfUrl(id);
      if (win) win.location.href = url;
      else window.location.href = url;
    } catch (err) {
      win?.close();
      toast.error(apiMessage(err, "Gagal membuka PDF"));
    } finally {
      setBusy(null);
    }
  };

  const share = async (channel: ResumeShare["channel"]) => {
    if (!ctx?.resume) return;
    const win = channel === "whatsapp" ? window.open("", "_blank") : null;
    setBusy(channel);
    try {
      const res = await resumeService.share(ctx.resume.id, { channel, email, phone });
      setCtx({ ...ctx, shares: res.data.shares });
      if (channel === "whatsapp" && res.data.whatsapp_url) {
        if (win) win.location.href = res.data.whatsapp_url;
        else window.location.href = res.data.whatsapp_url;
      } else if (channel === "link") {
        await navigator.clipboard.writeText(res.data.url).then(
          () => toast.success("Tautan disalin"),
          () => window.prompt("Salin tautan ini:", res.data.url),
        );
      } else {
        toast.success(res.message ?? "Terkirim");
      }
    } catch (err) {
      win?.close();
      toast.error(apiMessage(err, "Gagal mengirim resume"));
    } finally {
      setBusy(null);
    }
  };

  const area = (name: keyof ResumeFields, label: string, rows = 2) => (
    <div className="space-y-1.5">
      <Label htmlFor={`resume-${name}`}>{label}</Label>
      <Textarea
        id={`resume-${name}`}
        rows={rows}
        value={fields?.[name] ?? ""}
        onChange={(e) => fields && setFields({ ...fields, [name]: e.target.value })}
      />
    </div>
  );

  const inpatient = "admission_id" in source;
  const resume = ctx?.resume;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{setupSignature ? "Atur tanda tangan Anda" : "Resume Medis"}</DialogTitle>
          <DialogDescription>
            {setupSignature
              ? "Cukup sekali. Setelah ini Anda hanya perlu PIN untuk menandatangani."
              : ctx
                ? `${ctx.draft.patient.name ?? "-"} · ${ctx.draft.patient.medical_record_number ?? "-"} · ${ctx.draft.visit.unit ?? "-"}`
                : "Memuat data kunjungan"}
          </DialogDescription>
        </DialogHeader>

        {error && <p className="py-8 text-center text-sm text-destructive">{error}</p>}
        {!ctx && !error && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {ctx && setupSignature && (
          <SignatureForm
            signature={ctx.signature}
            onCancel={() => setSetupSignature(false)}
            onSaved={(signature) => {
              setCtx({ ...ctx, signature });
              setSetupSignature(false);
            }}
          />
        )}

        {/* Belum ditandatangani dan bukan dokternya */}
        {ctx && !setupSignature && !resume && (!ctx.can_sign || !ctx.finished) && (
          <div className="rounded-xl border bg-muted/40 p-5 text-sm">
            {ctx.finished ? (
              <>
                Resume ini menunggu tanda tangan <b>{ctx.signer_name ?? "dokter"}</b>. Setelah ditandatangani, Anda bisa
                mengirimnya ke pasien dari sini.
              </>
            ) : inpatient ? (
              "Pulangkan pasien dulu, lalu resume medis bisa dibuat."
            ) : (
              "Selesaikan pemeriksaan dulu, lalu resume medis bisa dibuat."
            )}
          </div>
        )}

        {/* Rapikan isi lalu tanda tangan */}
        {ctx && fields && !setupSignature && ctx.can_sign && ctx.finished && editing && (
          <form onSubmit={sign} className="space-y-4">
            <div className="space-y-1.5 rounded-xl bg-muted/50 p-4 text-sm">
              <p>
                <span className="text-muted-foreground">Diagnosis: </span>
                {ctx.draft.diagnoses.length ? (
                  ctx.draft.diagnoses.map((d) => `${d.name}${d.code ? ` (${d.code})` : ""}`).join("; ")
                ) : (
                  <span className="font-medium text-destructive">belum diisi, lengkapi di rekam medis</span>
                )}
              </p>
              {ctx.draft.procedures.length > 0 && (
                <p>
                  <span className="text-muted-foreground">Tindakan: </span>
                  {ctx.draft.procedures.map((p) => p.name).join("; ")}
                </p>
              )}
              <p>
                <span className="text-muted-foreground">Obat: </span>
                {ctx.draft.medicines.map((m) => m.name).join("; ") || "tidak ada"}
              </p>
              <p className="text-xs text-muted-foreground">
                Diambil dari rekam medis, bersama identitas pasien dan tanda vital.
              </p>
            </div>
            {area("anamnesis", inpatient ? "Alasan dirawat dan riwayat penyakit" : "Keluhan dan riwayat penyakit")}
            {area("findings", "Hasil pemeriksaan")}
            {area("treatment", inpatient ? "Ringkasan perawatan" : "Penanganan", inpatient ? 4 : 2)}
            {inpatient && area("condition", "Kondisi saat pulang", 1)}
            {area("advice", "Anjuran untuk pasien")}
            <div className="space-y-1.5">
              <Label htmlFor="resume-follow">Kontrol kembali (opsional)</Label>
              <Input
                id="resume-follow"
                type="date"
                className="sm:w-52"
                value={fields.follow_up_date ?? ""}
                onChange={(e) => setFields({ ...fields, follow_up_date: e.target.value || null })}
              />
            </div>

            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end sm:justify-between">
              {ctx.signature.configured ? (
                <div className="space-y-1.5">
                  <Label htmlFor="resume-pin">PIN tanda tangan</Label>
                  <Input
                    id="resume-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    className="sm:w-40"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  />
                  <button
                    type="button"
                    className="text-xs text-primary hover:underline"
                    onClick={() => setSetupSignature(true)}
                  >
                    Lupa PIN atau ganti tanda tangan
                  </button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Anda belum punya tanda tangan di Clinexa.</p>
              )}
              <div className="flex gap-2">
                {resume && (
                  <Button type="button" variant="ghost" onClick={() => apply(ctx)}>
                    Batal
                  </Button>
                )}
                <Button type="submit" disabled={busy === "sign" || ctx.draft.diagnoses.length === 0}>
                  {busy === "sign" ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <PenLine className="mr-2 h-4 w-4" />
                  )}
                  {!ctx.signature.configured ? "Atur Tanda Tangan" : resume ? "Tandatangani Versi Baru" : "Tandatangani"}
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Sudah ditandatangani: lihat & kirim */}
        {ctx && resume && !setupSignature && !editing && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="text-sm">
                  <p className="font-semibold">Ditandatangani {resume.doctor_name}</p>
                  <p className="text-muted-foreground">
                    {resume.resume_number}
                    {resume.version > 1 && ` · versi ${resume.version}`} · {when(resume.signed_at)}
                  </p>
                </div>
              </div>
              <Button onClick={() => openPdf(resume.id)} disabled={busy === "pdf"}>
                {busy === "pdf" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
                Lihat / Cetak PDF
              </Button>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold">Kirim ke pasien</h3>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Smartphone className="h-4 w-4 shrink-0" />
                {ctx.patient.has_app_account
                  ? "Sudah tampil otomatis di aplikasi pasien."
                  : "Pasien belum punya akun aplikasi. Kirim lewat WhatsApp atau email."}
              </p>
              <div className="flex gap-2">
                <Input
                  aria-label="Nomor WhatsApp pasien"
                  inputMode="tel"
                  placeholder="Nomor WhatsApp"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Button className="w-36 shrink-0" variant="outline" disabled={!phone || !!busy} onClick={() => share("whatsapp")}>
                  <MessageCircle className="mr-2 h-4 w-4" />
                  WhatsApp
                </Button>
              </div>
              <div className="flex gap-2">
                <Input
                  aria-label="Email pasien"
                  type="email"
                  placeholder="Email pasien"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button className="w-36 shrink-0" variant="outline" disabled={!email || !!busy} onClick={() => share("email")}>
                  {busy === "email" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                  Kirim Email
                </Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Tautan dibuka dengan tanggal lahir pasien dan berlaku 7 hari.
                </p>
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => share("link")}>
                  <Copy className="mr-1.5 h-4 w-4" />
                  Salin tautan
                </Button>
              </div>
            </div>

            {ctx.shares.length > 0 && (
              <ul className="divide-y rounded-xl border text-sm">
                {ctx.shares.map((s) => (
                  <li key={s.id} className="flex flex-wrap justify-between gap-x-4 px-4 py-2">
                    <span className="min-w-0 break-all">
                      {CHANNEL[s.channel]}
                      {s.recipient && ` · ${s.recipient}`}
                    </span>
                    <span className="text-muted-foreground">
                      {s.opened_at ? `Dibuka ${when(s.opened_at)}` : `Dibuat ${when(s.created_at)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {ctx.can_sign && (
              <div className="border-t pt-3 text-right">
                <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                  <PenLine className="mr-1.5 h-4 w-4" />
                  Buat koreksi (versi baru)
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
