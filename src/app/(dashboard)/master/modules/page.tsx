"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/api-error";
import { Blocks, Loader2, Save } from "lucide-react";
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
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    clinicModuleService
      .get()
      .then((d) => {
        setType(d.type);
        setModules(d.modules);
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
              Pilih fitur yang dipakai klinik Anda. Menu yang tidak dipakai disembunyikan.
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
