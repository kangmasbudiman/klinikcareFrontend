"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api-error";
import { Blocks, Crown, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ClinicTypeModulePicker } from "@/components/clinic/clinic-type-module-picker";
import { useAuth } from "@/providers/auth-provider";
import clinicModuleService from "@/services/clinic-module.service";
import type { ClinicModule, ClinicType } from "@/lib/clinic-modules";

export default function ClinicModulesPage() {
  const { refreshUser } = useAuth();
  const [type, setType] = useState<ClinicType>("umum");
  const [modules, setModules] = useState<ClinicModule[]>([]);
  const [entitled, setEntitled] = useState<ClinicModule[]>([]);
  const [extras, setExtras] = useState<ClinicModule[]>([]);
  const [planLabel, setPlanLabel] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    clinicModuleService
      .get()
      .then((d) => {
        setType(d.type);
        setModules(d.modules);
        setEntitled(d.entitled_modules);
        setExtras(d.extra_modules ?? []);
        setPlanLabel(d.plan_label);
        setSaved(JSON.stringify([d.type, [...d.modules].sort()]));
      })
      .catch((error) => toast.error("Gagal memuat pengaturan modul", { description: getApiErrorMessage(error) }))
      .finally(() => setLoading(false));
  }, []);

  const dirty = saved !== JSON.stringify([type, [...modules].sort()]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await clinicModuleService.update({ type, modules });
      setModules(res.data.modules);
      setSaved(JSON.stringify([res.data.type, [...res.data.modules].sort()]));
      toast.success(res.message);
      // Muat ulang data user agar menu langsung menyesuaikan
      await refreshUser();
    } catch (error) {
      toast.error("Gagal menyimpan pengaturan modul", { description: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <Blocks className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Jenis & Modul Klinik</h1>
            <p className="text-sm text-muted-foreground">
              Nyalakan fitur yang dipakai klinik Anda. Menu yang tidak dipakai disembunyikan.
            </p>
          </div>
        </div>
        <Button onClick={save} disabled={!dirty || saving || loading}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Simpan
        </Button>
      </div>

      {!loading && planLabel && (
        <div className="flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Crown className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="text-sm">
              <p className="font-medium">
                Paket langganan: <span className="text-primary">{planLabel}</span>
              </p>
              <p className="text-muted-foreground">
                Modul yang tersedia mengikuti paket
                {extras.length > 0 ? " dan add-on yang Anda miliki" : ""}. Untuk menambah modul
                bergembok, hubungi tim Clinexa untuk upgrade paket atau add-on.
              </p>
            </div>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <ClinicTypeModulePicker
              type={type}
              modules={modules}
              entitled={entitled}
              planLabel={planLabel}
              onChange={(t, m) => {
                setType(t);
                setModules(m);
              }}
            />
          )}
        </CardContent>
      </Card>

      {!modules.includes("satusehat") && saved.includes("satusehat") && (
        <p className="text-sm text-amber-700 dark:text-amber-300">
          Mematikan SATUSEHAT juga menghentikan pengiriman data ke Kemenkes.
        </p>
      )}
    </div>
  );
}
