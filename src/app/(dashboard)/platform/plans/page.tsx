"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Layers, Loader2, MessageCircle, RotateCcw, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getApiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";
import { CLINIC_MODULES, type ClinicModule } from "@/lib/clinic-modules";
import platformService, {
  type ClinicPlan,
  type PlanModulesData,
} from "@/services/platform.service";

type Matrix = Record<ClinicPlan, ClinicModule[]>;

const sortKey = (m: Matrix) =>
  JSON.stringify(Object.keys(m).sort().map((k) => [k, [...m[k as ClinicPlan]].sort()]));

export default function PlanModulesPage() {
  const [data, setData] = useState<PlanModulesData | null>(null);
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [contact, setContact] = useState({ whatsapp: "", email: "" });
  const [savingContact, setSavingContact] = useState(false);

  const saveContact = async () => {
    setSavingContact(true);
    try {
      const res = await platformService.updateSalesContact(contact);
      setContact({
        whatsapp: res.data.contact.whatsapp ?? "",
        email: res.data.contact.email ?? "",
      });
      toast.success(res.message, {
        description: "Dipakai tombol Perpanjang/Upgrade di halaman Langganan klinik.",
      });
    } catch (e) {
      toast.error("Gagal menyimpan kontak", { description: getApiErrorMessage(e) });
    } finally {
      setSavingContact(false);
    }
  };

  useEffect(() => {
    platformService
      .getPlanModules()
      .then((d) => {
        setData(d);
        setMatrix(d.matrix);
        setContact({ whatsapp: d.contact?.whatsapp ?? "", email: d.contact?.email ?? "" });
        setSaved(sortKey(d.matrix));
      })
      .catch((e) => toast.error("Gagal memuat paket", { description: getApiErrorMessage(e) }));
  }, []);

  const dirty = useMemo(() => !!matrix && sortKey(matrix) !== saved, [matrix, saved]);

  const toggle = (plan: ClinicPlan, mod: ClinicModule) =>
    setMatrix((m) => {
      if (!m) return m;
      const has = m[plan].includes(mod);
      return { ...m, [plan]: has ? m[plan].filter((x) => x !== mod) : [...m[plan], mod] };
    });

  const save = async () => {
    if (!matrix) return;
    setSaving(true);
    try {
      const res = await platformService.updatePlanModules(matrix);
      setData(res.data);
      setMatrix(res.data.matrix);
      setSaved(sortKey(res.data.matrix));
      toast.success(res.message, {
        description: "Langsung berlaku untuk semua klinik di paket tersebut.",
      });
    } catch (e) {
      toast.error("Gagal menyimpan", { description: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Paket & Modul</h1>
            <p className="text-sm text-muted-foreground">
              Tentukan modul yang termasuk di tiap paket langganan. Admin klinik hanya bisa
              menyalakan modul yang termasuk paketnya.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!data || saving}
            onClick={() => data && setMatrix(data.defaults)}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Bawaan
          </Button>
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Simpan
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          {!data || !matrix ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-3 pr-4 text-left font-medium text-muted-foreground">Modul</th>
                  {data.plans.map((p) => (
                    <th key={p.key} className="px-3 py-3 text-center">
                      <div className="font-semibold">{p.label}</div>
                      <div className="text-xs font-normal text-muted-foreground">
                        {p.clinic_count} klinik
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.modules.map((m) => {
                  const info = CLINIC_MODULES.find((x) => x.key === m.key);
                  const Icon = info?.icon;
                  return (
                    <tr key={m.key} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2 font-medium">
                          {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
                          {m.label}
                          {!m.available && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                              Segera hadir
                            </span>
                          )}
                        </div>
                        {info?.description && (
                          <div className="mt-0.5 text-xs text-muted-foreground">{info.description}</div>
                        )}
                      </td>
                      {data.plans.map((p) => {
                        const on = matrix[p.key].includes(m.key);
                        return (
                          <td key={p.key} className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => toggle(p.key, m.key)}
                              aria-pressed={on}
                              aria-label={`${m.label} di paket ${p.label}`}
                              className={cn(
                                "inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors",
                                on
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-input hover:bg-muted",
                              )}
                            >
                              {on && <Check className="h-4 w-4" />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-start gap-3">
            <MessageCircle className="mt-0.5 h-5 w-5 text-primary" />
            <div>
              <p className="font-semibold">Kontak Penjualan</p>
              <p className="text-sm text-muted-foreground">
                Tujuan tombol &quot;Perpanjang&quot; dan &quot;Pilih paket&quot; di halaman Langganan
                klinik. WhatsApp didahulukan; bila kosong, memakai email.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="sales_wa">Nomor WhatsApp</Label>
              <Input
                id="sales_wa"
                inputMode="tel"
                placeholder="08xxxxxxxxxx"
                value={contact.whatsapp}
                onChange={(e) => setContact({ ...contact, whatsapp: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sales_email">Email</Label>
              <Input
                id="sales_email"
                type="email"
                placeholder="sales@…"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
              />
            </div>
            <Button onClick={saveContact} disabled={savingContact || !data}>
              {savingContact ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Simpan Kontak
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-1 text-xs text-muted-foreground">
        <p>
          • Perubahan langsung berlaku untuk semua klinik di paket tersebut. Modul yang dikeluarkan
          dari paket otomatis nonaktif di klinik (kecuali klinik itu punya add-on modul tersebut).
        </p>
        <p>
          • Untuk memberi modul tambahan ke satu klinik saja, buka Klinik Pelanggan → ubah klinik →
          centang modulnya (tercatat sebagai add-on).
        </p>
      </div>
    </div>
  );
}
