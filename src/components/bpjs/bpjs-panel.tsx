"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  PlugZap,
  RefreshCw,
  Save,
  Send,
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
import { getApiErrorMessage } from "@/lib/api-error";
import { localDateString } from "@/lib/utils";
import { BpjsCheckButton } from "@/components/bpjs/bpjs-check-button";
import {
  bpjsService,
  type BpjsLog,
  type BpjsMapping,
  type BpjsReference,
  type BpjsSettings,
  type BpjsSettingsPayload,
  type BpjsSyncStatus,
  type BpjsVisit,
  type BpjsVisitCounts,
  type BpjsVisitFilter,
} from "@/services/bpjs.service";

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

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/**
 * Bridging BPJS Kesehatan (PCare FKTP): kredensial, pemetaan poli & dokter,
 * monitor pendaftaran/kunjungan pasien BPJS, dan log panggilan API.
 */
export function BpjsPanel() {
  const [settings, setSettings] = useState<BpjsSettings | null>(null);

  const load = useCallback(async () => {
    try {
      setSettings(await bpjsService.getSettings());
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal memuat pengaturan BPJS"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const active = !!settings?.is_enabled && !!settings?.is_configured;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">BPJS PCare</h1>
          <p className="text-muted-foreground mt-1">
            Hubungkan klinik dengan PCare BPJS Kesehatan: cek peserta,
            pendaftaran, dan kunjungan pasien BPJS terkirim otomatis.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {settings?.is_configured && <BpjsCheckButton />}
          {settings && <ConnectionBadge settings={settings} />}
        </div>
      </div>

      <Tabs defaultValue="connection">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="connection">Koneksi</TabsTrigger>
          <TabsTrigger value="mapping">Pemetaan</TabsTrigger>
          <TabsTrigger value="visits">Kunjungan</TabsTrigger>
          <TabsTrigger value="logs">Log</TabsTrigger>
        </TabsList>
        <TabsContent value="connection" className="mt-4">
          {settings ? (
            <ConnectionTab settings={settings} onChange={setSettings} />
          ) : (
            <Spinner />
          )}
        </TabsContent>
        <TabsContent value="mapping" className="mt-4">
          <MappingTab configured={!!settings?.is_configured} />
        </TabsContent>
        <TabsContent value="visits" className="mt-4">
          <VisitsTab active={active} />
        </TabsContent>
        <TabsContent value="logs" className="mt-4">
          <LogsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ConnectionBadge({ settings }: { settings: BpjsSettings }) {
  if (!settings.is_configured) return <Badge variant="outline">Belum diatur</Badge>;
  if (settings.last_test_ok === true) {
    return (
      <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 whitespace-nowrap">
        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
        Terhubung ·{" "}
        {settings.environment === "production" ? "Production" : "Development"}
      </Badge>
    );
  }
  if (settings.last_test_ok === false) {
    return (
      <Badge className="bg-red-100 text-red-700 hover:bg-red-100 whitespace-nowrap">
        <XCircle className="mr-1 h-3.5 w-3.5" />
        Koneksi gagal
      </Badge>
    );
  }
  return <Badge variant="outline">Belum dites</Badge>;
}

// ------------------------------------------------------------------ Koneksi

function SecretInput({
  id,
  label,
  stored,
  value,
  onChange,
}: {
  id: string;
  label: string;
  stored: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        value={value}
        placeholder={stored ? "•••••••• tersimpan — isi hanya untuk mengganti" : `Tempel ${label}`}
        onChange={(e) => onChange(e.target.value.trim())}
        autoComplete="new-password"
      />
    </div>
  );
}

function ConnectionTab({
  settings,
  onChange,
}: {
  settings: BpjsSettings;
  onChange: (s: BpjsSettings) => void;
}) {
  const [form, setForm] = useState<BpjsSettingsPayload>({
    environment: settings.environment,
    cons_id: settings.cons_id ?? "",
    secret_key: "",
    user_key: "",
    pcare_username: settings.pcare_username ?? "",
    pcare_password: "",
    app_code: settings.app_code || "095",
    provider_code: settings.provider_code ?? "",
    is_enabled: settings.is_enabled,
    auto_register: settings.auto_register,
    auto_send_visit: settings.auto_send_visit,
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const set = (patch: Partial<BpjsSettingsPayload>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await bpjsService.saveSettings(form);
      onChange(res.data);
      set({ secret_key: "", user_key: "", pcare_password: "" });
      toast.success(res.message);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal menyimpan pengaturan BPJS"));
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const res = await bpjsService.testConnection();
      onChange(res.data);
      toast.success(res.message);
    } catch (error) {
      const data = (error as { response?: { data?: { data?: BpjsSettings } } })?.response?.data?.data;
      if (data) onChange(data);
      toast.error(getApiErrorMessage(error, "Tes koneksi gagal"));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Kredensial PCare</CardTitle>
          <CardDescription>
            Cons ID, Secret Key, dan User Key didapat dari BPJS Kesehatan
            (katalog API JKN). Username & password adalah akun PCare klinik.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Lingkungan</Label>
            <Select value={form.environment} onValueChange={(v) => set({ environment: v as BpjsSettingsPayload["environment"] })}>
              <SelectTrigger className="sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="development">Development (uji coba)</SelectItem>
                <SelectItem value="production">Production (data asli)</SelectItem>
              </SelectContent>
            </Select>
            {form.environment === "production" && (
              <p className="flex items-center gap-1 text-xs text-amber-600">
                <AlertTriangle className="h-3.5 w-3.5" />
                Pendaftaran & kunjungan akan tercatat di PCare sungguhan.
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bpjs-cons">Cons ID</Label>
              <Input id="bpjs-cons" value={form.cons_id} onChange={(e) => set({ cons_id: e.target.value.trim() })} autoComplete="off" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bpjs-ppk">Kode PPK Klinik</Label>
              <Input id="bpjs-ppk" value={form.provider_code} placeholder="mis. 0101R001" onChange={(e) => set({ provider_code: e.target.value.trim() })} autoComplete="off" />
            </div>
            <SecretInput id="bpjs-secret" label="Secret Key" stored={settings.has_secret_key} value={form.secret_key} onChange={(v) => set({ secret_key: v })} />
            <SecretInput id="bpjs-userkey" label="User Key" stored={settings.has_user_key} value={form.user_key} onChange={(v) => set({ user_key: v })} />
            <div className="space-y-2">
              <Label htmlFor="bpjs-user">Username PCare</Label>
              <Input id="bpjs-user" value={form.pcare_username} onChange={(e) => set({ pcare_username: e.target.value.trim() })} autoComplete="off" />
            </div>
            <SecretInput id="bpjs-pass" label="Password PCare" stored={settings.has_pcare_password} value={form.pcare_password} onChange={(v) => set({ pcare_password: v })} />
            <div className="space-y-2">
              <Label htmlFor="bpjs-app">Kode Aplikasi</Label>
              <Input id="bpjs-app" value={form.app_code} onChange={(e) => set({ app_code: e.target.value.trim() })} autoComplete="off" />
              <p className="text-xs text-muted-foreground">Bawaan PCare: 095.</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Rahasia disimpan terenkripsi dan tidak pernah ditampilkan kembali.
          </p>

          <div className="space-y-3">
            {(
              [
                ["is_enabled", "Aktifkan bridging BPJS", "Pasien bertipe BPJS dikirim ke PCare."],
                ["auto_register", "Daftar otomatis saat antrian dibuat", "Pendaftaran PCare dibuat begitu pasien BPJS mengambil antrian."],
                ["auto_send_visit", "Kirim kunjungan saat pemeriksaan selesai", "Anamnesa, tanda vital, diagnosis, dan terapi dikirim ke PCare."],
              ] as const
            ).map(([key, title, desc]) => (
              <div key={key} className="flex items-center justify-between gap-4 rounded-lg border p-4">
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
                <Switch checked={form[key]} onCheckedChange={(v) => set({ [key]: v })} aria-label={title} />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Simpan
            </Button>
            <Button variant="outline" onClick={test} disabled={testing || !settings.is_configured} title={settings.is_configured ? undefined : "Simpan kredensial dulu"}>
              {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlugZap className="mr-2 h-4 w-4" />}
              Tes Koneksi
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Bridging</span>
            <span className="font-medium">{settings.is_enabled ? "Aktif" : "Nonaktif"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted-foreground">Tes terakhir</span>
            <span className="font-medium text-right">{formatDateTime(settings.last_tested_at)}</span>
          </div>
          {settings.last_test_message && (
            <p className={`rounded-md p-3 text-xs ${settings.last_test_ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"}`}>
              {settings.last_test_message}
            </p>
          )}
          <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Langkah penyiapan</p>
            <p>1. Isi kredensial lalu Tes Koneksi.</p>
            <p>2. Petakan poli & dokter di tab Pemetaan.</p>
            <p>3. Pastikan pasien BPJS punya nomor kartu 13 digit.</p>
            <p>4. Aktifkan bridging.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ----------------------------------------------------------------- Pemetaan

/** Huruf kecil tanpa gelar/kata umum, untuk mencocokkan nama klinik dengan PCare. */
function normalizeName(value: string) {
  return value
    .toLowerCase()
    .replace(/\b(dr|drg|dokter|sp|m\.?kes|poli(klinik)?|klinik|unit|ruang)\b\.?/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const POLI_ALIASES: Record<string, string[]> = {
  umum: ["umum", "dokter umum"],
  gigi: ["gigi", "gigi mulut"],
  kia: ["kia", "anak", "ibu", "kandungan", "kebidanan", "obgyn"],
  kb: ["kb", "keluarga berencana"],
};

/** Saran kode PCare untuk sebuah nama: sama persis → mengandung → alias poli. */
function suggestCode(name: string, refs: BpjsReference[], kind: "poli" | "dokter"): string | null {
  const n = normalizeName(name);
  if (!n) return null;
  const items = refs.map((r) => ({ code: r.code, n: normalizeName(r.name) }));
  const exact = items.find((r) => r.n === n);
  if (exact) return exact.code;
  const contains = items.find((r) => r.n && (r.n.includes(n) || n.includes(r.n)));
  if (contains) return contains.code;
  if (kind === "poli") {
    for (const r of items) {
      const words = POLI_ALIASES[r.n.split(" ")[0]] ?? [];
      if (words.some((w) => n.includes(w))) return r.code;
    }
  }
  return null;
}

type Draft = Record<number, string>;

function CodeSelect({
  value,
  saved,
  options,
  onChange,
  label,
}: {
  value: string;
  saved: string | null;
  options: BpjsReference[] | null;
  onChange: (code: string) => void;
  label: string;
}) {
  const changed = (saved ?? "") !== value;
  if (!options) {
    return (
      <Input className="w-40" value={value} placeholder="Kode PCare" aria-label={label} onChange={(e) => onChange(e.target.value.trim())} />
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
        <SelectTrigger className={`w-64 ${changed ? "border-primary" : ""}`} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none">— Belum dipetakan —</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.code} value={o.code}>
              {o.code} · {o.name}
            </SelectItem>
          ))}
          {value && !options.some((o) => o.code === value) && <SelectItem value={value}>{value}</SelectItem>}
        </SelectContent>
      </Select>
      {changed && value && !saved && <span className="text-xs text-primary whitespace-nowrap">saran otomatis</span>}
    </div>
  );
}

function MappingTab({ configured }: { configured: boolean }) {
  const [mapping, setMapping] = useState<BpjsMapping | null>(null);
  const [poli, setPoli] = useState<BpjsReference[] | null>(null);
  const [dokter, setDokter] = useState<BpjsReference[] | null>(null);
  const [deptDraft, setDeptDraft] = useState<Draft>({});
  const [docDraft, setDocDraft] = useState<Draft>({});
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const m = await bpjsService.getMapping();
      setMapping(m);
      setDeptDraft(Object.fromEntries(m.departments.map((d) => [d.id, d.bpjs_poli_code ?? ""])));
      setDocDraft(Object.fromEntries(m.doctors.map((d) => [d.id, d.bpjs_doctor_code ?? ""])));
      return m;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal memuat pemetaan"));
      return null;
    }
  }, []);

  /** Ambil referensi PCare lalu isi saran untuk baris yang belum dipetakan. */
  const fetchRefs = useCallback(
    async (m: BpjsMapping | null, quiet = false) => {
      if (!m) return;
      setFetching(true);
      try {
        const [p, d] = await Promise.all([bpjsService.references("poli"), bpjsService.references("dokter")]);
        setPoli(p);
        setDokter(d);
        let suggested = 0;
        setDeptDraft((draft) => {
          const next = { ...draft };
          for (const dep of m.departments) {
            if (!next[dep.id]) {
              const code = suggestCode(dep.name, p, "poli");
              if (code) { next[dep.id] = code; suggested++; }
            }
          }
          return next;
        });
        setDocDraft((draft) => {
          const next = { ...draft };
          for (const doc of m.doctors) {
            if (!next[doc.id]) {
              const code = suggestCode(doc.name, d, "dokter");
              if (code) { next[doc.id] = code; suggested++; }
            }
          }
          return next;
        });
        if (!quiet || suggested > 0) {
          toast.success(suggested > 0 ? `${suggested} pasangan dicocokkan otomatis — periksa lalu klik Simpan semua` : `${p.length} poli & ${d.length} dokter diambil dari PCare`);
        }
      } catch (error) {
        if (!quiet) toast.error(getApiErrorMessage(error, "Gagal mengambil referensi PCare"));
      } finally {
        setFetching(false);
      }
    },
    [],
  );

  useEffect(() => {
    load().then((m) => {
      if (configured) fetchRefs(m, true);
    });
  }, [load, fetchRefs, configured]);

  if (!mapping) return <Spinner />;

  const deptChanges = mapping.departments.filter((d) => (d.bpjs_poli_code ?? "") !== (deptDraft[d.id] ?? ""));
  const docChanges = mapping.doctors.filter((d) => (d.bpjs_doctor_code ?? "") !== (docDraft[d.id] ?? ""));
  const changes = deptChanges.length + docChanges.length;

  const saveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        ...deptChanges.map((d) => bpjsService.setDepartmentPoli(d.id, deptDraft[d.id] || null)),
        ...docChanges.map((d) => bpjsService.setDoctorCode(d.id, docDraft[d.id] || null)),
      ]);
      toast.success(`${changes} pemetaan disimpan`);
      await load();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Sebagian pemetaan gagal disimpan"));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const mappedDepts = mapping.departments.filter((d) => d.bpjs_poli_code).length;
  const mappedDocs = mapping.doctors.filter((d) => d.bpjs_doctor_code).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {configured
            ? "Daftar poli & dokter diambil dari PCare dan dicocokkan otomatis berdasarkan nama. Periksa sekilas, lalu klik Simpan semua."
            : "Isi & simpan kredensial di tab Koneksi agar daftar PCare bisa diambil. Sementara itu kode bisa diketik manual."}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => fetchRefs(mapping)} disabled={!configured || fetching}>
            {fetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Ambil ulang
          </Button>
          <Button onClick={saveAll} disabled={changes === 0 || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Simpan semua{changes > 0 ? ` (${changes})` : ""}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Poli</CardTitle>
          <CardDescription>{mappedDepts} dari {mapping.departments.length} poli sudah dipetakan.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Poli Klinik</TableHead>
                <TableHead>Kode Poli PCare</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mapping.departments.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <p className="font-medium">{d.name}</p>
                    {!d.is_active && <p className="text-xs text-muted-foreground">Nonaktif</p>}
                  </TableCell>
                  <TableCell>
                    <CodeSelect label={`Kode poli PCare ${d.name}`} value={deptDraft[d.id] ?? ""} saved={d.bpjs_poli_code} options={poli} onChange={(c) => setDeptDraft((x) => ({ ...x, [d.id]: c }))} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dokter</CardTitle>
          <CardDescription>{mappedDocs} dari {mapping.doctors.length} dokter sudah dipetakan.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dokter</TableHead>
                <TableHead>Kode Dokter PCare</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mapping.doctors.length === 0 && (
                <TableRow>
                  <TableCell colSpan={2} className="py-8 text-center text-muted-foreground">
                    Belum ada user dengan peran dokter.
                  </TableCell>
                </TableRow>
              )}
              {mapping.doctors.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <p className="font-medium">{d.name}</p>
                    {!d.is_active && <p className="text-xs text-muted-foreground">Nonaktif</p>}
                  </TableCell>
                  <TableCell>
                    <CodeSelect label={`Kode dokter PCare ${d.name}`} value={docDraft[d.id] ?? ""} saved={d.bpjs_doctor_code} options={dokter} onChange={(c) => setDocDraft((x) => ({ ...x, [d.id]: c }))} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Kunjungan

const STATUS_STYLE: Record<string, string> = {
  registered: "bg-emerald-100 text-emerald-700",
  sent: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  sending: "bg-amber-100 text-amber-700",
  failed: "bg-red-100 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
};

const STATUS_LABEL: Record<string, string> = {
  registered: "Terdaftar",
  sent: "Terkirim",
  pending: "Menunggu",
  sending: "Mengirim",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};

export function BpjsStatusBadge({ status, label }: { status: BpjsSyncStatus; label?: string }) {
  if (!status) return <span className="text-xs text-muted-foreground">Belum dikirim</span>;
  return (
    <Badge variant="outline" className={`${STATUS_STYLE[status] ?? ""} border-transparent whitespace-nowrap`}>
      {STATUS_LABEL[status] ?? status}
      {label ? ` · ${label}` : ""}
    </Badge>
  );
}

function VisitsTab({ active }: { active: boolean }) {
  const today = localDateString();
  const weekAgo = localDateString(new Date(Date.now() - 6 * 86400000));
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [filter, setFilter] = useState<BpjsVisitFilter>("all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<BpjsVisit[] | null>(null);
  const [counts, setCounts] = useState<BpjsVisitCounts | null>(null);
  const [lastPage, setLastPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await bpjsService.getVisits({ date_from: from, date_to: to, status: filter, page });
      setRows(res.data);
      setCounts(res.meta.counts);
      setLastPage(res.meta.last_page);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal memuat kunjungan BPJS"));
      setRows([]);
    }
  }, [from, to, filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (key: string, fn: () => Promise<{ message?: string }>) => {
    setBusy(key);
    try {
      const res = await fn();
      toast.success(res.message ?? "Berhasil");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal mengirim ke BPJS"));
    } finally {
      setBusy(null);
      load();
    }
  };

  return (
    <div className="space-y-4">
      {!active && (
        <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Bridging belum aktif. Lengkapi kredensial dan aktifkan di tab Koneksi agar data terkirim.
        </p>
      )}

      {counts && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ["Pasien BPJS", counts.total, ""],
              ["Terdaftar PCare", counts.registered, "text-emerald-600"],
              ["Kunjungan terkirim", counts.visit_sent, "text-emerald-600"],
              ["Gagal", counts.failed, counts.failed ? "text-red-600" : ""],
            ] as const
          ).map(([label, value, color]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="bpjs-from" className="text-xs">Dari</Label>
          <Input id="bpjs-from" type="date" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-40" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bpjs-to" className="text-xs">Sampai</Label>
          <Input id="bpjs-to" type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-40" />
        </div>
        <Select value={filter} onValueChange={(v) => { setFilter(v as BpjsVisitFilter); setPage(1); }}>
          <SelectTrigger className="w-48" aria-label="Filter status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua</SelectItem>
            <SelectItem value="unsent">Kunjungan belum terkirim</SelectItem>
            <SelectItem value="sent">Kunjungan terkirim</SelectItem>
            <SelectItem value="failed">Ada yang gagal</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={load} aria-label="Muat ulang">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {!rows ? (
            <Spinner />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal / Antrian</TableHead>
                  <TableHead>Pasien</TableHead>
                  <TableHead>Pendaftaran PCare</TableHead>
                  <TableHead>Kunjungan PCare</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                      Tidak ada pasien BPJS pada rentang tanggal ini.
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r) => {
                  const canRegister = active && r.queue_date === today && r.queue_status !== "cancelled" && r.registration.status !== "registered" && r.registration.status !== "sending";
                  const canSend = active && r.visit?.record_status === "completed" && r.visit.status !== "sending";
                  return (
                    <TableRow key={r.queue_id}>
                      <TableCell className="whitespace-nowrap">
                        <p className="font-medium">{new Date(r.queue_date + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</p>
                        <p className="text-xs text-muted-foreground">{r.queue_code} · {r.department?.name}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{r.patient?.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{r.patient?.bpjs_number || "No. kartu kosong"}</p>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <BpjsStatusBadge status={r.registration.status} label={r.registration.queue_no ? `No. ${r.registration.queue_no}` : undefined} />
                          {canRegister && (
                            <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act(`r${r.queue_id}`, () => bpjsService.register(r.queue_id))}>
                              {busy === `r${r.queue_id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1 h-3.5 w-3.5" />}
                              {r.registration.status ? "Daftar ulang" : "Daftarkan"}
                            </Button>
                          )}
                        </div>
                        {r.registration.error && <p className="mt-1 text-xs text-red-600">{r.registration.error}</p>}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        {!r.visit ? (
                          <span className="text-xs text-muted-foreground">Belum diperiksa</span>
                        ) : r.visit.record_status !== "completed" ? (
                          <span className="text-xs text-muted-foreground">Pemeriksaan berjalan</span>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <BpjsStatusBadge status={r.visit.status} />
                              {canSend && r.visit.status !== "sent" && (
                                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act(`v${r.visit!.medical_record_id}`, () => bpjsService.sendVisit(r.visit!.medical_record_id))}>
                                  {busy === `v${r.visit.medical_record_id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1 h-3.5 w-3.5" />}
                                  Kirim
                                </Button>
                              )}
                            </div>
                            {r.visit.visit_no && <p className="mt-1 font-mono text-xs text-muted-foreground">{r.visit.visit_no}</p>}
                            {r.visit.error && <p className="mt-1 text-xs text-red-600">{r.visit.error}</p>}
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {lastPage > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</Button>
          <span className="text-sm text-muted-foreground">{page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>Berikutnya</Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------- Log

function LogsTab() {
  const [logs, setLogs] = useState<BpjsLog[] | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [status, setStatus] = useState<"all" | "success" | "failed">("all");

  const load = useCallback(async () => {
    try {
      const res = await bpjsService.getLogs({ page, status: status === "all" ? undefined : status });
      setLogs(res.data);
      setLastPage(res.meta.last_page);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal memuat log"));
      setLogs([]);
    }
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Select value={status} onValueChange={(v) => { setStatus(v as typeof status); setPage(1); }}>
          <SelectTrigger className="w-40" aria-label="Filter log">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua</SelectItem>
            <SelectItem value="success">Berhasil</SelectItem>
            <SelectItem value="failed">Gagal</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={load} aria-label="Muat ulang">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          {!logs ? (
            <Spinner />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Layanan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Keterangan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                      Belum ada panggilan ke BPJS.
                    </TableCell>
                  </TableRow>
                )}
                {logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap text-xs">{formatDateTime(l.created_at)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <p className="text-sm font-medium">{l.service}</p>
                      <p className="text-xs text-muted-foreground">{l.http_method} · {l.action}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {l.success ? (
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">OK</Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Gagal</Badge>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {l.meta_code ?? l.status_code ?? "-"}
                        {l.duration_ms != null && ` · ${l.duration_ms} ms`}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-md text-xs">
                      {l.error_message ? <span className="text-red-600">{l.error_message}</span> : <span className="text-muted-foreground break-all">{l.url}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {lastPage > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</Button>
          <span className="text-sm text-muted-foreground">{page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>Berikutnya</Button>
        </div>
      )}
    </div>
  );
}
