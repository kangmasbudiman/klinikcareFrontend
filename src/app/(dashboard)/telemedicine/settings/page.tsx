"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarDays,
  Landmark,
  Loader2,
  Save,
  SlidersHorizontal,
  Stethoscope,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LoadErrorBanner } from "@/components/shared/load-error-banner";
import { getApiErrorMessage, getApiFieldErrors } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import { TELE_ADMIN_ROLES, TELE_DURATIONS, canRole } from "@/lib/telemedicine";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { useConfirm } from "@/providers/confirm-provider";
import departmentService from "@/services/department.service";
import telemedicineService from "@/services/telemedicine.service";
import type { Department } from "@/types/department";
import type { TelemedicineDoctor, TelemedicineSettings } from "@/types/telemedicine";

const EMPTY_SETTINGS: TelemedicineSettings = {
  bank_name: "",
  account_number: "",
  account_name: "",
  payment_window_minutes: 60,
  payment_instructions: "",
};

interface DoctorDraft {
  is_active: boolean;
  fee: string;
  duration_minutes: number;
  department_id: number | null;
  bio: string;
}

const draftOf = (d: TelemedicineDoctor): DoctorDraft => ({
  is_active: d.is_active,
  fee: String(d.fee ?? 0),
  duration_minutes: d.duration_minutes ?? 15,
  department_id: d.department_id ?? null,
  bio: d.bio ?? "",
});

