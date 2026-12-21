"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarDays,
  Eye,
  Loader2,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  Search,
  Settings2,
  Video,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LoadErrorBanner } from "@/components/shared/load-error-banner";
import { PaymentReviewDialog } from "@/components/telemedicine/payment-review-dialog";
import { TeleStatusBadge } from "@/components/telemedicine/tele-status-badge";
import { useTelemedicineSummary } from "@/hooks/useTelemedicineSummary";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupiah } from "@/lib/plans";
import {
  TELE_ADMIN_ROLES,
  TELE_PAYMENT_ROLES,
  TELE_SESSION_ROLES,
  TELE_VIEW_ROLES,
  canRole,
  formatClock,
  formatScheduleDate,
  todayISO,
} from "@/lib/telemedicine";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import telemedicineService from "@/services/telemedicine.service";
import type { Teleconsultation, TelemedicineDoctor } from "@/types/telemedicine";

interface TabDef {
  key: string;
  label: string;
  /** Riwayat diurutkan terbaru dulu; antrean kerja diurutkan jadwal terdekat */
  latest?: boolean;
}

const TABS: TabDef[] = [
  { key: "awaiting_confirmation", label: "Menunggu Konfirmasi" },
  { key: "confirmed,in_progress", label: "Aktif" },
  { key: "pending_payment,rejected", label: "Belum Dibayar" },
  { key: "completed", label: "Selesai", latest: true },
  { key: "cancelled,expired", label: "Batal / Kedaluwarsa", latest: true },
  { key: "", label: "Semua", latest: true },
];

const PER_PAGE = 20;

