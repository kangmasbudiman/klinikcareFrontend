"use client";

import { forwardRef, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  Loader2,
  Receipt,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import { cn } from "@/lib/utils";
import subscriptionService, {
  type SubscriptionInfo,
  type SubscriptionOrder,
} from "@/services/subscription.service";

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const durationLabel = (m: number) => (m === 12 ? "1 tahun" : `${m} bulan`);

interface Props {
  info: SubscriptionInfo;
  /** Paket yang dipilih dari kartu "Pilihan paket" */
  preselect?: string | null;
  onChanged: () => void;
}

/**
 * Beli / perpanjang paket via transfer manual:
 * pilih paket & durasi → buat tagihan → transfer → upload bukti →
 * admin platform mengonfirmasi (langganan diperpanjang otomatis).
 */
export const PurchaseSection = forwardRef<HTMLDivElement, Props>(function PurchaseSection(
  { info, preselect, onChanged },
  ref,
) {
  const order = info.open_order;
  const lastRejected = !order ? info.orders.find((o) => o.status === "rejected") : undefined;
  const showRejected =
    lastRejected && info.orders[0]?.id === lastRejected.id ? lastRejected : undefined;

  return (
    <Card ref={ref} className="scroll-mt-28">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Receipt className="h-5 w-5 text-primary" />
          {info.status === "trial" ? "Berlangganan" : "Perpanjang / Ganti Paket"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {showRejected && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Pembayaran {showRejected.order_number} belum dapat dikonfirmasi:{" "}
              <strong>{showRejected.admin_note || "-"}</strong>. Silakan buat tagihan baru.
            </span>
          </div>
        )}
        {order ? (
          <OpenOrder info={info} order={order} onChanged={onChanged} />
        ) : (
          <NewOrderForm info={info} preselect={preselect} onChanged={onChanged} />
        )}
      </CardContent>
    </Card>
  );
});

function NewOrderForm({
  info,
  preselect,
  onChanged,
}: {
  info: SubscriptionInfo;
  preselect?: string | null;
  onChanged: () => void;
}) {
  const defaultPlan =
    info.prices.find((p) => p.plan === info.plan)?.plan ?? info.prices.find((p) => p.plan === "basic")?.plan ?? info.prices[0]?.plan;
  const [plan, setPlan] = useState(defaultPlan ?? "");
  const [months, setMonths] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (preselect && info.prices.some((p) => p.plan === preselect)) setPlan(preselect);
  }, [preselect, info.prices]);

  const option = info.prices.find((p) => p.plan === plan);
  useEffect(() => {
    if (option && !option.prices.some((p) => p.months === months)) setMonths(option.prices[0].months);
  }, [option, months]);
  const price = option?.prices.find((p) => p.months === months);
  const monthly = option?.prices.find((p) => p.months === 1)?.amount;

  const create = async () => {
    setSaving(true);
    try {
      const res = await subscriptionService.createOrder(plan, months);
      toast.success(res.message, { description: "Silakan transfer lalu upload bukti transfernya." });
      onChanged();
    } catch (e) {
      toast.error("Gagal membuat tagihan", { description: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium">1. Pilih paket</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {info.prices.map((p) => (
            <button
              key={p.plan}
              type="button"
              onClick={() => setPlan(p.plan)}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                plan === p.plan ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/60",
              )}
            >
              <span className="block font-semibold">{p.label}</span>
              <span className="text-sm text-muted-foreground">
                {formatRupiah(p.prices.find((x) => x.months === 1)?.amount ?? p.prices[0].amount)}/bulan
              </span>
              {p.plan === info.plan && (
                <span className="mt-1 block text-xs font-medium text-primary">Paket Anda sekarang</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {option && (
        <div>
          <p className="mb-2 text-sm font-medium">2. Pilih durasi</p>
          <div className="flex flex-wrap gap-2">
            {option.prices.map((p) => {
              const save = monthly && p.months > 1 ? monthly * p.months - p.amount : 0;
              return (
                <button
                  key={p.months}
                  type="button"
                  onClick={() => setMonths(p.months)}
                  className={cn(
                    "rounded-xl border px-4 py-2 text-left transition-colors",
                    months === p.months ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/60",
                  )}
                >
                  <span className="block text-sm font-semibold">{durationLabel(p.months)}</span>
                  <span className="text-sm">{formatRupiah(p.amount)}</span>
                  {save > 0 && (
                    <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700 dark:bg-green-500/15 dark:text-green-300">
                      Hemat {formatRupiah(save)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Total pembayaran</p>
          <p className="text-2xl font-bold">{price ? formatRupiah(price.amount) : "-"}</p>
          <p className="text-xs text-muted-foreground">
            {info.status === "expired" || !info.subscription_ends_at
              ? "Berlaku mulai tanggal pembayaran dikonfirmasi."
              : "Masa aktif ditambahkan setelah tanggal berakhir saat ini — tidak ada hari yang hilang."}
          </p>
        </div>
        <Button size="lg" onClick={create} disabled={!price || saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Buat Tagihan
        </Button>
      </div>
    </div>
  );
}

function OpenOrder({
  info,
  order,
  onChanged,
}: {
  info: SubscriptionInfo;
  order: SubscriptionOrder;
  onChanged: () => void;
}) {
  const bank = info.bank;
  const awaiting = order.status === "awaiting_confirmation";
  const [file, setFile] = useState<File | null>(null);
  const [payerName, setPayerName] = useState("");
  const [payerBank, setPayerBank] = useState("");
  const [transferDate, setTransferDate] = useState(todayStr());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const copy = (text: string, what: string) => {
    navigator.clipboard?.writeText(text.replace(/\s/g, "")).then(
      () => toast.success(`${what} disalin`),
      () => {},
    );
  };

  const submit = async () => {
    if (!file) {
      toast.error("Pilih file bukti transfer dulu");
      return;
    }
    setBusy(true);
    try {
      const res = await subscriptionService.submitProof(order.id, {
        proof: file,
        payer_name: payerName,
        payer_bank: payerBank,
        transfer_date: transferDate,
        notes,
      });
      toast.success(res.message);
      onChanged();
    } catch (e) {
      toast.error("Gagal mengirim bukti", { description: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm(`Batalkan tagihan ${order.order_number}?`)) return;
    setBusy(true);
    try {
      await subscriptionService.cancelOrder(order.id);
      toast.success("Tagihan dibatalkan");
      onChanged();
    } catch (e) {
      toast.error("Gagal membatalkan", { description: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Tagihan <span className="font-mono">{order.order_number}</span>
          </p>
          <p className="font-semibold">
            Paket {order.plan_label} · {durationLabel(order.months)}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-sm text-muted-foreground">Jumlah transfer</p>
          <p className="flex items-center gap-2 text-2xl font-bold text-primary sm:justify-end">
            {formatRupiah(order.amount)}
            <button
              type="button"
              onClick={() => copy(String(order.amount), "Jumlah")}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Salin jumlah"
            >
              <Copy className="h-4 w-4" />
            </button>
          </p>
        </div>
      </div>

      {awaiting ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <Clock className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Bukti transfer terkirim — menunggu konfirmasi tim Clinexa</p>
            <p>
              Dikirim{" "}
              {order.submitted_at &&
                new Date(order.submitted_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}{" "}
              · a.n. {order.payer_name} ({order.payer_bank}). Langganan otomatis aktif setelah
              dikonfirmasi; Anda juga akan menerima email.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-xl border p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Landmark className="h-4 w-4 text-primary" />
              1. Transfer ke rekening berikut
            </p>
            {bank.account_number ? (
              <div className="space-y-1 text-sm">
                <p>
                  Bank: <strong>{bank.bank_name}</strong>
                </p>
                <p className="flex items-center gap-2">
                  No. rekening: <strong className="font-mono text-base">{bank.account_number}</strong>
                  <button
                    type="button"
                    onClick={() => copy(bank.account_number!, "Nomor rekening")}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Salin nomor rekening"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </p>
                <p>
                  Atas nama: <strong>{bank.account_name}</strong>
                </p>
                <p className="pt-1 text-xs text-muted-foreground">
                  Tulis <span className="font-mono">{order.order_number}</span> di berita transfer agar
                  mudah dicocokkan.
                  {bank.instructions ? ` ${bank.instructions}` : ""}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Rekening tujuan belum diatur. Hubungi tim Clinexa untuk informasi pembayaran.
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Upload className="h-4 w-4 text-primary" />
              2. Upload bukti transfer
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="proof">Foto / PDF bukti transfer (maks. 5 MB)</Label>
              <Input
                id="proof"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="payer_name">Nama pengirim</Label>
                <Input id="payer_name" value={payerName} onChange={(e) => setPayerName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payer_bank">Bank pengirim</Label>
                <Input
                  id="payer_bank"
                  placeholder="mis. BCA, Mandiri"
                  value={payerBank}
                  onChange={(e) => setPayerBank(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="transfer_date">Tanggal transfer</Label>
                <Input
                  id="transfer_date"
                  type="date"
                  max={todayStr()}
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay_notes">Catatan (opsional)</Label>
              <Textarea id="pay_notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" onClick={cancel} disabled={busy} className="text-muted-foreground">
                <Ban className="mr-2 h-4 w-4" />
                Batalkan tagihan
              </Button>
              <Button onClick={submit} disabled={busy || !file || !payerName || !payerBank}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Kirim Bukti Transfer
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Riwayat tagihan & pembayaran langganan klinik. */
export function OrderHistory({ orders }: { orders: SubscriptionOrder[] }) {
  if (!orders.length) return null;
  const tone: Record<string, string> = {
    paid: "text-green-700 dark:text-green-300",
    awaiting_confirmation: "text-amber-700 dark:text-amber-300",
    pending_payment: "text-blue-700 dark:text-blue-300",
    rejected: "text-red-700 dark:text-red-300",
    cancelled: "text-muted-foreground",
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Riwayat Pembayaran</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2 pr-3 font-medium">No. Tagihan</th>
              <th className="py-2 pr-3 font-medium">Paket</th>
              <th className="py-2 pr-3 font-medium">Jumlah</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 font-medium">Periode</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b last:border-0">
                <td className="py-2 pr-3 font-mono text-xs">{o.order_number}</td>
                <td className="py-2 pr-3">
                  {o.plan_label} · {durationLabel(o.months)}
                </td>
                <td className="py-2 pr-3">{formatRupiah(o.amount)}</td>
                <td className={cn("py-2 pr-3 font-medium", tone[o.status])}>
                  {o.status_label}
                  {o.status === "rejected" && o.admin_note && (
                    <span className="block text-xs font-normal text-muted-foreground">{o.admin_note}</span>
                  )}
                </td>
                <td className="py-2 text-muted-foreground">
                  {o.period_start && o.period_end
                    ? `${new Date(o.period_start).toLocaleDateString("id-ID")} – ${new Date(o.period_end).toLocaleDateString("id-ID")}`
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