export default function TelemedicineSettingsPage() {
  const { user } = useAuth();
  const isAdmin = canRole(TELE_ADMIN_ROLES, user?.role);
  const confirm = useConfirm();

  const [settings, setSettings] = useState<TelemedicineSettings>(EMPTY_SETTINGS);
  const [settingsErrors, setSettingsErrors] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  const [doctors, setDoctors] = useState<TelemedicineDoctor[]>([]);
  const [drafts, setDrafts] = useState<Record<number, DoctorDraft>>({});
  const [savingDoctor, setSavingDoctor] = useState<number | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, docs, depts] = await Promise.all([
        telemedicineService.getSettings(),
        telemedicineService.getDoctors(),
        departmentService.getActiveDepartments().catch(() => ({ data: [] as Department[] })),
      ]);
      setSettings({
        bank_name: s.bank_name ?? "",
        account_number: s.account_number ?? "",
        account_name: s.account_name ?? "",
        payment_window_minutes: s.payment_window_minutes ?? 60,
        payment_instructions: s.payment_instructions ?? "",
      });
      setDoctors(docs);
      setDrafts(Object.fromEntries(docs.map((d) => [d.doctor_id, draftOf(d)])));
      setDepartments(depts.data ?? []);
      setLoadError(false);
    } catch (e) {
      setLoadError(true);
      toast.error("Gagal memuat pengaturan telemedisin", { description: getApiErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const saveSettings = async () => {
    setSavingSettings(true);
    setSettingsErrors({});
    try {
      const res = await telemedicineService.updateSettings({
        ...settings,
        payment_window_minutes: Number(settings.payment_window_minutes) || 0,
        payment_instructions: settings.payment_instructions?.trim() || null,
      });
      toast.success(res.message ?? "Pengaturan telemedisin disimpan");
    } catch (e) {
      setSettingsErrors(getApiFieldErrors(e));
      toast.error("Gagal menyimpan rekening", { description: getApiErrorMessage(e) });
    } finally {
      setSavingSettings(false);
    }
  };

  const updateDraft = (id: number, patch: Partial<DoctorDraft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } }));

  const isDirty = (d: TelemedicineDoctor) => JSON.stringify(drafts[d.doctor_id]) !== JSON.stringify(draftOf(d));

  const saveDoctor = async (doc: TelemedicineDoctor) => {
    const draft = drafts[doc.doctor_id];
    const fee = parseInt(draft.fee.replace(/\D/g, ""), 10);
    if (isNaN(fee)) {
      toast.error("Isi biaya konsultasi (boleh 0)");
      return;
    }
    if (draft.is_active && fee <= 0) {
      const ok = await confirm({
        title: `Biaya konsultasi ${doc.name} Rp0?`,
        description: "Pasien tetap diminta mengunggah bukti transfer sebelum konsultasi dikonfirmasi.",
        confirmText: "Simpan",
      });
      if (!ok) return;
    }
    setSavingDoctor(doc.doctor_id);
    try {
      const res = await telemedicineService.updateDoctor(doc.doctor_id, {
        is_active: draft.is_active,
        fee,
        duration_minutes: draft.duration_minutes,
        department_id: draft.department_id,
        bio: draft.bio.trim() || null,
      });
      const dept = departments.find((x) => x.id === draft.department_id);
      const updated: TelemedicineDoctor = {
        ...doc,
        configured: true,
        is_active: draft.is_active,
        fee,
        duration_minutes: draft.duration_minutes,
        department_id: draft.department_id,
        department: dept ? { id: dept.id, name: dept.name } : null,
        bio: draft.bio.trim() || null,
      };
      setDoctors((list) => list.map((d) => (d.doctor_id === doc.doctor_id ? updated : d)));
      setDrafts((d) => ({ ...d, [doc.doctor_id]: draftOf(updated) }));
      toast.success(res.message ?? "Pengaturan dokter disimpan", {
        description: `${doc.name}: ${draft.is_active ? "menerima telemedisin" : "tidak menerima telemedisin"}.`,
      });
    } catch (e) {
      toast.error(`Gagal menyimpan ${doc.name}`, { description: getApiErrorMessage(e) });
    } finally {
      setSavingDoctor(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <p className="font-semibold">Pengaturan telemedisin hanya untuk admin klinik.</p>
      </div>
    );
  }

  const activeCount = doctors.filter((d) => d.is_active).length;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" className="-ml-2" asChild>
          <Link href="/telemedicine">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Telemedisin
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Pengaturan Telemedisin</h1>
            <p className="text-sm text-muted-foreground">
              Rekening tujuan transfer pasien dan dokter yang menerima konsultasi online.
            </p>
          </div>
        </div>
      </div>

      {loadError && !loading && <LoadErrorBanner onRetry={load} />}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* Rekening */}
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex items-start gap-3">
                <Landmark className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <p className="font-semibold">Rekening Pembayaran</p>
                  <p className="text-sm text-muted-foreground">
                    Ditampilkan ke pasien di aplikasi setelah booking. Pasien mentransfer lalu mengunggah bukti.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Nama bank *" id="tm_bank_name" error={settingsErrors.bank_name}>
                  <Input
                    id="tm_bank_name"
                    placeholder="mis. BCA"
                    value={settings.bank_name ?? ""}
                    onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })}
                  />
                </Field>
                <Field label="Nomor rekening *" id="tm_account_number" error={settingsErrors.account_number}>
                  <Input
                    id="tm_account_number"
                    inputMode="numeric"
                    value={settings.account_number ?? ""}
                    onChange={(e) => setSettings({ ...settings, account_number: e.target.value })}
                  />
                </Field>
                <Field label="Atas nama *" id="tm_account_name" error={settingsErrors.account_name}>
                  <Input
                    id="tm_account_name"
                    value={settings.account_name ?? ""}
                    onChange={(e) => setSettings({ ...settings, account_name: e.target.value })}
                  />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  label="Batas waktu bayar (menit) *"
                  id="tm_window"
                  error={settingsErrors.payment_window_minutes}
                  hint="15–1440 menit. Lewat batas, booking otomatis kedaluwarsa."
                >
                  <Input
                    id="tm_window"
                    type="number"
                    min={15}
                    max={1440}
                    value={settings.payment_window_minutes}
                    onChange={(e) =>
                      setSettings({ ...settings, payment_window_minutes: e.target.value as unknown as number })
                    }
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field
                    label="Instruksi pembayaran (opsional)"
                    id="tm_instructions"
                    error={settingsErrors.payment_instructions}
                  >
                    <Textarea
                      id="tm_instructions"
                      rows={2}
                      maxLength={500}
                      placeholder="mis. Transfer sesuai nominal, konfirmasi diproses jam 08.00–21.00."
                      value={settings.payment_instructions ?? ""}
                      onChange={(e) => setSettings({ ...settings, payment_instructions: e.target.value })}
                    />
                  </Field>
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={saveSettings} disabled={savingSettings}>
                  {savingSettings ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Simpan Rekening
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Dokter */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-col gap-2 text-lg sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-primary" />
                  Dokter Telemedisin
                  <Badge variant="secondary">{activeCount} aktif</Badge>
                </span>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/schedules">
                    <CalendarDays className="mr-1.5 h-4 w-4" />
                    Atur Jadwal Dokter
                  </Link>
                </Button>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Slot konsultasi diambil dari <strong>Jadwal Dokter</strong> (hari & jam praktik), dipotong per durasi
                sesi. Dokter tanpa jadwal tidak bisa dibooking walau aktif.
              </p>
            </CardHeader>
            <CardContent className="pt-2">
              {doctors.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Belum ada dokter aktif. Tambahkan user dengan peran Dokter di Manajemen User.
                </p>
              ) : (
                <div className="space-y-3">
                  {doctors.map((doc) => {
                    const draft = drafts[doc.doctor_id] ?? draftOf(doc);
                    const dirty = isDirty(doc);
                    return (
                      <div
                        key={doc.doctor_id}
                        className={cn(
                          "rounded-xl border p-4 transition-colors",
                          draft.is_active ? "border-primary/30 bg-primary/[0.03]" : "bg-card",
                        )}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="font-semibold">{doc.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {doc.email}
                              {!doc.configured && " · belum diatur"}
                              {doc.configured && doc.is_active && ` · ${formatRupiah(doc.fee)} / ${doc.duration_minutes} mnt`}
                            </p>
                          </div>
                          <label className="flex items-center gap-2 text-sm font-medium">
                            <Switch
                              checked={draft.is_active}
                              onCheckedChange={(v) => updateDraft(doc.doctor_id, { is_active: v })}
                              aria-label={`Telemedisin ${doc.name}`}
                            />
                            {draft.is_active ? "Menerima telemedisin" : "Tidak aktif"}
                          </label>
                        </div>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <Field label="Biaya (Rp)" id={`fee_${doc.doctor_id}`}>
                            <Input
                              id={`fee_${doc.doctor_id}`}
                              inputMode="numeric"
                              value={draft.fee ? Number(draft.fee.replace(/\D/g, "") || 0).toLocaleString("id-ID") : ""}
                              onChange={(e) => updateDraft(doc.doctor_id, { fee: e.target.value.replace(/\D/g, "") })}
                              placeholder="50.000"
                            />
                          </Field>
                          <Field label="Durasi sesi" id={`dur_${doc.doctor_id}`}>
                            <Select
                              value={String(draft.duration_minutes)}
                              onValueChange={(v) => updateDraft(doc.doctor_id, { duration_minutes: Number(v) })}
                            >
                              <SelectTrigger id={`dur_${doc.doctor_id}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TELE_DURATIONS.map((m) => (
                                  <SelectItem key={m} value={String(m)}>
                                    {m} menit
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                          <Field label="Poli" id={`dept_${doc.doctor_id}`}>
                            <Select
                              value={draft.department_id ? String(draft.department_id) : "none"}
                              onValueChange={(v) =>
                                updateDraft(doc.doctor_id, { department_id: v === "none" ? null : Number(v) })
                              }
                            >
                              <SelectTrigger id={`dept_${doc.doctor_id}`}>
                                <SelectValue placeholder="Pilih poli" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Tanpa poli</SelectItem>
                                {departments.map((d) => (
                                  <SelectItem key={d.id} value={String(d.id)}>
                                    {d.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </Field>
                          <div className="flex items-end">
                            <Button
                              className="w-full"
                              variant={dirty ? "default" : "outline"}
                              onClick={() => saveDoctor(doc)}
                              disabled={!dirty || savingDoctor === doc.doctor_id}
                            >
                              {savingDoctor === doc.doctor_id ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <Save className="mr-2 h-4 w-4" />
                              )}
                              {dirty ? "Simpan" : "Tersimpan"}
                            </Button>
                          </div>
                        </div>
                        <div className="mt-3">
                          <Field label="Profil singkat untuk pasien (opsional)" id={`bio_${doc.doctor_id}`}>
                            <Input
                              id={`bio_${doc.doctor_id}`}
                              maxLength={500}
                              placeholder="mis. Dokter umum, 10 tahun pengalaman. Melayani keluhan anak & dewasa."
                              value={draft.bio}
                              onChange={(e) => updateDraft(doc.doctor_id, { bio: e.target.value })}
                            />
                          </Field>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Field({
  label,
  id,
  error,
  hint,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