export default function TelemedicinePage() {
  const router = useRouter();
  const { user } = useAuth();
  const role = user?.role;
  const isDoctor = role === "dokter";
  const canPay = canRole(TELE_PAYMENT_ROLES, role);
  const canSession = canRole(TELE_SESSION_ROLES, role);
  const isAdmin = canRole(TELE_ADMIN_ROLES, role);
  const canView = canRole(TELE_VIEW_ROLES, role);

  const [tab, setTab] = useState(isDoctor ? "confirmed,in_progress" : "awaiting_confirmation");
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [doctorId, setDoctorId] = useState("all");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Teleconsultation[]>([]);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [doctors, setDoctors] = useState<TelemedicineDoctor[]>([]);
  const [reviewing, setReviewing] = useState<Teleconsultation | null>(null);

  const { summary, refresh: refreshSummary } = useTelemedicineSummary(canView, 30_000);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [tab, date, debouncedSearch, doctorId]);

  useEffect(() => {
    if (!isAdmin) return;
    telemedicineService
      .getDoctors()
      .then(setDoctors)
      .catch(() => setDoctors([]));
  }, [isAdmin]);

  const activeTab = TABS.find((t) => t.key === tab) ?? TABS[0];
  // Abaikan respons lama bila filter berubah saat permintaan masih berjalan
  const requestId = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const id = ++requestId.current;
      try {
        const res = await telemedicineService.getConsultations({
          status: tab || undefined,
          date: date || undefined,
          search: debouncedSearch || undefined,
          doctor_id: isAdmin && doctorId !== "all" ? Number(doctorId) : undefined,
          sort: activeTab.latest ? "latest" : undefined,
          page,
          per_page: PER_PAGE,
        });
        if (id !== requestId.current) return;
        setItems(res.data);
        setLastPage(res.meta.last_page);
        setTotal(res.meta.total);
        setLoadError(false);
      } catch (e) {
        if (id !== requestId.current) return;
        setLoadError(true);
        if (!silent) toast.error("Gagal memuat konsultasi", { description: getApiErrorMessage(e) });
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [tab, date, debouncedSearch, doctorId, isAdmin, activeTab.latest, page],
  );

  useEffect(() => {
    if (canView) load();
  }, [load, canView]);

  // Segarkan diam-diam tiap 30 detik (bukti transfer & pesan baru dari pasien)
  useEffect(() => {
    if (!canView) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 30_000);
    return () => clearInterval(t);
  }, [load, canView]);

  const refreshAll = () => {
    load();
    refreshSummary();
  };

  const summaryCards = useMemo(
    () => [
      {
        title: "Menunggu Konfirmasi",
        value: summary?.awaiting_confirmation,
        icon: Wallet,
        tone: "bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400",
        onClick: () => setTab("awaiting_confirmation"),
      },
      {
        title: "Konsultasi Hari Ini",
        value: summary?.today,
        icon: CalendarDays,
        tone: "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400",
        onClick: () => {
          setTab("");
          setDate(todayISO());
        },
      },
      {
        title: "Sedang Berlangsung",
        value: summary?.in_progress,
        icon: Video,
        tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
        onClick: () => setTab("confirmed,in_progress"),
      },
      {
        title: "Pesan Belum Dibaca",
        value: summary?.unread_messages,
        icon: MessageSquare,
        tone: "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400",
        onClick: () => setTab("confirmed,in_progress"),
      },
    ],
    [summary],
  );

  if (!canView) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <p className="font-semibold">Halaman ini untuk admin klinik, dokter, dan kasir.</p>
      </div>
    );
  }

  const rowAction = (c: Teleconsultation) => {
    if (c.status === "awaiting_confirmation" && canPay) {
      return (
        <Button size="sm" onClick={() => setReviewing(c)}>
          <Wallet className="mr-1.5 h-4 w-4" />
          Periksa Bayar
        </Button>
      );
    }
    if ((c.status === "confirmed" || c.status === "in_progress") && canSession) {
      return (
        <Button size="sm" variant={c.status === "in_progress" ? "default" : "outline"} asChild>
          <Link href={`/telemedicine/${c.id}`}>
            <PlayCircle className="mr-1.5 h-4 w-4" />
            Buka Ruang
          </Link>
        </Button>
      );
    }
    if (canSession) {
      return (
        <Button size="sm" variant="ghost" asChild>
          <Link href={`/telemedicine/${c.id}`}>
            <Eye className="mr-1.5 h-4 w-4" />
            Detail
          </Link>
        </Button>
      );
    }
    return (
      <Button size="sm" variant="ghost" onClick={() => setReviewing(c)}>
        <Eye className="mr-1.5 h-4 w-4" />
        Detail
      </Button>
    );
  };

  const openRow = (c: Teleconsultation) => {
    if (canSession) router.push(`/telemedicine/${c.id}`);
    else setReviewing(c);
  };

  const filtersActive = !!date || !!debouncedSearch || doctorId !== "all";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Telemedisin</h1>
            <p className="text-sm text-muted-foreground">
              {isDoctor
                ? "Konsultasi online pasien Anda — chat, video call, dan catatan dokter."
                : "Konsultasi online chat & video — cek bukti transfer lalu konfirmasi pembayaran."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button variant="outline" asChild>
              <Link href="/telemedicine/settings">
                <Settings2 className="mr-2 h-4 w-4" />
                Pengaturan
              </Link>
            </Button>
          )}
          <Button variant="outline" size="icon" aria-label="Muat ulang" onClick={refreshAll} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((s) => (
          <Card
            key={s.title}
            role="button"
            tabIndex={0}
            onClick={s.onClick}
            onKeyDown={(e) => e.key === "Enter" && s.onClick()}
            className="cursor-pointer transition-shadow hover:shadow-md"
          >
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{s.title}</p>
                  <p className="mt-2 text-3xl font-bold">{summary ? (s.value ?? 0) : "-"}</p>
                </div>
                <div className={cn("rounded-xl p-3", s.tone)}>
                  <s.icon className="h-6 w-6" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filter */}
      <div className="space-y-3">
        <div className="flex max-w-full overflow-x-auto">
          <div className="inline-flex shrink-0 rounded-lg border bg-muted/40 p-1">
            {TABS.map((t) => {
              const count =
                t.key === "awaiting_confirmation"
                  ? summary?.awaiting_confirmation
                  : t.key === "confirmed,in_progress"
                    ? (summary?.by_status.confirmed ?? 0) + (summary?.by_status.in_progress ?? 0)
                    : undefined;
              return (
                <button
                  key={t.key || "all"}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    tab === t.key
                      ? "bg-background text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                  {!!count && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-[11px] font-semibold text-white",
                        t.key === "awaiting_confirmation" ? "bg-amber-500" : "bg-primary",
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Cari pasien / No. RM / no. konsultasi"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Input
            type="date"
            aria-label="Tanggal jadwal"
            className="sm:w-44"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {isAdmin && (
            <Select value={doctorId} onValueChange={setDoctorId}>
              <SelectTrigger className="sm:w-56">
                <SelectValue placeholder="Semua dokter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua dokter</SelectItem>
                {doctors.map((d) => (
                  <SelectItem key={d.doctor_id} value={String(d.doctor_id)}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {filtersActive && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDate("");
                setSearch("");
                setDoctorId("all");
              }}
            >
              <X className="mr-1 h-4 w-4" />
              Reset filter
            </Button>
          )}
        </div>
      </div>

      {loadError && !loading && <LoadErrorBanner onRetry={() => load()} />}

      {/* Daftar */}
      <Card>
        <CardContent className="p-0 sm:p-0">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <Video className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {filtersActive ? "Tidak ada konsultasi yang cocok dengan filter." : "Belum ada konsultasi di kategori ini."}
              </p>
            </div>
          ) : (
            <>
              {/* Tabel (layar lebar) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Konsultasi</th>
                      <th className="px-3 py-3 font-medium">Pasien</th>
                      {!isDoctor && <th className="px-3 py-3 font-medium">Dokter</th>}
                      <th className="px-3 py-3 font-medium">Jadwal</th>
                      <th className="px-3 py-3 font-medium">Biaya</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((c) => (
                      <tr
                        key={c.id}
                        className="cursor-pointer border-b last:border-0 hover:bg-muted/40"
                        onClick={() => openRow(c)}
                      >
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs">{c.consult_number}</div>
                          {!!c.unread_count && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-400">
                              <MessageSquare className="h-3 w-3" />
                              {c.unread_count} pesan baru
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium">{c.patient?.name ?? "-"}</div>
                          <div className="text-xs text-muted-foreground">
                            {c.patient?.medical_record_number ?? "-"}
                          </div>
                        </td>
                        {!isDoctor && (
                          <td className="px-3 py-3">
                            <div>{c.doctor?.name ?? "-"}</div>
                            {c.department && (
                              <div className="text-xs text-muted-foreground">{c.department.name}</div>
                            )}
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div>{formatScheduleDate(c.scheduled_at)}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatClock(c.scheduled_at)}–{formatClock(c.ends_at)} · {c.duration_minutes} mnt
                          </div>
                        </td>
                        <td className="px-3 py-3 font-semibold">{formatRupiah(c.fee)}</td>
                        <td className="px-3 py-3">
                          <TeleStatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          {rowAction(c)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Kartu (HP) */}
              <div className="divide-y md:hidden">
                {items.map((c) => (
                  <div key={c.id} className="space-y-2 p-4" onClick={() => openRow(c)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.patient?.name ?? "-"}</p>
                        <p className="font-mono text-xs text-muted-foreground">{c.consult_number}</p>
                      </div>
                      <TeleStatusBadge status={c.status} className="shrink-0" />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatScheduleDate(c.scheduled_at)} · {formatClock(c.scheduled_at)}–{formatClock(c.ends_at)}
                      {!isDoctor && c.doctor ? ` · ${c.doctor.name}` : ""}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{formatRupiah(c.fee)}</span>
                        {!!c.unread_count && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-400">
                            <MessageSquare className="h-3 w-3" />
                            {c.unread_count}
                          </span>
                        )}
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>{rowAction(c)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {!loading && lastPage > 1 && (
        <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p className="text-sm text-muted-foreground">{total} konsultasi</p>
          <Pagination currentPage={page} totalPages={lastPage} onPageChange={setPage} />
        </div>
      )}

      <PaymentReviewDialog
        consultation={reviewing}
        onClose={() => setReviewing(null)}
        onDone={() => {
          setReviewing(null);
          refreshAll();
        }}
      />
    </div>
  );
}
