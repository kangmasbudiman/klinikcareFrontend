"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pill,
  PlugZap,
  RefreshCw,
  Save,
  Eye,
  FlaskConical,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createSatuSehatService,
  type SatuSehatApi,
  type EncounterFilter,
  type RemoteEncounter,
  type KfaProduct,
  type ReadinessMedicine,
  type EncounterSummary,
  type SatuSehatEncounter,
  type SatuSehatLog,
  type SatuSehatReadiness,
  type SatuSehatSettings,
  type SatuSehatSettingsPayload,
} from "@/services/satusehat.service";

function errorMessage(error: unknown, fallback: string): string {
  const data = (
    error as {
      response?: {
        data?: { message?: string; errors?: Record<string, string[]> };
      };
    }
  )?.response?.data;
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
  return first || data?.message || fallback;
}

function formatDateTime(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface PanelContext {
  svc: SatuSehatApi;
  /** Admin platform: lihat saja (tanpa ubah kredensial/kirim data). */
  readOnly: boolean;
}

const PanelCtx = createContext<PanelContext | null>(null);

function usePanel(): PanelContext {
  const ctx = useContext(PanelCtx);
  if (!ctx) throw new Error("usePanel harus di dalam SatuSehatPanel");
  return ctx;
}

/**
 * Panel integrasi SATUSEHAT: kredensial klinik, tes koneksi, penyiapan data
 * (ID IHS dokter & pasien, poli sebagai Location), pengiriman kunjungan, dan log.
 *
 * Dipakai admin klinik (/master/satusehat) dan admin platform per klinik
 * (/platform/clinics/[id]/satusehat, readOnly).
 */
export function SatuSehatPanel({
  base,
  readOnly = false,
  title = "SATUSEHAT",
  description = "Hubungkan klinik dengan platform SATUSEHAT Kemenkes dan siapkan data dokter, pasien, serta poli.",
}: {
  base?: string;
  readOnly?: boolean;
  title?: string;
  description?: string;
}) {
  const ctx = useMemo(
    () => ({ svc: createSatuSehatService(base), readOnly }),
    [base, readOnly],
  );
  return (
    <PanelCtx.Provider value={ctx}>
      <PanelBody title={title} description={description} />
    </PanelCtx.Provider>
  );
}

function PanelBody({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { svc, readOnly } = usePanel();
  const [settings, setSettings] = useState<SatuSehatSettings | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      setSettings(await svc.getSettings());
    } catch (error) {
      toast.error(errorMessage(error, "Gagal memuat pengaturan SATUSEHAT"));
    }
  }, [svc]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
          <p className="text-muted-foreground mt-1">{description}</p>
        </div>
        {settings && (
          <div className="shrink-0 whitespace-nowrap">
            <ConnectionBadge settings={settings} />
          </div>
        )}
      </div>

      <Tabs defaultValue="connection">
        <TabsList>
          <TabsTrigger value="connection">Koneksi</TabsTrigger>
          <TabsTrigger value="readiness">Kesiapan Data</TabsTrigger>
          <TabsTrigger value="encounters">Kunjungan</TabsTrigger>
          <TabsTrigger value="logs">Log</TabsTrigger>
        </TabsList>
        <TabsContent value="connection" className="mt-4">
          {!settings ? (
            <Spinner />
          ) : readOnly ? (
            <ConnectionSummary settings={settings} onChange={setSettings} />
          ) : (
            <ConnectionTab settings={settings} onChange={setSettings} />
          )}
        </TabsContent>
        <TabsContent value="readiness" className="mt-4">
          <ReadinessTab configured={!!settings?.is_configured} />
        </TabsContent>
        <TabsContent value="encounters" className="mt-4">
          <EncountersTab
            enabled={!!settings?.is_enabled && !!settings?.is_configured}
          />
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          <LogsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function ConnectionBadge({ settings }: { settings: SatuSehatSettings }) {
  if (!settings.is_configured) {
    return <Badge variant="outline">Belum diatur</Badge>;
  }
  if (settings.last_test_ok === true) {
    return (
      <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
        Terhubung ·{" "}
        {settings.environment === "production" ? "Production" : "Sandbox"}
      </Badge>
    );
  }
  if (settings.last_test_ok === false) {
    return (
      <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
        <XCircle className="mr-1 h-3.5 w-3.5" />
        Koneksi gagal
      </Badge>
    );
  }
  return <Badge variant="outline">Belum dites</Badge>;
}

function ConnectionTab({
  settings,
  onChange,
}: {
  settings: SatuSehatSettings;
  onChange: (s: SatuSehatSettings) => void;
}) {
  const { svc, readOnly } = usePanel();
  const [form, setForm] = useState<SatuSehatSettingsPayload>({
    environment: settings.environment,
    client_id: settings.client_id ?? "",
    client_secret: "",
    organization_id: settings.organization_id ?? "",
    is_enabled: settings.is_enabled,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await svc.saveSettings(form);
      onChange(res.data);
      setForm((f) => ({ ...f, client_secret: "" }));
      toast.success(res.message);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menyimpan pengaturan"));
    } finally {
      setSaving(false);
    }
  };

  const { testing, test } = useConnectionTest(onChange);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Kredensial Klinik</CardTitle>
          <CardDescription>
            Didapat dari portal SATUSEHAT untuk faskes ini. Tiap klinik memakai
            kredensialnya sendiri.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Lingkungan</Label>
            <Select
              value={form.environment}
              onValueChange={(v) =>
                setForm({
                  ...form,
                  environment: v as SatuSehatSettingsPayload["environment"],
                })
              }
            >
              <SelectTrigger className="sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sandbox">Sandbox (uji coba)</SelectItem>
                <SelectItem value="production">
                  Production (data asli)
                </SelectItem>
              </SelectContent>
            </Select>
            {form.environment === "production" && (
              <p className="flex items-center gap-1 text-xs text-amber-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                Data pasien akan dikirim ke SATUSEHAT sungguhan.
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ss-org">Organization ID</Label>
              <Input
                id="ss-org"
                value={form.organization_id}
                onChange={(e) =>
                  setForm({ ...form, organization_id: e.target.value.trim() })
                }
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ss-client">Client ID</Label>
              <Input
                id="ss-client"
                value={form.client_id}
                onChange={(e) =>
                  setForm({ ...form, client_id: e.target.value.trim() })
                }
                autoComplete="off"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ss-secret">Client Secret</Label>
            <Input
              id="ss-secret"
              type="password"
              value={form.client_secret}
              placeholder={
                settings.has_client_secret
                  ? "•••••••• tersimpan — isi hanya untuk mengganti"
                  : "Tempel Client Secret"
              }
              onChange={(e) =>
                setForm({ ...form, client_secret: e.target.value.trim() })
              }
              autoComplete="new-password"
            />
            <p className="text-xs text-muted-foreground">
              Disimpan terenkripsi dan tidak pernah ditampilkan kembali.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <p className="text-sm font-medium">Aktifkan integrasi</p>
              <p className="text-xs text-muted-foreground">
                Bila aktif, kunjungan yang selesai dikirim otomatis ke
                SATUSEHAT.
              </p>
            </div>
            <Switch
              checked={form.is_enabled}
              onCheckedChange={(v) => setForm({ ...form, is_enabled: v })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Simpan
            </Button>
            <Button
              variant="outline"
              onClick={test}
              disabled={testing || !settings.is_configured}
              title={
                settings.is_configured ? undefined : "Simpan kredensial dulu"
              }
            >
              {testing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="mr-2 h-4 w-4" />
              )}
              Tes Koneksi
            </Button>
          </div>
        </CardContent>
      </Card>

      <StatusCard settings={settings} />
    </div>
  );
}

function useConnectionTest(onChange: (s: SatuSehatSettings) => void) {
  const { svc } = usePanel();
  const [testing, setTesting] = useState(false);

  const test = async () => {
    setTesting(true);
    try {
      const res = await svc.testConnection();
      onChange(res.data);
      toast.success(res.message);
    } catch (error) {
      const data = (
        error as { response?: { data?: { data?: SatuSehatSettings } } }
      )?.response?.data?.data;
      if (data) onChange(data);
      toast.error(errorMessage(error, "Tes koneksi gagal"));
    } finally {
      setTesting(false);
    }
  };

  return { testing, test };
}

function StatusCard({ settings }: { settings: SatuSehatSettings }) {
  const { readOnly } = usePanel();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" />
          Status Koneksi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <ConnectionBadge settings={settings} />
        {settings.last_test_message && (
          <p
            className={
              settings.last_test_ok ? "text-emerald-700" : "text-red-600"
            }
          >
            {settings.last_test_message}
          </p>
        )}
        <p className="text-muted-foreground">
          Terakhir dites: {formatDateTime(settings.last_tested_at)}
        </p>
        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          {readOnly ? (
            <>
              Mode lihat saja. Kredensial dan pengiriman data diatur admin klinik
              di menu <b>Master Data → SATUSEHAT</b> klinik tersebut.
            </>
          ) : (
            <>
              Urutan: isi kredensial sandbox → Simpan → Tes Koneksi → lengkapi
              data di tab <b>Kesiapan Data</b>. Pindah ke Production setelah
              semua berjalan.
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Ringkasan kredensial untuk admin platform (tanpa form, secret tidak pernah tampil). */
function ConnectionSummary({
  settings,
  onChange,
}: {
  settings: SatuSehatSettings;
  onChange: (s: SatuSehatSettings) => void;
}) {
  const { testing, test } = useConnectionTest(onChange);
  const rows: [string, React.ReactNode][] = [
    [
      "Lingkungan",
      settings.environment === "production"
        ? "Production (data asli)"
        : "Sandbox (uji coba)",
    ],
    ["Organization ID", settings.organization_id || "-"],
    ["Client ID", settings.client_id || "-"],
    [
      "Client Secret",
      settings.has_client_secret ? "Tersimpan (terenkripsi)" : "Belum diisi",
    ],
    [
      "Integrasi",
      settings.is_enabled ? (
        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
          Aktif
        </Badge>
      ) : (
        <Badge variant="outline">Nonaktif</Badge>
      ),
    ],
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Kredensial Klinik</CardTitle>
          <CardDescription>
            Diatur oleh admin klinik. Ditampilkan tanpa Client Secret.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="divide-y rounded-lg border">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-all text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <Button
            variant="outline"
            onClick={test}
            disabled={testing || !settings.is_configured}
          >
            {testing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <PlugZap className="mr-2 h-4 w-4" />
            )}
            Tes Koneksi
          </Button>
        </CardContent>
      </Card>
      <StatusCard settings={settings} />
    </div>
  );
}

function ReadinessTab({ configured }: { configured: boolean }) {
  const { svc, readOnly } = usePanel();
  const [data, setData] = useState<SatuSehatReadiness | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await svc.getReadiness());
    } catch (error) {
      toast.error(errorMessage(error, "Gagal memuat kesiapan data"));
    }
  }, [svc]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (
    key: string,
    action: () => Promise<{ message: string }>,
  ) => {
    setBusy(key);
    try {
      const res = await action();
      toast.success(res.message);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menghubungi SATUSEHAT"));
    } finally {
      setBusy(null);
      load();
    }
  };

  /** Cari ID IHS pasien per 25, berulang sampai semua sudah dicoba. */
  const syncPatients = async () => {
    setBusy("patients");
    const total = { found: 0, not_found: 0, invalid_nik: 0, errors: 0 };
    let afterId = 0;
    try {
      for (let i = 0; i < 200; i++) {
        const res = await svc.syncPatientsBatch(afterId);
        total.found += res.data.found;
        total.not_found += res.data.not_found;
        total.invalid_nik += res.data.invalid_nik;
        total.errors += res.data.errors.length;
        if (
          res.data.errors.length > 0 ||
          res.data.remaining === 0 ||
          res.data.last_id === afterId
        )
          break;
        afterId = res.data.last_id;
      }
      const parts = [`${total.found} pasien ditemukan`];
      if (total.not_found) parts.push(`${total.not_found} tidak ditemukan`);
      if (total.invalid_nik) parts.push(`${total.invalid_nik} NIK tidak valid`);
      if (total.errors) parts.push(`${total.errors} gagal (lihat tab Log)`);
      (total.errors ? toast.warning : toast.success)(parts.join(", "));
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menghubungi SATUSEHAT"));
    } finally {
      setBusy(null);
      load();
    }
  };

  if (!data) return <Spinner />;

  const doctorsReady = data.doctors.filter(
    (d) => d.satusehat_practitioner_id,
  ).length;
  const deptsReady = data.departments.filter(
    (d) => d.satusehat_location_id,
  ).length;
  const medsReady = data.medicines.filter((m) => m.kfa_code).length;

  return (
    <div className="space-y-6">
      {!configured && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4" />
          {readOnly
            ? "Klinik ini belum mengisi kredensial SATUSEHAT."
            : "Simpan kredensial SATUSEHAT di tab Koneksi sebelum sinkronisasi."}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          title="Dokter punya ID IHS"
          value={`${doctorsReady}/${data.doctors.length}`}
          ok={data.doctors.length > 0 && doctorsReady === data.doctors.length}
        />
        <Stat
          title="Pasien punya ID IHS"
          value={`${data.patients.with_ihs}/${data.patients.total}`}
          hint={`${data.patients.with_nik} pasien sudah ber-NIK`}
          ok={
            data.patients.total > 0 &&
            data.patients.with_ihs === data.patients.total
          }
        />
        <Stat
          title="Poli terdaftar (Location)"
          value={`${deptsReady}/${data.departments.length}`}
          ok={
            data.departments.length > 0 &&
            deptsReady === data.departments.length
          }
        />
        <Stat
          title="Obat punya kode KFA"
          value={`${medsReady}/${data.medicines.length}`}
          hint="Syarat resep & penyerahan obat"
          ok={data.medicines.length > 0 && medsReady === data.medicines.length}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Dokter (Practitioner)</CardTitle>
            <CardDescription>
              ID IHS dicari dari NIK dokter. Isi NIK di menu{" "}
              {readOnly ? (
                <b>Daftar User</b>
              ) : (
                <Link href="/users" className="text-primary hover:underline">
                  Daftar User
                </Link>
              )}
              .
            </CardDescription>
          </div>
          {!readOnly && (
            <Button
              size="sm"
              variant="outline"
              disabled={!configured || busy !== null}
              onClick={() => run("doctors", svc.syncAllPractitioners)}
            >
              {busy === "doctors" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Cari semua
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>NIK</TableHead>
                <TableHead>ID IHS</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.doctors.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    Belum ada user dengan role dokter.
                  </TableCell>
                </TableRow>
              ) : (
                data.doctors.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.name}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {d.nik || (
                        <span className="text-amber-600">Belum diisi</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {d.satusehat_practitioner_id ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {!readOnly && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!configured || !d.nik || busy !== null}
                          onClick={() =>
                            run(`doctor-${d.id}`, () =>
                              svc.syncPractitioner(d.id),
                            )
                          }
                        >
                          {busy === `doctor-${d.id}` && (
                            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                          )}
                          Cari
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Pasien (Patient)</CardTitle>
            <CardDescription>
              ID IHS dicari dari NIK pasien yang belum punya ID IHS, 25 pasien
              per putaran sampai selesai.
            </CardDescription>
          </div>
          {!readOnly && (
            <Button
              size="sm"
              variant="outline"
              disabled={!configured || busy !== null}
              onClick={syncPatients}
            >
              {busy === "patients" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Cari ID IHS pasien
            </Button>
          )}
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Poli (Location)</CardTitle>
            <CardDescription>
              Setiap poli aktif didaftarkan sebagai lokasi pelayanan klinik.
            </CardDescription>
          </div>
          {!readOnly && (
            <Button
              size="sm"
              variant="outline"
              disabled={!configured || busy !== null}
              onClick={() => run("depts", svc.syncAllLocations)}
            >
              {busy === "depts" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Daftarkan semua
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Poli</TableHead>
                <TableHead>Kode</TableHead>
                <TableHead>ID Location</TableHead>
                <TableHead className="w-32" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.departments.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">
                    {d.name}
                    {!d.is_active && (
                      <Badge variant="outline" className="ml-2 text-[10px]">
                        Nonaktif
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{d.code}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {d.satusehat_location_id ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    {!readOnly && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!configured || busy !== null}
                        onClick={() =>
                          run(`dept-${d.id}`, () => svc.syncLocation(d.id))
                        }
                      >
                        {busy === `dept-${d.id}` && (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        )}
                        {d.satusehat_location_id ? "Perbarui" : "Daftarkan"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <MedicinesKfaCard
        medicines={data.medicines}
        configured={configured}
        onChanged={load}
      />
    </div>
  );
}

/** Obat aktif klinik beserta kode KFA (wajib untuk Medication/MedicationRequest). */
function MedicinesKfaCard({
  medicines,
  configured,
  onChanged,
}: {
  medicines: ReadinessMedicine[];
  configured: boolean;
  onChanged: () => void;
}) {
  const { readOnly } = usePanel();
  const [picking, setPicking] = useState<ReadinessMedicine | null>(null);
  const [filter, setFilter] = useState<"all" | "missing">("missing");
  const rows = filter === "missing" ? medicines.filter((m) => !m.kfa_code) : medicines;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Obat (Kode KFA)</CardTitle>
          <CardDescription>
            Resep & penyerahan obat hanya terkirim untuk obat yang punya kode KFA
            (Kamus Farmasi & Alat Kesehatan Kemenkes).
          </CardDescription>
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <SelectTrigger className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="missing">Belum ber-KFA</SelectItem>
            <SelectItem value="all">Semua obat</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Obat</TableHead>
              <TableHead>Satuan</TableHead>
              <TableHead>Kode KFA</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  {filter === "missing" ? "Semua obat aktif sudah punya kode KFA." : "Belum ada obat aktif."}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <div className="font-medium">{m.name}</div>
                    {m.generic_name && <div className="text-xs text-muted-foreground">{m.generic_name}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{m.unit ?? "-"}</TableCell>
                  <TableCell>
                    {m.kfa_code ? (
                      <div>
                        <span className="font-mono text-xs">{m.kfa_code}</span>
                        <div className="text-xs text-muted-foreground">{m.kfa_name}</div>
                      </div>
                    ) : (
                      <span className="text-xs text-amber-600">Belum diisi</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {!readOnly && (
                      <Button size="sm" variant="ghost" disabled={!configured} onClick={() => setPicking(m)}>
                        <Search className="mr-1 h-3.5 w-3.5" />
                        {m.kfa_code ? "Ganti" : "Cari KFA"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>

      <KfaPickerDialog
        medicine={picking}
        onClose={() => setPicking(null)}
        onSaved={() => {
          setPicking(null);
          onChanged();
        }}
      />
    </Card>
  );
}

function KfaPickerDialog({
  medicine,
  onClose,
  onSaved,
}: {
  medicine: ReadinessMedicine | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { svc } = usePanel();
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<KfaProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (medicine) {
      setKeyword(medicine.generic_name || medicine.name);
      setResults(null);
    }
  }, [medicine]);

  const search = async () => {
    if (keyword.trim().length < 3) {
      toast.error("Ketik minimal 3 huruf");
      return;
    }
    setSearching(true);
    try {
      setResults(await svc.searchKfa(keyword.trim()));
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mencari di katalog KFA"));
    } finally {
      setSearching(false);
    }
  };

  const save = async (kfa: { kfa_code: string | null; kfa_name: string | null }) => {
    if (!medicine) return;
    setSaving(kfa.kfa_code ?? "clear");
    try {
      const res = await svc.setMedicineKfa(medicine.id, kfa);
      toast.success(res.message);
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menyimpan kode KFA"));
    } finally {
      setSaving(null);
    }
  };

  return (
    <Dialog open={!!medicine} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Kode KFA · {medicine?.name}</DialogTitle>
          <DialogDescription>
            Cari produk di katalog KFA Kemenkes, lalu pilih yang sesuai (zat aktif, kekuatan, dan bentuk sediaan).
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="mis. paracetamol 500 mg tablet"
            autoFocus
          />
          <Button type="submit" disabled={searching}>
            {searching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
            Cari
          </Button>
        </form>

        {results && (
          <div className="space-y-2">
            {results.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tidak ditemukan. Coba kata kunci lain, mis. nama zat aktif + kekuatan.
              </p>
            ) : (
              results.map((r) => (
                <div key={r.kfa_code} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{r.kfa_code}</span>
                      {r.dosage_form && <> · {r.dosage_form}</>}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={medicine?.kfa_code === r.kfa_code ? "secondary" : "default"}
                    disabled={saving !== null}
                    onClick={() => save({ kfa_code: r.kfa_code, kfa_name: r.name })}
                  >
                    {saving === r.kfa_code && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
                    {medicine?.kfa_code === r.kfa_code ? "Terpilih" : "Pilih"}
                  </Button>
                </div>
              ))
            )}
          </div>
        )}

        {medicine?.kfa_code && (
          <Button
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={saving !== null}
            onClick={() => save({ kfa_code: null, kfa_name: null })}
          >
            Hapus kode KFA
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({
  title,
  value,
  hint,
  ok,
}: {
  title: string;
  value: string;
  hint?: string;
  ok: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{title}</p>
          {ok ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          )}
        </div>
        <p className="mt-1 text-2xl font-bold">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

const ENCOUNTER_BADGE: Record<string, { label: string; className: string }> = {
  sent: {
    label: "Terkirim",
    className: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
  },
  failed: {
    label: "Gagal",
    className: "bg-red-100 text-red-700 hover:bg-red-100",
  },
  pending: {
    label: "Menunggu",
    className: "bg-amber-100 text-amber-700 hover:bg-amber-100",
  },
  sending: {
    label: "Mengirim",
    className: "bg-sky-100 text-sky-700 hover:bg-sky-100",
  },
  unsent: {
    label: "Belum dikirim",
    className: "bg-muted text-muted-foreground hover:bg-muted",
  },
};

function EncountersTab({ enabled }: { enabled: boolean }) {
  const { svc, readOnly } = usePanel();
  const [rows, setRows] = useState<SatuSehatEncounter[] | null>(null);
  const [summary, setSummary] = useState<EncounterSummary | null>(null);
  const [status, setStatus] = useState<EncounterFilter>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [batch, setBatch] = useState<{ sent: number; failed: number } | null>(
    null,
  );
  const [viewing, setViewing] = useState<SatuSehatEncounter | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await svc.getEncounters({
        page,
        status,
        search: query || undefined,
      });
      setRows(res.data);
      setSummary(res.summary);
      setLastPage(res.meta.last_page);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal memuat kunjungan"));
    }
  }, [svc, page, status, query]);

  useEffect(() => {
    load();
  }, [load]);

  const sendDispense = async (row: SatuSehatEncounter) => {
    setSendingId(row.id);
    try {
      const res = await svc.sendDispense(row.id);
      toast.success(res.message);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mengirim penyerahan obat"));
    } finally {
      setSendingId(null);
      load();
    }
  };

  const sendResults = async (row: SatuSehatEncounter) => {
    setSendingId(row.id);
    try {
      const res = await svc.sendResults(row.id);
      toast.success(res.message);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mengirim hasil pemeriksaan"));
    } finally {
      setSendingId(null);
      load();
    }
  };

  const sendOne = async (row: SatuSehatEncounter) => {
    setSendingId(row.id);
    try {
      const res = await svc.sendEncounter(row.id);
      toast.success(res.message);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal mengirim kunjungan"));
    } finally {
      setSendingId(null);
      load();
    }
  };

  const sendAll = async () => {
    let afterId = 0;
    const total = { sent: 0, failed: 0 };
    setBatch(total);
    try {
      // Server memproses 10 kunjungan per panggilan
      for (;;) {
        const res = await svc.sendEncounterBatch(afterId);
        total.sent += res.data.sent;
        total.failed += res.data.failed;
        setBatch({ ...total });
        if (res.data.remaining === 0 || res.data.last_id === afterId) break;
        afterId = res.data.last_id;
      }
      const message = `${total.sent} kunjungan terkirim, ${total.failed} gagal.`;
      if (total.failed) {
        toast.warning(message + " Lihat kolom keterangan untuk penyebabnya.");
      } else {
        toast.success(message);
      }
    } catch (error) {
      toast.error(errorMessage(error, "Pengiriman massal terhenti"));
    } finally {
      setBatch(null);
      load();
    }
  };

  const outstanding = summary
    ? summary.unsent + summary.failed + summary.pending
    : 0;

  return (
    <div className="space-y-4">
      {!enabled && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {readOnly
              ? "Integrasi klinik ini belum aktif. Kunjungan baru tidak dikirim ke SATUSEHAT."
              : 'Integrasi belum aktif. Kunjungan baru tidak dikirim otomatis sampai kredensial diisi dan "Aktifkan integrasi" dinyalakan di tab Koneksi.'}
          </p>
        </div>
      )}

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat title="Terkirim" value={String(summary.sent)} ok />
          <Stat
            title="Gagal"
            value={String(summary.failed)}
            ok={summary.failed === 0}
            hint="Dicoba ulang otomatis"
          />
          <Stat
            title="Menunggu"
            value={String(summary.pending)}
            ok
            hint="Dikirim di latar belakang"
          />
          <Stat
            title="Belum dikirim"
            value={String(summary.unsent)}
            ok={summary.unsent === 0}
            hint="Sebelum integrasi aktif"
          />
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-base">Kunjungan ke SATUSEHAT</CardTitle>
            <CardDescription>
              Kunjungan yang selesai dikirim otomatis: Encounter, diagnosis ICD-10, tindakan ICD-9-CM, tanda vital, resep &amp; penyerahan obat (KFA), serta hasil lab/radiologi (LOINC).
            </CardDescription>
          </div>
          {!readOnly && (
            <Button
              onClick={sendAll}
              disabled={!enabled || !!batch || outstanding === 0}
              className="whitespace-nowrap"
            >
              {batch ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              {batch
                ? `Mengirim… (${batch.sent + batch.failed})`
                : `Kirim yang tertunda (${outstanding})`}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <form
              className="relative flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setQuery(search.trim());
              }}
            >
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama pasien atau no. rekam medis, lalu Enter"
                className="pl-9"
              />
            </form>
            <Select
              value={status}
              onValueChange={(v) => {
                setPage(1);
                setStatus(v as EncounterFilter);
              }}
            >
              <SelectTrigger className="sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua status</SelectItem>
                <SelectItem value="failed">Gagal</SelectItem>
                <SelectItem value="pending">Menunggu</SelectItem>
                <SelectItem value="unsent">Belum dikirim</SelectItem>
                <SelectItem value="sent">Terkirim</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="icon"
              variant="outline"
              onClick={load}
              aria-label="Muat ulang kunjungan"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          {!rows ? (
            <Spinner />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kunjungan</TableHead>
                    <TableHead>Pasien</TableHead>
                    <TableHead>Dokter / Poli</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center text-muted-foreground"
                      >
                        Tidak ada kunjungan selesai yang cocok dengan saringan ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => {
                      const badge =
                        ENCOUNTER_BADGE[row.satusehat_status ?? "unsent"];
                      const canSend =
                        !readOnly &&
                        enabled &&
                        row.satusehat_status !== "sent" &&
                        row.satusehat_status !== "sending";
                      return (
                        <TableRow key={row.id}>
                          <TableCell>
                            <div className="whitespace-nowrap font-medium">
                              {row.record_number}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {formatDateTime(row.completed_at)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>{row.patient?.name ?? "-"}</div>
                            <div className="text-xs text-muted-foreground">
                              {row.patient?.medical_record_number}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>{row.doctor?.name ?? "-"}</div>
                            <div className="text-xs text-muted-foreground">
                              {row.department?.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={`whitespace-nowrap ${badge.className}`}
                            >
                              {badge.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="min-w-56 max-w-sm text-xs text-muted-foreground">
                            {row.satusehat_status === "sent" ? (
                              <div className="space-y-1.5">
                                <span title="ID Encounter SATUSEHAT">
                                  {formatDateTime(row.satusehat_sent_at)}
                                  <br />
                                  <span className="font-mono">
                                    {row.satusehat_encounter_id}
                                  </span>
                                </span>
                                <SentDetails row={row} />
                              </div>
                            ) : (
                              <>
                                {row.satusehat_error ?? "-"}
                                {row.satusehat_attempts > 0 &&
                                  row.satusehat_status === "failed" && (
                                    <div className="mt-0.5">
                                      Percobaan: {row.satusehat_attempts}x
                                    </div>
                                  )}
                              </>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {row.satusehat_status === "sent" &&
                              row.satusehat_encounter_id && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setViewing(row)}
                                  className="whitespace-nowrap"
                                >
                                  <Eye className="mr-1 h-3.5 w-3.5" />
                                  Lihat di SATUSEHAT
                                </Button>
                              )}
                            {!readOnly &&
                              enabled &&
                              row.satusehat_status === "sent" &&
                              row.dispense &&
                              row.dispense.sent < row.dispense.total && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={sendingId !== null || !!batch}
                                  onClick={() => sendDispense(row)}
                                  className="ml-2 mt-1 whitespace-nowrap"
                                >
                                  {sendingId === row.id ? (
                                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Pill className="mr-1 h-3.5 w-3.5" />
                                  )}
                                  Kirim obat
                                </Button>
                              )}
                            {!readOnly &&
                              enabled &&
                              row.satusehat_status === "sent" &&
                              row.results &&
                              row.results.sent < row.results.total && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={sendingId !== null || !!batch}
                                  onClick={() => sendResults(row)}
                                  className="ml-2 mt-1 whitespace-nowrap"
                                >
                                  {sendingId === row.id ? (
                                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <FlaskConical className="mr-1 h-3.5 w-3.5" />
                                  )}
                                  Kirim hasil lab
                                </Button>
                              )}
                            {canSend && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={sendingId !== null || !!batch}
                                onClick={() => sendOne(row)}
                                className="whitespace-nowrap"
                              >
                                {sendingId === row.id ? (
                                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Send className="mr-1 h-3.5 w-3.5" />
                                )}
                                {row.satusehat_status === "failed"
                                  ? "Kirim ulang"
                                  : "Kirim"}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              {lastPage > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <span>
                    {page} / {lastPage}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= lastPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <RemoteEncounterDialog row={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

/** Nama tanda vital (LOINC) dalam bahasa Indonesia. */
const VITAL_LABELS: Record<string, string> = {
  "8480-6": "Tekanan darah sistolik",
  "8462-4": "Tekanan darah diastolik",
  "8867-4": "Denyut nadi",
  "9279-1": "Frekuensi napas",
  "8310-5": "Suhu tubuh",
  "59408-5": "Saturasi oksigen",
  "29463-7": "Berat badan",
  "8302-2": "Tinggi badan",
};

const VITAL_ORDER = Object.keys(VITAL_LABELS);

const VITAL_UNITS: Record<string, string> = {
  "beats/minute": "x/menit",
  "breaths/minute": "x/menit",
  C: "°C",
};

const ENCOUNTER_STATUS_LABELS: Record<string, string> = {
  finished: "Selesai",
  "in-progress": "Sedang berlangsung",
  arrived: "Datang",
  cancelled: "Dibatalkan",
};

/** Rincian resource terkirim, peringatan (obat tanpa KFA), dan status penyerahan obat. */
function SentDetails({ row }: { row: SatuSehatEncounter }) {
  const chips = Object.entries(row.resources ?? {}).filter(([t]) => t !== "Encounter");
  return (
    <>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {chips.map(([type, count]) => (
            <span key={type} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground/80">
              {type}
              {count > 1 && ` ×${count}`}
            </span>
          ))}
        </div>
      )}
      {row.dispense && (
        <div
          className={
            row.dispense.failed > 0
              ? "text-red-600"
              : row.dispense.sent === row.dispense.total
                ? "text-emerald-700"
                : "text-amber-600"
          }
        >
          Penyerahan obat: {row.dispense.sent}/{row.dispense.total} terkirim
          {row.dispense.error && <div className="mt-0.5">{row.dispense.error}</div>}
        </div>
      )}
      {row.results && (
        <div
          className={
            row.results.failed > 0
              ? "text-red-600"
              : row.results.sent === row.results.total
                ? "text-emerald-700"
                : "text-amber-600"
          }
        >
          Hasil lab/radiologi: {row.results.sent}/{row.results.total} terkirim
          {row.results.error && <div className="mt-0.5">{row.results.error}</div>}
        </div>
      )}
      {row.warnings?.map((w) => (
        <div key={w} className="flex items-start gap-1 text-amber-600">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          {w}
        </div>
      ))}
    </>
  );
}

function RemoteEncounterDialog({
  row,
  onClose,
}: {
  row: SatuSehatEncounter | null;
  onClose: () => void;
}) {
  const { svc, readOnly } = usePanel();
  const [data, setData] = useState<RemoteEncounter | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!row) return;
    let cancelled = false;
    setData(null);
    setError(null);
    svc
      .getRemoteEncounter(row.id)
      .then((res) => !cancelled && setData(res))
      .catch(
        (e) =>
          !cancelled &&
          setError(errorMessage(e, "Gagal mengambil data dari SATUSEHAT")),
      );
    return () => {
      cancelled = true;
    };
  }, [svc, row]);

  const enc = data?.encounter;
  const observations = data
    ? [...data.observations].sort(
        (a, b) =>
          VITAL_ORDER.indexOf(a.code ?? "") - VITAL_ORDER.indexOf(b.code ?? ""),
      )
    : [];

  return (
    <Dialog open={!!row} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Data di SATUSEHAT</DialogTitle>
          <DialogDescription>
            Diambil langsung dari server Kemenkes untuk kunjungan{" "}
            {row?.record_number}.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        ) : !data || !enc ? (
          <Spinner />
        ) : (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                Tersimpan di SATUSEHAT
              </Badge>
              <Badge variant="outline">
                {data.environment === "production" ? "Production" : "Sandbox"}
              </Badge>
              {enc.last_updated && (
                <span className="text-xs text-muted-foreground">
                  Diperbarui {formatDateTime(enc.last_updated)}
                </span>
              )}
            </div>

            <section>
              <h3 className="mb-2 font-semibold">Kunjungan (Encounter)</h3>
              <dl className="grid gap-x-6 gap-y-2 rounded-lg border p-3 sm:grid-cols-2">
                <RemoteField label="ID Encounter" value={enc.id} mono />
                <RemoteField
                  label="Status"
                  value={
                    ENCOUNTER_STATUS_LABELS[enc.status ?? ""] ?? enc.status
                  }
                />
                <RemoteField
                  label="Pasien"
                  value={enc.patient?.display}
                  sub={enc.patient?.reference}
                />
                <RemoteField
                  label="Dokter"
                  value={enc.practitioner?.display}
                  sub={enc.practitioner?.reference}
                />
                <RemoteField
                  label="Poli"
                  value={enc.location?.display}
                  sub={enc.location?.reference}
                />
                <RemoteField
                  label="Jenis"
                  value={enc.class === "ambulatory" ? "Rawat jalan" : enc.class}
                />
                <RemoteField
                  label="Mulai"
                  value={formatDateTime(enc.period_start)}
                />
                <RemoteField
                  label="Selesai"
                  value={formatDateTime(enc.period_end)}
                />
              </dl>
            </section>

            <section>
              <h3 className="mb-2 font-semibold">Diagnosis (Condition)</h3>
              {data.conditions.length === 0 ? (
                <p className="text-muted-foreground">
                  Tidak ada diagnosis tersimpan.
                </p>
              ) : (
                <ul className="space-y-2">
                  {data.conditions.map((c) => (
                    <li
                      key={c.id ?? c.code}
                      className="flex items-start gap-3 rounded-lg border p-3"
                    >
                      <Badge variant="outline" className="font-mono">
                        {c.code}
                      </Badge>
                      <span>{c.display}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="mb-2 font-semibold">Tanda Vital (Observation)</h3>
              {observations.length === 0 ? (
                <p className="text-muted-foreground">
                  Tidak ada tanda vital tersimpan.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {observations.map((o) => (
                    <div
                      key={o.id ?? o.code}
                      className="flex items-center justify-between rounded-lg border px-3 py-2"
                    >
                      <span className="text-muted-foreground">
                        {VITAL_LABELS[o.code ?? ""] ?? o.display}
                      </span>
                      <span className="font-semibold">
                        {o.value ?? "-"} {VITAL_UNITS[o.unit ?? ""] ?? o.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RemoteField({
  label,
  value,
  sub,
  mono,
}: {
  label: string;
  value?: string | null;
  sub?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`break-all ${mono ? "font-mono text-xs" : "font-medium"}`}>
        {value || "-"}
      </dd>
      {sub && (
        <dd className="break-all font-mono text-[11px] text-muted-foreground">
          {sub}
        </dd>
      )}
    </div>
  );
}

function LogsTab() {
  const { svc, readOnly } = usePanel();
  const [logs, setLogs] = useState<SatuSehatLog[] | null>(null);
  const [status, setStatus] = useState<"all" | "success" | "failed">("all");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const load = useCallback(async () => {
    try {
      const res = await svc.getLogs({
        page,
        status: status === "all" ? undefined : status,
      });
      setLogs(res.data);
      setLastPage(res.meta.last_page);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal memuat log"));
    }
  }, [svc, page, status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base">Riwayat Panggilan API</CardTitle>
          <CardDescription>
            Setiap permintaan ke SATUSEHAT beserta hasilnya.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Select
            value={status}
            onValueChange={(v) => {
              setPage(1);
              setStatus(v as typeof status);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua</SelectItem>
              <SelectItem value="success">Berhasil</SelectItem>
              <SelectItem value="failed">Gagal</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="icon"
            variant="outline"
            onClick={load}
            aria-label="Muat ulang log"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {!logs ? (
          <Spinner />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Aksi</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Keterangan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground"
                    >
                      Belum ada panggilan ke SATUSEHAT.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(log.created_at)}
                      </TableCell>
                      <TableCell>{log.resource_type}</TableCell>
                      <TableCell className="text-xs">
                        {log.http_method} · {log.action}
                      </TableCell>
                      <TableCell>
                        {log.success ? (
                          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                            {log.status_code ?? "OK"}
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-700 hover:bg-red-100">
                            {log.status_code ?? "Gagal"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="max-w-md text-xs text-muted-foreground">
                        {log.error_message ?? `${log.duration_ms ?? 0} ms`}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {lastPage > 1 && (
              <div className="mt-4 flex items-center justify-end gap-2 text-sm">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Sebelumnya
                </Button>
                <span>
                  {page} / {lastPage}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= lastPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
