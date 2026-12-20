"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  Check,
  Crown,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getApiErrorMessage } from "@/lib/api-error";
import { CLINIC_MODULES } from "@/lib/clinic-modules";
import { formatRupiah, pricingPlans } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { OrderHistory, PurchaseSection } from "@/components/subscription/purchase-section";
import subscriptionService, {
  salesLink,
  type SubscriptionInfo,
  type SubscriptionStatus,
} from "@/services/subscription.service";

const STATUS: Record<SubscriptionStatus, { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "default" }> = {
  trial: { label: "Masa Trial", variant: "default" },
  active: { label: "Aktif", variant: "success" },
  expiring: { label: "Segera Berakhir", variant: "warning" },
  expired: { label: "Berakhir", variant: "destructive" },
  inactive: { label: "Dinonaktifkan", variant: "destructive" },
};

const longDate = (d: string) =>
  new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

export default function SubscriptionPage() {
  const [info, setInfo] = useState<SubscriptionInfo | null>(null);
  const [preselect, setPreselect] = useState<string | null>(null);
  const purchaseRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    subscriptionService
      .get()
      .then(setInfo)
      .catch((e) => toast.error("Gagal memuat info langganan", { description: getApiErrorMessage(e) }));
  }, []);
  useEffect(load, [load]);

  const goPurchase = (plan?: string) => {
    if (plan) setPreselect(plan);
    purchaseRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (!info) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const status = STATUS[info.status];
  const who = `klinik ${info.clinic.name} (kode ${info.clinic.code})`;
  const renewLink = salesLink(
    info.contact,
    info.status === "trial"
      ? `Halo tim Clinexa, saya ingin berlangganan untuk ${who}.`
      : `Halo tim Clinexa, saya ingin memperpanjang paket ${info.plan_label} untuk ${who}.`,
  );
  const planModules = info.plans.find((p) => p.key === info.plan)?.modules ?? [];
  const warn = info.status === "expiring" || info.status === "expired" || info.status === "trial";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
          <Crown className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Langganan</h1>
          <p className="text-sm text-muted-foreground">
            Paket, masa berlaku, dan fitur yang termasuk di langganan klinik Anda.
          </p>
        </div>
      </div>

      {/* Ringkasan paket */}
      <Card className={cn(warn && "border-amber-300")}>
        <CardContent className="flex flex-col gap-6 pt-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Paket saat ini</span>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <p className="text-3xl font-bold text-primary">{info.plan_label}</p>
            <div className="flex items-center gap-2 text-sm">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              {info.subscription_ends_at ? (
                <span>
                  Berlaku sampai <strong>{longDate(info.subscription_ends_at)}</strong>
                  {info.days_left !== null && info.days_left >= 0 && (
                    <span className={cn("ml-1", info.days_left <= 14 ? "font-semibold text-amber-600" : "text-muted-foreground")}>
                      ({info.days_left === 0 ? "berakhir hari ini" : `${info.days_left} hari lagi`})
                    </span>
                  )}
                  {info.status === "expired" && (
                    <span className="ml-1 font-semibold text-destructive">(sudah lewat)</span>
                  )}
                </span>
              ) : (
                <span>Tanpa batas waktu</span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-2 md:items-end">
            <Button size="lg" onClick={() => goPurchase()}>
              {info.open_order
                ? "Lihat Tagihan"
                : info.status === "trial"
                  ? "Berlangganan Sekarang"
                  : "Perpanjang Langganan"}
            </Button>
            {renewLink && (
              <a
                href={renewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline md:justify-end"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Ada pertanyaan? Chat tim Clinexa
              </a>
            )}
            <p className="text-xs text-muted-foreground">Data klinik tetap aman saat perpanjang/upgrade.</p>
          </div>
        </CardContent>
      </Card>

      <PurchaseSection ref={purchaseRef} info={info} preselect={preselect} onChanged={load} />

      {/* Fitur / modul */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fitur di langganan Anda</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {info.modules.map((m) => {
              const meta = CLINIC_MODULES.find((x) => x.key === m.key);
              const Icon = meta?.icon ?? Sparkles;
              const inPlan = planModules.includes(m.key);
              const addOn = !inPlan && info.extra_modules.includes(m.key);
              const entitled = inPlan || addOn;
              const off = entitled && m.available && !info.active_modules.includes(m.key);
              return (
                <div
                  key={m.key}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3",
                    entitled ? "border-primary/25 bg-primary/5" : "border-dashed bg-muted/30 opacity-75",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                      entitled ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {entitled ? <Check className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {m.label}
                      {addOn && (
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                          Add-on
                        </span>
                      )}
                      {!m.available && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          Segera hadir
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {!entitled
                        ? "Tidak termasuk paket Anda"
                        : off
                          ? "Termasuk paket, sedang dimatikan (Jenis & Modul Klinik)"
                          : meta?.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Pilihan paket */}
      <div>
        <h2 className="mb-3 text-lg font-semibold">Pilihan paket</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {pricingPlans.map((p) => {
            const current = p.key === info.plan;
            const purchasable = info.prices.some((x) => x.plan === p.key) && !info.open_order;
            const mods = info.plans.find((x) => x.key === p.key)?.modules ?? [];
            const extra = mods.filter((m) => !planModules.includes(m));
            const link = salesLink(
              info.contact,
              `Halo tim Clinexa, saya ingin ${current ? "memperpanjang" : "pindah ke"} paket ${p.name} untuk ${who}.`,
            );
            return (
              <Card key={p.key} className={cn("flex flex-col", current && "border-primary ring-1 ring-primary")}>
                <CardContent className="flex flex-1 flex-col gap-3 pt-6">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-semibold">{p.name}</p>
                    {current ? (
                      <Badge>Paket Anda</Badge>
                    ) : p.badge ? (
                      <Badge variant="secondary">{p.badge}</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">{p.desc}</p>
                  <p>
                    <span className="text-2xl font-bold">{formatRupiah(p.monthly)}</span>
                    <span className="text-sm text-muted-foreground">/bulan</span>
                    {p.yearly && (
                      <span className="block text-xs text-muted-foreground">
                        atau {formatRupiah(p.yearly)}/tahun
                      </span>
                    )}
                  </p>
                  <ul className="flex-1 space-y-1.5 text-sm">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                    {!current &&
                      extra.map((m) => (
                        <li key={m} className="flex items-start gap-2 font-medium text-primary">
                          <Plus className="mt-0.5 h-4 w-4 shrink-0" />
                          {CLINIC_MODULES.find((x) => x.key === m)?.label ?? m}
                        </li>
                      ))}
                  </ul>
                  {purchasable ? (
                    <Button
                      variant={current ? "default" : "outline"}
                      className="w-full"
                      onClick={() => goPurchase(p.key)}
                    >
                      {current ? "Perpanjang" : "Pilih paket ini"}
                    </Button>
                  ) : (
                    link && (
                      <Button asChild variant="outline" className="w-full">
                        <a href={link} target="_blank" rel="noopener noreferrer">
                          Tanya tim Clinexa
                        </a>
                      </Button>
                    )
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <OrderHistory orders={info.orders} />
    </div>
  );
}
