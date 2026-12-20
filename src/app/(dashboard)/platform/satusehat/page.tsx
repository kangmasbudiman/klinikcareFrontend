"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Pill,
  PlugZap,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import platformService, {
  type SatuSehatMonitorRow,
  type SatuSehatMonitorStatus,
  type SatuSehatMonitorSummary,
} from "@/services/platform.service";

type Days = 7 | 28 | 90;

const STATUS: Record<SatuSehatMonitorStatus, { label: string; className: string; rank: number }> = {
  connection_error: { label: "Koneksi gagal", className: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300", rank: 0 },
  below_target: { label: "Di bawah target", className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", rank: 1 },
  not_configured: { label: "Belum diatur", className: "bg-muted text-muted-foreground", rank: 2 },
  disabled: { label: "Nonaktif", className: "bg-muted text-muted-foreground", rank: 3 },
  sandbox: { label: "Sandbox", className: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", rank: 4 },
  no_visits: { label: "Belum ada kunjungan", className: "bg-muted text-muted-foreground", rank: 5 },
  ok: { label: "Memenuhi target", className: "bg-brand-soft text-brand-text dark:bg-brand/15 dark:text-brand", rank: 6 },
};

type Filter = "all" | "attention" | "ok";

function formatDateTime(value: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PlatformSatuSehatMonitorPage() {
  const [days, setDays] = useState<Days>(28);
  const [rows, setRows] = useState<SatuSehatMonitorRow[] | null>(null);
  const [summary, setSummary] = useState<SatuSehatMonitorSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformService.getSatuSehatOverview(days);
      setRows(res.data);
      setSummary(res.summary);
    } catch {
      toast.error("Gagal memuat pemantauan SATUSEHAT");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    if (!rows) return [];
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => !q || r.clinic.name.toLowerCase().includes(q) || r.clinic.code.toLowerCase().includes(q))
      .filter((r) => {
        if (filter === "ok") return r.status === "ok";
        if (filter === "attention") return ["connection_error", "below_target", "not_configured", "disabled"].includes(r.status);
        return true;
      })
      .sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank || a.clinic.name.localeCompare(b.clinic.name));
  }, [rows, filter, search]);

  const attention = rows?.filter((r) => ["connection_error", "below_target"].includes(r.status)).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Pemantauan SATUSEHAT</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Kepatuhan kirim data tiap klinik. Patokan KMK HK.02.01/MENKES/1030/2023: minimal{" "}
            {summary?.target_percent ?? 50}% kunjungan (Encounter &amp; diagnosis) terkirim dalam 4 minggu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={String(days)} onValueChange={(v) => setDays(Number(v) as Days)}>
            <TabsList>
              <TabsTrigger value="7">7 hari</TabsTrigger>
              <TabsTrigger value="28">4 minggu</TabsTrigger>
              <TabsTrigger value="90">90 hari</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button size="icon" variant="outline" onClick={load} disabled={loading} aria-label="Muat ulang">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CoverageCard summary={summary} />
          <SummaryCard
            icon={PlugZap}
            title="Klinik terhubung"
            value={`${summary.connected}/${summary.clinics}`}
            hint={`${summary.production} sudah produksi`}
          />
          <SummaryCard
            icon={Send}
            title="Kunjungan terkirim"
            value={summary.visits_sent.toLocaleString("id-ID")}
            hint={
              summary.visits_failed > 0
                ? `${summary.visits_failed.toLocaleString("id-ID")} gagal`
                : `dari ${summary.visits_completed.toLocaleString("id-ID")} kunjungan selesai`
            }
            warn={summary.visits_failed > 0}
          />
          <SummaryCard
            icon={Pill}
            title="Penyerahan obat terkirim"
            value={summary.dispense_sent.toLocaleString("id-ID")}
            hint={attention > 0 ? `${attention} klinik perlu perhatian` : "Resep selesai di farmasi"}
            warn={attention > 0}
          />
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-base">Per klinik</CardTitle>
            <CardDescription>Klik klinik untuk membuka panel SATUSEHAT-nya (mode lihat saja).</CardDescription>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari klinik"
                className="pl-9 sm:w-56"
              />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <SelectTrigger className="sm:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua klinik</SelectItem>
                <SelectItem value="attention">Perlu perhatian</SelectItem>
                <SelectItem value="ok">Memenuhi target</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Klinik</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-48">Cakupan kunjungan</TableHead>
                <TableHead>Gagal / antre</TableHead>
                <TableHead>Obat</TableHead>
                <TableHead>Kesiapan data</TableHead>
                <TableHead>Terakhir kirim</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {!rows ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Memuat…
                  </TableCell>
                </TableRow>
              ) : visible.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Tidak ada klinik yang cocok dengan saringan ini.
                  </TableCell>
                </TableRow>
              ) : (
                visible.map((r) => <ClinicRow key={r.clinic.id} row={r} target={summary?.target_percent ?? 50} />)
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ClinicRow({ row, target }: { row: SatuSehatMonitorRow; target: number }) {
  const href = `/platform/clinics/${row.clinic.id}/satusehat`;
  const status = STATUS[row.status];
  const { visits, readiness, dispense, connection } = row;

  return (
    <TableRow className="group">
      <TableCell>
        <Link href={href} className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </span>
          <span>
            <span className="block font-medium group-hover:underline">{row.clinic.name}</span>
            <span className="text-xs text-muted-foreground">
              {row.clinic.code}
              {!row.clinic.is_active && " · nonaktif"}
            </span>
          </span>
        </Link>
      </TableCell>
      <TableCell>
        <Badge className={`whitespace-nowrap border-0 ${status.className}`}>{status.label}</Badge>
        {connection.configured && (
          <div className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
            {connection.environment}
          </div>
        )}
      </TableCell>
      <TableCell>
        <CoverageBar coverage={visits.coverage} target={target} />
        <div className="mt-1 text-xs text-muted-foreground">
          {visits.sent}/{visits.completed} kunjungan
          {visits.unsent > 0 && ` · ${visits.unsent} belum dikirim`}
        </div>
      </TableCell>
      <TableCell className="text-sm">
        <span className={visits.failed > 0 ? "font-medium text-red-600" : ""}>{visits.failed}</span>
        <span className="text-muted-foreground"> / {visits.pending}</span>
        {visits.last_error && (
          <div className="mt-1 line-clamp-2 max-w-56 text-xs text-red-600" title={visits.last_error}>
            {visits.last_error}
          </div>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {dispense.completed > 0 ? (
          <span className={dispense.failed > 0 ? "text-red-600" : ""}>
            {dispense.sent}/{dispense.completed}
          </span>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          <ReadyChip label="Dokter" value={readiness.doctors} />
          <ReadyChip label="Poli" value={readiness.departments} />
          <ReadyChip label="KFA" value={readiness.medicines} />
        </div>
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
        {formatDateTime(visits.last_sent_at)}
      </TableCell>
      <TableCell>
        <Link href={href} aria-label={`Buka SATUSEHAT ${row.clinic.name}`}>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </TableCell>
    </TableRow>
  );
}

function CoverageBar({ coverage, target }: { coverage: number | null; target: number }) {
  if (coverage === null) return <span className="text-sm text-muted-foreground">-</span>;
  const ok = coverage >= target;
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${ok ? "bg-brand" : "bg-amber-400"}`}
          style={{ width: `${Math.min(coverage, 100)}%` }}
        />
        <div className="absolute inset-y-0 w-px bg-foreground/40" style={{ left: `${target}%` }} title={`Target ${target}%`} />
      </div>
      <span className={`w-12 text-right text-sm font-medium tabular-nums ${ok ? "" : "text-amber-700 dark:text-amber-400"}`}>
        {coverage}%
      </span>
    </div>
  );
}

function ReadyChip({ label, value }: { label: string; value: { total: number; ready: number } }) {
  const full = value.total > 0 && value.ready === value.total;
  const none = value.total === 0;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ${
        full
          ? "bg-brand-soft text-brand-text dark:bg-brand/15 dark:text-brand"
          : none
            ? "bg-muted text-muted-foreground"
            : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
      }`}
    >
      {label} {value.ready}/{value.total}
    </span>
  );
}

function SummaryCard({
  icon: Icon,
  title,
  value,
  hint,
  warn,
}: {
  icon: typeof Activity;
  title: string;
  value: string;
  hint: string;
  warn?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
          <p className={`mt-1 flex items-center gap-1 text-xs ${warn ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
            {warn && <AlertTriangle className="h-3 w-3" />}
            {hint}
          </p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
          <Icon className="h-4 w-4" />
        </span>
      </CardContent>
    </Card>
  );
}

function CoverageCard({ summary }: { summary: SatuSehatMonitorSummary }) {
  const ok = summary.coverage !== null && summary.coverage >= summary.target_percent;
  return (
    <Card className="bg-primary text-primary-foreground">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <p className="text-sm opacity-70">Cakupan semua klinik</p>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-brand-foreground">
            {ok ? <CheckCircle2 className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
          </span>
        </div>
        <p className="mt-1 text-3xl font-semibold tracking-tight">
          {summary.coverage === null ? "-" : `${summary.coverage}%`}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15 dark:bg-black/15">
          <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(summary.coverage ?? 0, 100)}%` }} />
        </div>
        <p className="mt-2 text-xs opacity-70">
          {summary.meets_target}/{summary.clinics} klinik memenuhi target {summary.target_percent}%
        </p>
      </CardContent>
    </Card>
  );
}
