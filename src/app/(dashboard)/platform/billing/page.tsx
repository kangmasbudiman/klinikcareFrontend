"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Eye, Landmark, Loader2, Save, Search, Wallet, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import { cn } from "@/lib/utils";
import platformService from "@/services/platform.service";
import type { BankInfo, SubscriptionOrder } from "@/services/subscription.service";

const TABS = [
  { key: "awaiting_confirmation", label: "Menunggu Konfirmasi" },
  { key: "pending_payment", label: "Belum Dibayar" },
  { key: "paid", label: "Lunas" },
  { key: "rejected,cancelled", label: "Ditolak / Batal" },
  { key: "", label: "Semua" },
];

const VARIANT: Record<string, "warning" | "default" | "success" | "destructive" | "secondary"> = {
  awaiting_confirmation: "warning",
  pending_payment: "default",
  paid: "success",
  rejected: "destructive",
  cancelled: "secondary",
};

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";

export default function PlatformBillingPage() {
  const [tab, setTab] = useState("awaiting_confirmation");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState<SubscriptionOrder[]>([]);
  const [awaiting, setAwaiting] = useState(0);
  const [loading, setLoading] = useState(true);
  const [bank, setBank] = useState<BankInfo>({ bank_name: "", account_number: "", account_name: "", instructions: "" });
  const [savingBank, setSavingBank] = useState(false);

  const [active, setActive] = useState<SubscriptionOrder | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofType, setProofType] = useState("");
  const [note, setNote] = useState("");
  const [deciding, setDeciding] = useState<"" | "confirm" | "reject">("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformService.getSubscriptionOrders({ status: tab || undefined, search: search || undefined });
      setOrders(res.data);
      setAwaiting(res.meta.awaiting);
      setBank((b) => (b.bank_name || b.account_number ? b : {
        bank_name: res.bank.bank_name ?? "",
        account_number: res.bank.account_number ?? "",
        account_name: res.bank.account_name ?? "",
        instructions: res.bank.instructions ?? "",
      }));
    } catch (e) {
      toast.error("Gagal memuat pembayaran", { description: getApiErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const open = async (o: SubscriptionOrder) => {
    setActive(o);
    setNote("");
    setProofUrl(null);
    if (o.has_proof) {
      try {
        const url = await platformService.getOrderProofUrl(o.id);
        const blob = await fetch(url).then((r) => r.blob());
        setProofType(blob.type);
        setProofUrl(url);
      } catch {
        toast.error("Gagal memuat bukti transfer");
      }
    }
  };

  const close = () => {
    if (proofUrl) URL.revokeObjectURL(proofUrl);
    setActive(null);
    setProofUrl(null);
  };

  const decide = async (kind: "confirm" | "reject") => {
    if (!active) return;
    if (kind === "reject" && !note.trim()) {
      toast.error("Tulis alasan penolakan untuk klinik");
      return;
    }
    setDeciding(kind);
    try {
      const res =
        kind === "confirm"
          ? await platformService.confirmOrder(active.id, note)
          : await platformService.rejectOrder(active.id, note);
      toast.success(res.message, {
        description:
          kind === "confirm"
            ? `${active.clinic?.name} aktif sampai ${fmtDate(res.data.period_end)}. Email terkirim ke admin klinik.`
            : "Admin klinik diberi tahu lewat email.",
      });
      close();
      load();
    } catch (e) {
      toast.error("Gagal memproses", { description: getApiErrorMessage(e) });
    } finally {
      setDeciding("");
    }
  };

  const saveBank = async () => {
    setSavingBank(true);
    try {
      const res = await platformService.updatePaymentBank(bank);
      toast.success(res.message);
    } catch (e) {
      toast.error("Gagal menyimpan rekening", { description: getApiErrorMessage(e) });
    } finally {
      setSavingBank(false);
    }
  };

  const decidable = active && (active.status === "awaiting_confirmation" || active.status === "pending_payment");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Pembayaran Langganan</h1>
          <p className="text-sm text-muted-foreground">
            Cek bukti transfer klinik lalu konfirmasi — masa langganan diperpanjang otomatis.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex flex-wrap rounded-lg border bg-muted/40 p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === t.key ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {t.key === "awaiting_confirmation" && awaiting > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 text-[11px] font-semibold text-white">{awaiting}</span>
              )}
            </button>
          ))}
        </div>
        <div className="relative md:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Cari klinik / no. tagihan"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : orders.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Tidak ada data.</p>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Tagihan</th>
                  <th className="py-2 pr-3 font-medium">Klinik</th>
                  <th className="py-2 pr-3 font-medium">Paket &amp; Jumlah</th>
                  <th className="py-2 pr-3 font-medium">Transfer</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => open(o)}>
                    <td className="py-3 pr-3">
                      <div className="font-mono text-xs">{o.order_number}</div>
                      <div className="text-xs text-muted-foreground">{fmtDate(o.created_at)}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-medium">{o.clinic?.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {o.clinic?.code} · berakhir {fmtDate(o.clinic?.subscription_ends_at)}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{formatRupiah(o.amount)}</div>
                      <div className="text-xs text-muted-foreground">
                        {o.plan_label} · {o.months === 12 ? "1 tahun" : `${o.months} bln`}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      {o.payer_name ? (
                        <>
                          <div>{o.payer_name}</div>
                          <div className="text-muted-foreground">
                            {o.payer_bank} · {fmtDate(o.transfer_date)}
                          </div>
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge variant={VARIANT[o.status] ?? "secondary"}>{o.status_label}</Badge>
                    </td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant={o.status === "awaiting_confirmation" ? "default" : "outline"} onClick={(e) => { e.stopPropagation(); open(o); }}>
                        <Eye className="mr-1 h-4 w-4" />
                        {o.status === "awaiting_confirmation" ? "Periksa" : "Detail"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-start gap-3">
            <Landmark className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <p className="font-semibold">Rekening Pembayaran</p>
              <p className="text-sm text-muted-foreground">
                Ditampilkan ke klinik saat membuat tagihan langganan.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="bank_name">Nama bank</Label>
              <Input id="bank_name" placeholder="mis. BCA" value={bank.bank_name ?? ""} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account_number">Nomor rekening</Label>
              <Input id="account_number" inputMode="numeric" value={bank.account_number ?? ""} onChange={(e) => setBank({ ...bank, account_number: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account_name">Atas nama</Label>
              <Input id="account_name" value={bank.account_name ?? ""} onChange={(e) => setBank({ ...bank, account_name: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="instructions">Catatan untuk klinik (opsional)</Label>
            <Input
              id="instructions"
              placeholder="mis. Konfirmasi diproses jam kerja (08.00–17.00)."
              value={bank.instructions ?? ""}
              onChange={(e) => setBank({ ...bank, instructions: e.target.value })}
            />
          </div>
          <div className="flex justify-end">
            <Button onClick={saveBank} disabled={savingBank}>
              {savingBank ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Simpan Rekening
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!active} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {active.clinic?.name} · {active.order_number}
                </DialogTitle>
                <DialogDescription>
                  Paket {active.plan_label} · {active.months === 12 ? "1 tahun" : `${active.months} bulan`} ·{" "}
                  <strong className="text-foreground">{formatRupiah(active.amount)}</strong>
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-2">
                <p>Pengirim: <strong>{active.payer_name ?? "-"}</strong></p>
                <p>Bank pengirim: <strong>{active.payer_bank ?? "-"}</strong></p>
                <p>Tanggal transfer: <strong>{fmtDate(active.transfer_date)}</strong></p>
                <p>Langganan saat ini berakhir: <strong>{fmtDate(active.clinic?.subscription_ends_at)}</strong></p>
                {active.notes && <p className="sm:col-span-2">Catatan klinik: {active.notes}</p>}
                {active.admin_note && <p className="sm:col-span-2">Catatan admin: {active.admin_note}</p>}
                {active.period_end && (
                  <p className="sm:col-span-2">
                    Periode: {fmtDate(active.period_start)} – {fmtDate(active.period_end)}
                  </p>
                )}
              </div>

              {active.has_proof ? (
                proofUrl ? (
                  proofType === "application/pdf" ? (
                    <iframe src={proofUrl} title="Bukti transfer" className="h-[420px] w-full rounded-lg border" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={proofUrl} alt="Bukti transfer" className="max-h-[420px] w-full rounded-lg border object-contain" />
                  )
                ) : (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                )
              ) : (
                <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                  Klinik belum mengunggah bukti transfer.
                </p>
              )}

              {decidable && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="admin_note">Catatan (wajib bila ditolak)</Label>
                    <Textarea
                      id="admin_note"
                      rows={2}
                      placeholder="mis. Dana belum masuk / nominal kurang"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Pastikan dana sudah masuk ke rekening sebelum mengonfirmasi. Konfirmasi langsung
                    memperpanjang langganan & mengganti paket klinik.
                  </p>
                  <DialogFooter className="gap-2">
                    <Button variant="outline" onClick={() => decide("reject")} disabled={!!deciding} className="text-destructive">
                      {deciding === "reject" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                      Tolak
                    </Button>
                    <Button onClick={() => decide("confirm")} disabled={!!deciding}>
                      {deciding === "confirm" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                      Konfirmasi Lunas
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
