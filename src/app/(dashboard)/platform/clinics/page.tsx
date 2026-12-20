"use client";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  CheckCircle,
  Clock,
  Loader2,
  Pencil,
  PlugZap,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import platformService, {
  type ClinicPlan,
  type CreateClinicPayload,
  type PlatformClinic,
  type PlatformStats,
} from "@/services/platform.service";
import { ClinicTypeModulePicker } from "@/components/clinic/clinic-type-module-picker";
import { ALL_MODULES, CLINIC_TYPES, type ClinicModule } from "@/lib/clinic-modules";

const PLAN_LABELS: Record<ClinicPlan, string> = {
  trial: "Trial",
  perintis: "Perintis (Rp199rb)",
  basic: "Klinik (Rp249rb)",
  pro: "Klinik Plus (Rp499rb)",
};

function typeLabel(type?: string) {
  return CLINIC_TYPES.find((t) => t.key === type)?.label ?? "Klinik Umum";
}

function formatDate(value: string | null) {
  if (!value) return "Tanpa batas";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function apiError(error: unknown, fallback: string) {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
    ?.response?.data;
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
  return first || data?.message || fallback;
}

function StatusBadge({ clinic }: { clinic: PlatformClinic }) {
  if (!clinic.is_active) return <Badge variant="error">Nonaktif</Badge>;
  if (!clinic.is_subscription_valid) return <Badge variant="warning">Langganan habis</Badge>;
  return <Badge variant="success">Aktif</Badge>;
}

const emptyForm: CreateClinicPayload = {
  code: "",
  name: "",
  plan: "trial",
  subscription_ends_at: "",
  contact_name: "",
  contact_phone: "",
  contact_email: "",
  admin_name: "",
  admin_email: "",
  admin_password: "",
};

export default function PlatformClinicsPage() {
  const [clinics, setClinics] = useState<PlatformClinic[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateClinicPayload>(emptyForm);
  const [editing, setEditing] = useState<PlatformClinic | null>(null);
  // Peta paket → modul (untuk menandai add-on di dialog ubah klinik)
  const [planMatrix, setPlanMatrix] = useState<Record<ClinicPlan, ClinicModule[]> | null>(null);
  useEffect(() => {
    platformService.getPlanModules().then((d) => setPlanMatrix(d.matrix)).catch(() => {});
  }, []);

  /** Ganti paket di dialog: modul paket baru langsung dicentang. */
  const changePlan = (plan: ClinicPlan) => {
    if (!editing) return;
    const before = planMatrix?.[editing.plan] ?? [];
    const after = planMatrix?.[plan] ?? [];
    const current = editing.modules ?? ALL_MODULES;
    const added = after.filter((m) => !before.includes(m) && !current.includes(m));
    setEditing({ ...editing, plan, modules: [...current, ...added] });
  };
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, s] = await Promise.all([
        platformService.getClinics({ search: search || undefined, page }),
        platformService.getStats(),
      ]);
      setClinics(list.data);
      setLastPage(list.meta.last_page);
      setStats(s);
    } catch (error) {
      toast.error(apiError(error, "Gagal memuat daftar klinik"));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const submitCreate = async () => {
    setSaving(true);
    try {
      const clinic = await platformService.createClinic({
        ...form,
        code: form.code.trim().toUpperCase(),
        subscription_ends_at: form.subscription_ends_at || null,
      });
      toast.success(`${clinic.name} terdaftar. Admin klinik bisa langsung login.`);
      setCreateOpen(false);
      setForm(emptyForm);
      load();
    } catch (error) {
      toast.error(apiError(error, "Gagal mendaftarkan klinik"));
    } finally {
      setSaving(false);
    }
  };

  const submitEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await platformService.updateClinic(editing.id, {
        name: editing.name,
        plan: editing.plan,
        is_active: editing.is_active,
        subscription_ends_at: editing.subscription_ends_at || null,
        contact_name: editing.contact_name,
        contact_phone: editing.contact_phone,
        contact_email: editing.contact_email || null,
        notes: editing.notes,
        type: editing.type ?? "umum",
        modules: editing.modules ?? ALL_MODULES,
      });
      toast.success("Data klinik diperbarui");
      setEditing(null);
      load();
    } catch (error) {
      toast.error(apiError(error, "Gagal menyimpan"));
    } finally {
      setSaving(false);
    }
  };

  const statCards = [
    { label: "Total Klinik", value: stats?.total, icon: Building2, color: "text-blue-600 bg-blue-50" },
    { label: "Aktif", value: stats?.active, icon: CheckCircle, color: "text-green-600 bg-green-50" },
    { label: "Habis ≤ 14 hari", value: stats?.expiring_14_days, icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "Langganan Habis", value: stats?.expired, icon: AlertTriangle, color: "text-red-600 bg-red-50" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Klinik Pelanggan</h1>
          <p className="text-muted-foreground">
            Kelola klinik yang memakai Clinexa, status, dan masa langganannya.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Daftarkan Klinik
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${c.color}`}>
                <c.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className="text-2xl font-bold">{c.value ?? "–"}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Cari nama atau kode klinik"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Klinik</TableHead>
                  <TableHead>Paket</TableHead>
                  <TableHead>Berlaku s.d.</TableHead>
                  <TableHead className="text-right">Staf</TableHead>
                  <TableHead className="text-right">Pasien</TableHead>
                  <TableHead className="text-right">Antrian 30 hr</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin inline" />
                    </TableCell>
                  </TableRow>
                ) : clinics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10 text-muted-foreground">
                      Belum ada klinik
                    </TableCell>
                  </TableRow>
                ) : (
                  clinics.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/platform/clinics/${c.id}/satusehat`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {c.name}
                        </Link>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{c.code}</span>
                          <span>· {typeLabel(c.type)}</span>
                          {c.registered_via === "self_signup" && (
                            <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                              Daftar mandiri
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {PLAN_LABELS[c.plan] ?? c.plan}
                        {(c.extra_modules?.length ?? 0) > 0 && (
                          <span
                            className="ml-1.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
                            title={`Add-on: ${c.extra_modules?.join(", ")}`}
                          >
                            +{c.extra_modules?.length} add-on
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{formatDate(c.subscription_ends_at)}</TableCell>
                      <TableCell className="text-right">{c.staff_count ?? 0}</TableCell>
                      <TableCell className="text-right">{c.patient_count ?? 0}</TableCell>
                      <TableCell className="text-right">{c.queues_last_30_days ?? 0}</TableCell>
                      <TableCell>
                        <StatusBadge clinic={c} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <Button variant="ghost" size="icon" asChild>
                          <Link
                            href={`/platform/clinics/${c.id}/satusehat`}
                            aria-label={`SATUSEHAT ${c.name}`}
                            title="Lihat panel SATUSEHAT"
                          >
                            <PlugZap className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah ${c.name}`}
                          onClick={() =>
                            setEditing({
                              ...c,
                              // Mulai dari modul yang benar-benar aktif (sudah dibatasi paket)
                              modules: c.active_modules ?? c.modules ?? null,
                              subscription_ends_at: c.subscription_ends_at?.slice(0, 10) ?? null,
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {lastPage > 1 && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Sebelumnya
              </Button>
              <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
                Berikutnya
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daftarkan klinik baru */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Daftarkan Klinik Baru</DialogTitle>
            <DialogDescription>
              Klinik langsung aktif dengan pengaturan awal dan satu akun admin.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="code">Kode</Label>
                <Input
                  id="code"
                  placeholder="SEHAT"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="name">Nama Klinik</Label>
                <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Kode dipakai pasien saat aktivasi aplikasi dan di alamat kiosk (huruf, angka, tanda minus).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Paket</Label>
                <Select value={form.plan} onValueChange={(v) => setForm({ ...form, plan: v as ClinicPlan })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PLAN_LABELS).map(([v, l]) => (
                      <SelectItem key={v} value={v}>
                        {l}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="until">Berlaku s.d.</Label>
                <Input
                  id="until"
                  type="date"
                  value={form.subscription_ends_at ?? ""}
                  onChange={(e) => setForm({ ...form, subscription_ends_at: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="contact_name">Kontak</Label>
                <Input id="contact_name" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact_phone">Telepon</Label>
                <Input id="contact_phone" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
              </div>
            </div>
            <div className="rounded-lg border p-3 space-y-3">
              <p className="text-sm font-medium">Akun admin klinik</p>
              <div className="space-y-1.5">
                <Label htmlFor="admin_name">Nama</Label>
                <Input id="admin_name" value={form.admin_name} onChange={(e) => setForm({ ...form, admin_name: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="admin_email">Email</Label>
                  <Input id="admin_email" type="email" value={form.admin_email} onChange={(e) => setForm({ ...form, admin_email: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin_password">Password awal</Label>
                  <Input
                    id="admin_password"
                    type="password"
                    autoComplete="new-password"
                    value={form.admin_password}
                    onChange={(e) => setForm({ ...form, admin_password: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button onClick={submitCreate} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Daftarkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ubah status / langganan */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle>{editing.name}</DialogTitle>
                <DialogDescription>Kode klinik: {editing.code}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="e_name">Nama Klinik</Label>
                  <Input id="e_name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Paket</Label>
                    <Select value={editing.plan} onValueChange={(v) => changePlan(v as ClinicPlan)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(PLAN_LABELS).map(([v, l]) => (
                          <SelectItem key={v} value={v}>
                            {l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="e_until">Berlaku s.d.</Label>
                    <Input
                      id="e_until"
                      type="date"
                      value={editing.subscription_ends_at ?? ""}
                      onChange={(e) => setEditing({ ...editing, subscription_ends_at: e.target.value || null })}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">Klinik aktif</p>
                    <p className="text-xs text-muted-foreground">
                      Bila dimatikan, semua staf dan pasien klinik ini tidak bisa memakai aplikasi.
                    </p>
                  </div>
                  <Switch
                    checked={editing.is_active}
                    onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                  />
                </div>
                <div className="rounded-lg border p-3">
                  <ClinicTypeModulePicker
                    compact
                    type={editing.type ?? "umum"}
                    modules={editing.modules ?? ALL_MODULES}
                    planModules={planMatrix?.[editing.plan]}
                    onChange={(t, m) => setEditing({ ...editing, type: t, modules: m })}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="e_contact">Kontak</Label>
                    <Input id="e_contact" value={editing.contact_name ?? ""} onChange={(e) => setEditing({ ...editing, contact_name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="e_phone">Telepon</Label>
                    <Input id="e_phone" value={editing.contact_phone ?? ""} onChange={(e) => setEditing({ ...editing, contact_phone: e.target.value })} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Batal
                </Button>
                <Button onClick={submitEdit} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Simpan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
