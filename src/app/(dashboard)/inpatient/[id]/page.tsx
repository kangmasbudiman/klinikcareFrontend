"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRightLeft,
  BedDouble,
  CalendarClock,
  ClipboardList,
  HeartPulse,
  Loader2,
  LogOut,
  Receipt,
  Stethoscope,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useConfirm } from "@/providers/confirm-provider";
import inpatientService, { apiMessage } from "@/services/inpatient.service";
import { ResumeButton } from "@/components/resume/resume-button";
import { NoteForm } from "@/components/inpatient/note-form";
import { ChargeForm } from "@/components/inpatient/charge-form";
import { daysSince, formatDateTime } from "@/components/inpatient/utils";
import {
  DISCHARGE_TYPE_LABELS,
  ROOM_CLASS_LABELS,
  type AdmissionDetail,
  type DischargeType,
  type InpatientRoom,
} from "@/types/inpatient";

const STATUS_BADGE = {
  active: { label: "Dirawat", className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  discharged: { label: "Sudah pulang", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  cancelled: { label: "Dibatalkan", className: "bg-muted text-muted-foreground" },
};

const CHARGE_TYPE_LABEL = { service: "Tindakan", medicine: "Obat/BHP", other: "Lainnya" };

export default function AdmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const confirm = useConfirm();
  const role = user?.role;
  const isAdmin = role === "super_admin" || role === "admin_klinik";
  const canEdit = isAdmin || role === "dokter" || role === "perawat";

  const [data, setData] = useState<AdmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<InpatientRoom[]>([]);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferBed, setTransferBed] = useState("");
  const [dischargeOpen, setDischargeOpen] = useState(false);
  const [discharge, setDischarge] = useState<{ type: DischargeType | ""; diagnosis: string; notes: string }>({
    type: "",
    diagnosis: "",
    notes: "",
  });
  const [dischargeTypeError, setDischargeTypeError] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await inpatientService.getAdmission(id);
      setData(res.data);
    } catch (e) {
      toast.error(apiMessage(e, "Gagal memuat data rawat inap"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const availableRooms = useMemo(
    () =>
      rooms
        .map((r) => ({ ...r, beds: r.beds.filter((b) => b.status === "available") }))
        .filter((r) => r.beds.length > 0),
    [rooms],
  );

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="py-24 text-center text-muted-foreground">
        Data rawat inap tidak ditemukan.{" "}
        <Link href="/inpatient" className="text-primary hover:underline">
          Kembali
        </Link>
      </div>
    );
  }

  const active = data.status === "active";
  const status = STATUS_BADGE[data.status];
  const currentStay = data.stays[data.stays.length - 1];
  const nights = daysSince(data.admitted_at, data.discharged_at);

  const openTransfer = async () => {
    setTransferBed("");
    setTransferOpen(true);
    try {
      setRooms((await inpatientService.getRooms()).data);
    } catch {
      setRooms([]);
    }
  };

  const doTransfer = async () => {
    if (!transferBed) return;
    setBusy(true);
    try {
      await inpatientService.transfer(data.id, Number(transferBed));
      toast.success("Pasien dipindahkan");
      setTransferOpen(false);
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal memindahkan pasien"));
    } finally {
      setBusy(false);
    }
  };

  const doDischarge = async () => {
    if (!discharge.type) {
      setDischargeTypeError(true);
      return;
    }
    setBusy(true);
    try {
      const res = await inpatientService.discharge(data.id, {
        discharge_type: discharge.type,
        discharge_diagnosis: discharge.diagnosis.trim() || undefined,
        discharge_notes: discharge.notes.trim() || undefined,
      });
      toast.success(res.message ?? "Pasien dipulangkan", { duration: 6000 });
      setDischargeOpen(false);
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal memulangkan pasien"));
    } finally {
      setBusy(false);
    }
  };

  const doCancel = async () => {
    const ok = await confirm({
      title: "Batalkan pendaftaran rawat inap?",
      description: "Gunakan hanya bila salah input. Bed akan dikosongkan dan tidak ada tagihan yang dibuat.",
      confirmText: "Batalkan Rawat Inap",
      cancelText: "Kembali",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await inpatientService.cancel(data.id);
      toast.success("Pendaftaran rawat inap dibatalkan");
      router.push("/inpatient");
    } catch (e) {
      toast.error(apiMessage(e, "Gagal membatalkan"));
    }
  };

  const removeCharge = async (charge: AdmissionDetail["charges"][number]) => {
    const ok = await confirm({
      title: `Hapus biaya "${charge.item_name}"?`,
      description:
        charge.item_type === "medicine"
          ? "Biaya akan dihapus dari tagihan rawat inap dan stok obat/BHP akan dikembalikan."
          : "Biaya akan dihapus dari tagihan rawat inap.",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    const chargeId = charge.id;
    try {
      await inpatientService.removeCharge(data.id, chargeId);
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menghapus biaya"));
    }
  };

  const infoCards = [
    {
      icon: BedDouble,
      label: "Kamar",
      value: data.bed?.room ? `${data.bed.room.name} – bed ${data.bed.code}` : currentStay ? `${currentStay.room_name} – bed ${currentStay.bed_code}` : "-",
      sub: currentStay ? `${ROOM_CLASS_LABELS[currentStay.room_class]} · ${formatCurrency(Number(currentStay.daily_rate))}/malam` : "",
    },
    { icon: Stethoscope, label: "DPJP", value: data.doctor?.name ?? "-", sub: "Dokter penanggung jawab" },
    {
      icon: CalendarClock,
      label: active ? "Lama dirawat" : "Lama rawat",
      value: `${nights} malam`,
      sub: `Masuk ${formatDateTime(data.admitted_at)}`,
    },
    {
      icon: Wallet,
      label: active ? "Biaya berjalan" : "Total tagihan",
      value: formatCurrency(data.invoice ? Number(data.invoice.total_amount) : data.billing.total),
      sub: data.invoice
        ? `${data.invoice.invoice_number} · ${data.invoice.payment_status === "paid" ? "Lunas" : "Belum dibayar"}`
        : "Kamar + tindakan/obat",
    },
  ];

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href="/inpatient">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Rawat Inap
        </Link>
      </Button>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold md:text-3xl">{data.patient?.name}</h1>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", status.className)}>
              {status.label}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.patient?.medical_record_number}
            {data.patient?.age != null && ` · ${data.patient.age} th`}
            {data.patient?.gender_label && ` · ${data.patient.gender_label}`} · {data.admission_number}
          </p>
        </div>
        {data.status === "discharged" && <ResumeButton size="default" source={{ admission_id: data.id }} />}
        {active && canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={openTransfer}>
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              Pindah Kamar
            </Button>
            <Button
              onClick={() => {
                setDischargeTypeError(false);
                setDischargeOpen(true);
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Pulangkan
            </Button>
            {isAdmin && (
              <Button variant="ghost" className="text-destructive" onClick={doCancel}>
                <XCircle className="mr-2 h-4 w-4" />
                Batalkan
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {infoCards.map((c) => (
          <Card key={c.label}>
            <CardContent className="flex items-start gap-3 pt-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                <c.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="truncate font-semibold">{c.value}</p>
                <p className="truncate text-xs text-muted-foreground">{c.sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="notes">
        <TabsList className="flex-wrap">
          <TabsTrigger value="notes" className="gap-1.5">
            <HeartPulse className="h-4 w-4" />
            Visite / CPPT ({data.notes.length})
          </TabsTrigger>
          <TabsTrigger value="charges" className="gap-1.5">
            <ClipboardList className="h-4 w-4" />
            Tindakan & Obat ({data.charges.length})
          </TabsTrigger>
          <TabsTrigger value="billing" className="gap-1.5">
            <Receipt className="h-4 w-4" />
            Rincian Tagihan
          </TabsTrigger>
          <TabsTrigger value="info" className="gap-1.5">
            <BedDouble className="h-4 w-4" />
            Info & Riwayat Kamar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes" className="mt-4 space-y-4">
          {active && canEdit && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Catatan baru</CardTitle>
              </CardHeader>
              <CardContent>
                <NoteForm admissionId={data.id} onSaved={load} />
              </CardContent>
            </Card>
          )}
          {data.notes.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Belum ada catatan visite.</p>
          ) : (
            <div className="space-y-3">
              {data.notes.map((n) => {
                const vitals = [
                  n.blood_pressure_systolic && `TD ${n.blood_pressure_systolic}/${n.blood_pressure_diastolic ?? "-"}`,
                  n.heart_rate && `Nadi ${n.heart_rate}`,
                  n.respiratory_rate && `RR ${n.respiratory_rate}`,
                  n.temperature && `Suhu ${n.temperature}°C`,
                  n.oxygen_saturation && `SpO₂ ${n.oxygen_saturation}%`,
                ].filter(Boolean);
                return (
                  <Card key={n.id}>
                    <CardContent className="space-y-2 pt-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-medium">
                          {n.author?.name ?? "-"}
                          {n.author_role && (
                            <Badge variant="secondary" className="ml-2 capitalize">
                              {n.author_role.replace("_", " ")}
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">{formatDateTime(n.noted_at)}</span>
                      </div>
                      {vitals.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {vitals.map((v) => (
                            <span key={v as string} className="rounded-full bg-muted px-2 py-0.5 text-xs">
                              {v}
                            </span>
                          ))}
                        </div>
                      )}
                      <dl className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
                        {(
                          [
                            ["S", n.subjective],
                            ["O", n.objective],
                            ["A", n.assessment],
                            ["P", n.plan],
                          ] as const
                        )
                          .filter(([, v]) => v)
                          .map(([k, v]) => (
                            <div key={k} className="flex gap-2">
                              <dt className="w-4 shrink-0 font-semibold text-primary">{k}</dt>
                              <dd className="whitespace-pre-line">{v}</dd>
                            </div>
                          ))}
                      </dl>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="charges" className="mt-4 space-y-4">
          {active && canEdit && (
            <Card>
              <CardContent className="pt-6">
                <ChargeForm admissionId={data.id} chargeCount={data.charges?.length ?? 0} onSaved={load} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="pt-6">
              {data.charges.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Belum ada tindakan atau obat.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Waktu</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Jumlah</TableHead>
                      <TableHead className="text-right">Harga</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.charges.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDateTime(c.charged_at)}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{c.item_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {CHARGE_TYPE_LABEL[c.item_type]} · {c.user?.name ?? "-"}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">{c.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(c.unit_price))}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(Number(c.total_price))}</TableCell>
                        <TableCell className="w-10">
                          {active && canEdit && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => removeCharge(c)}
                              aria-label="Hapus biaya"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="mt-4">
          <Card>
            <CardContent className="space-y-4 pt-6">
              {!data.invoice && active && (
                <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  Perkiraan sampai hari ini. Tagihan final dibuat saat pasien dipulangkan dan dibayar di Kasir.
                </p>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rincian</TableHead>
                    <TableHead className="text-right">Jumlah</TableHead>
                    <TableHead className="text-right">Harga</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.billing.rooms.map((r, i) => (
                    <TableRow key={`room-${i}`}>
                      <TableCell>
                        {/^kamar/i.test(r.room_name) ? "" : "Kamar "}
                        {r.room_name} · bed {r.bed_code}
                        <span className="block text-xs text-muted-foreground">
                          {ROOM_CLASS_LABELS[r.room_class]} · {formatDateTime(r.started_at)} –{" "}
                          {r.ended_at ? formatDateTime(r.ended_at) : "sekarang"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{r.nights} malam</TableCell>
                      <TableCell className="text-right">{formatCurrency(r.daily_rate)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(r.total)}</TableCell>
                    </TableRow>
                  ))}
                  {data.charges.map((c) => (
                    <TableRow key={`c-${c.id}`}>
                      <TableCell>
                        {c.item_name}
                        <span className="block text-xs text-muted-foreground">{CHARGE_TYPE_LABEL[c.item_type]}</span>
                      </TableCell>
                      <TableCell className="text-right">{c.quantity}</TableCell>
                      <TableCell className="text-right">{formatCurrency(Number(c.unit_price))}</TableCell>
                      <TableCell className="text-right">{formatCurrency(Number(c.total_price))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="text-right font-semibold">
                      Total
                    </TableCell>
                    <TableCell className="text-right text-base font-bold">
                      {formatCurrency(data.billing.total)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
              {data.invoice && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">Tagihan {data.invoice.invoice_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {data.invoice.payment_status === "paid"
                        ? "Sudah dibayar."
                        : "Menunggu pembayaran di Kasir → tab Rawat Inap."}
                    </p>
                  </div>
                  {data.invoice.payment_status !== "paid" &&
                    (role === "kasir" || isAdmin) && (
                      <Button asChild>
                        <Link href="/cashier?tab=inpatient">Buka Kasir</Link>
                      </Button>
                    )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="info" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data masuk & pulang</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Diagnosis masuk</p>
                <p className="whitespace-pre-line">{data.admission_diagnosis}</p>
              </div>
              {data.admission_notes && (
                <div>
                  <p className="text-xs text-muted-foreground">Catatan masuk</p>
                  <p className="whitespace-pre-line">{data.admission_notes}</p>
                </div>
              )}
              {data.discharged_at && (
                <>
                  <div>
                    <p className="text-xs text-muted-foreground">Pulang</p>
                    <p>
                      {formatDateTime(data.discharged_at)} ·{" "}
                      {data.discharge_type ? DISCHARGE_TYPE_LABELS[data.discharge_type] : "-"}
                    </p>
                  </div>
                  {data.discharge_diagnosis && (
                    <div>
                      <p className="text-xs text-muted-foreground">Diagnosis akhir</p>
                      <p className="whitespace-pre-line">{data.discharge_diagnosis}</p>
                    </div>
                  )}
                  {data.discharge_notes && (
                    <div>
                      <p className="text-xs text-muted-foreground">Ringkasan / instruksi pulang</p>
                      <p className="whitespace-pre-line">{data.discharge_notes}</p>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Riwayat kamar</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l pl-5">
                {data.stays.map((s) => (
                  <li key={s.id}>
                    <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                    <p className="text-sm font-medium">
                      {s.room_name} – bed {s.bed_code}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {ROOM_CLASS_LABELS[s.room_class]} · {formatCurrency(Number(s.daily_rate))}/malam
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(s.started_at)} – {s.ended_at ? formatDateTime(s.ended_at) : "sekarang"}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pindah Kamar</DialogTitle>
            <DialogDescription>
              Biaya kamar dihitung sesuai lama di tiap kamar. Bed lama ditandai &quot;dibersihkan&quot;.
            </DialogDescription>
          </DialogHeader>
          <Select value={transferBed} onValueChange={setTransferBed}>
            <SelectTrigger>
              <SelectValue placeholder={availableRooms.length ? "Pilih bed tujuan" : "Tidak ada bed kosong"} />
            </SelectTrigger>
            <SelectContent>
              {availableRooms.map((r) => (
                <SelectGroup key={r.id}>
                  <SelectLabel>
                    {r.name} · {r.room_class_label} · {formatCurrency(Number(r.daily_rate))}
                  </SelectLabel>
                  {r.beds.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {r.name} – bed {b.code}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferOpen(false)}>
              Batal
            </Button>
            <Button onClick={doTransfer} disabled={!transferBed || busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Pindahkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dischargeOpen} onOpenChange={setDischargeOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pulangkan Pasien</DialogTitle>
            <DialogDescription>
              Tagihan {formatCurrency(data.billing.total)} ({data.billing.nights || 1} malam + tindakan/obat) akan
              dikirim ke Kasir.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>
                Keadaan saat pulang <span className="text-destructive">*</span>
              </Label>
              <Select
                value={discharge.type}
                onValueChange={(v) => {
                  setDischarge({ ...discharge, type: v as DischargeType });
                  setDischargeTypeError(false);
                }}
              >
                <SelectTrigger aria-invalid={dischargeTypeError || undefined}>
                  <SelectValue placeholder="Pilih…" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(DISCHARGE_TYPE_LABELS).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {dischargeTypeError && (
                <p className="text-xs text-destructive">Pilih keadaan saat pulang</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Diagnosis akhir (opsional)</Label>
              <Textarea
                rows={2}
                value={discharge.diagnosis}
                onChange={(e) => setDischarge({ ...discharge, diagnosis: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Ringkasan & instruksi pulang (opsional)</Label>
              <Textarea
                rows={3}
                placeholder="Obat pulang, jadwal kontrol, pantangan…"
                value={discharge.notes}
                onChange={(e) => setDischarge({ ...discharge, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDischargeOpen(false)}>
              Batal
            </Button>
            <Button onClick={doDischarge} disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Pulangkan & Buat Tagihan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
