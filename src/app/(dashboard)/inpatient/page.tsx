"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BedDouble,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import inpatientService, { apiMessage } from "@/services/inpatient.service";
import { AdmitDialog } from "@/components/inpatient/admit-dialog";
import { daysSince, formatDateTime } from "@/components/inpatient/utils";
import { BED_STATUS_STYLES } from "@/components/inpatient/bed-status";
import {
  BED_STATUS_LABELS,
  DISCHARGE_TYPE_LABELS,
  type Admission,
  type BedStats,
  type BedStatus,
  type InpatientBed,
  type InpatientRoom,
} from "@/types/inpatient";

export default function InpatientBoardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "super_admin" || user?.role === "admin_klinik";
  const canAdmit = isAdmin || user?.role === "dokter" || user?.role === "perawat";

  const [rooms, setRooms] = useState<InpatientRoom[]>([]);
  const [stats, setStats] = useState<BedStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitBed, setAdmitBed] = useState<number | null>(null);
  const [history, setHistory] = useState<Admission[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await inpatientService.getRooms();
      setRooms(res.data);
      setStats(res.stats);
    } catch (e) {
      toast.error(apiMessage(e, "Gagal memuat papan bed"));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (search = "") => {
    setHistoryLoading(true);
    try {
      const res = await inpatientService.getAdmissions({ status: "discharged", search: search || undefined });
      setHistory(res.data);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const occupied = useMemo(
    () =>
      rooms.flatMap((r) =>
        r.beds
          .filter((b) => b.current_admission)
          .map((b) => ({ room: r, bed: b, admission: b.current_admission! })),
      ),
    [rooms],
  );

  const setBedStatus = async (bed: InpatientBed, status: Exclude<BedStatus, "occupied">) => {
    try {
      await inpatientService.setBedStatus(bed.id, status);
      toast.success(`Bed ${bed.code}: ${BED_STATUS_LABELS[status]}`);
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal mengubah status bed"));
    }
  };

  const statCards = [
    { label: "Total bed", value: stats?.total ?? 0, icon: BedDouble, tone: "text-foreground" },
    { label: "Kosong", value: stats?.available ?? 0, icon: CheckCircle2, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "Terisi", value: stats?.occupied ?? 0, icon: BedDouble, tone: "text-blue-600 dark:text-blue-400" },
    { label: "Dibersihkan", value: stats?.cleaning ?? 0, icon: Sparkles, tone: "text-amber-600 dark:text-amber-400" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <BedDouble className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Rawat Inap</h1>
            <p className="text-sm text-muted-foreground">
              Papan bed, pasien yang sedang dirawat, dan riwayat pulang.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="icon" onClick={load} aria-label="Muat ulang">
            <RefreshCw className="h-4 w-4" />
          </Button>
          {isAdmin && (
            <Button variant="outline" asChild>
              <Link href="/inpatient/rooms">
                <Settings2 className="mr-2 h-4 w-4" />
                Kamar & Bed
              </Link>
            </Button>
          )}
          {canAdmit && (
            <Button
              onClick={() => {
                setAdmitBed(null);
                setAdmitOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Pasien Masuk
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center justify-between pt-6">
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className={cn("mt-1 text-2xl font-bold", s.tone)}>{s.value}</p>
              </div>
              <s.icon className={cn("h-7 w-7 opacity-70", s.tone)} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs
        defaultValue="board"
        onValueChange={(v) => v === "history" && history.length === 0 && loadHistory()}
      >
        <TabsList>
          <TabsTrigger value="board">Papan Bed</TabsTrigger>
          <TabsTrigger value="patients">Pasien Dirawat ({occupied.length})</TabsTrigger>
          <TabsTrigger value="history">Riwayat Pulang</TabsTrigger>
        </TabsList>

        <TabsContent value="board" className="mt-4 space-y-5">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : rooms.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <BedDouble className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
                <p className="font-medium">Belum ada kamar rawat inap</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isAdmin
                    ? "Tambahkan kamar dan bed terlebih dahulu."
                    : "Minta admin klinik menambahkan kamar dan bed."}
                </p>
                {isAdmin && (
                  <Button className="mt-4" asChild>
                    <Link href="/inpatient/rooms">Atur Kamar & Bed</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                {(Object.keys(BED_STATUS_LABELS) as BedStatus[]).map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-full", BED_STATUS_STYLES[s].dot)} />
                    {BED_STATUS_LABELS[s]}
                  </span>
                ))}
              </div>
              {rooms.map((room) => (
                <div key={room.id}>
                  <div className="mb-2 flex items-baseline gap-2">
                    <h2 className="font-semibold">{room.name}</h2>
                    <span className="text-xs text-muted-foreground">
                      {room.room_class_label} · {formatCurrency(Number(room.daily_rate))} / malam
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {room.beds.map((bed) => {
                      const a = bed.current_admission;
                      const style = BED_STATUS_STYLES[bed.status];
                      return (
                        <div
                          key={bed.id}
                          className={cn("rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", style.card, a && "cursor-pointer")}
                          onClick={() => a && router.push(`/inpatient/${a.id}`)}
                          role={a ? "button" : undefined}
                          tabIndex={a ? 0 : undefined}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              if (a) router.push(`/inpatient/${a.id}`);
                            }
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                              <BedDouble className="h-4 w-4" />
                              Bed {bed.code}
                            </span>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              {BED_STATUS_LABELS[bed.status]}
                            </span>
                          </div>
                          {a ? (
                            <div className="mt-2">
                              <p className="truncate font-medium">{a.patient?.name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {a.patient?.medical_record_number} · dr. {a.doctor?.name?.replace(/^dr\.?\s*/i, "")}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Hari ke-{daysSince(a.admitted_at) + 1} · {a.admission_number}
                              </p>
                            </div>
                          ) : (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {bed.status === "available" && canAdmit && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 bg-card"
                                  onClick={() => {
                                    setAdmitBed(bed.id);
                                    setAdmitOpen(true);
                                  }}
                                >
                                  <Plus className="mr-1 h-3.5 w-3.5" />
                                  Terima pasien
                                </Button>
                              )}
                              {bed.status !== "available" && canAdmit && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 bg-card"
                                  onClick={() => setBedStatus(bed, "available")}
                                >
                                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                  Siap pakai
                                </Button>
                              )}
                              {bed.status === "available" && canAdmit && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8"
                                  onClick={() => setBedStatus(bed, "maintenance")}
                                >
                                  <Wrench className="mr-1 h-3.5 w-3.5" />
                                  Perbaikan
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </TabsContent>

        <TabsContent value="patients" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              {occupied.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Tidak ada pasien yang sedang dirawat.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pasien</TableHead>
                      <TableHead>Kamar</TableHead>
                      <TableHead>DPJP</TableHead>
                      <TableHead>Masuk</TableHead>
                      <TableHead className="text-right">Lama</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {occupied.map(({ room, bed, admission }) => (
                      <TableRow
                        key={admission.id}
                        className="cursor-pointer"
                        onClick={() => router.push(`/inpatient/${admission.id}`)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(`/inpatient/${admission.id}`);
                          }
                        }}
                      >
                        <TableCell>
                          <p className="font-medium">{admission.patient?.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {admission.patient?.medical_record_number} · {admission.admission_number}
                          </p>
                        </TableCell>
                        <TableCell>
                          {room.name} – {bed.code}
                          <span className="block text-xs text-muted-foreground">{room.room_class_label}</span>
                        </TableCell>
                        <TableCell>{admission.doctor?.name}</TableCell>
                        <TableCell>{formatDateTime(admission.admitted_at)}</TableCell>
                        <TableCell className="text-right">
                          {daysSince(admission.admitted_at)} malam
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Cari pasien atau no. rawat inap…"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadHistory(historySearch)}
                />
              </div>
              {historyLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : history.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Belum ada riwayat pulang.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pasien</TableHead>
                      <TableHead>Masuk</TableHead>
                      <TableHead>Pulang</TableHead>
                      <TableHead>Keadaan pulang</TableHead>
                      <TableHead>Tagihan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((a) => (
                      <TableRow
                        key={a.id}
                        className="cursor-pointer"
                        onClick={() => router.push(`/inpatient/${a.id}`)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(`/inpatient/${a.id}`);
                          }
                        }}
                      >
                        <TableCell>
                          <p className="font-medium">{a.patient?.name}</p>
                          <p className="text-xs text-muted-foreground">{a.admission_number}</p>
                        </TableCell>
                        <TableCell>{formatDateTime(a.admitted_at)}</TableCell>
                        <TableCell>{formatDateTime(a.discharged_at)}</TableCell>
                        <TableCell>{a.discharge_type ? DISCHARGE_TYPE_LABELS[a.discharge_type] : "-"}</TableCell>
                        <TableCell>
                          {a.invoice ? (
                            <Badge variant={a.invoice.payment_status === "paid" ? "default" : "outline"}>
                              {a.invoice.payment_status === "paid" ? "Lunas" : "Belum bayar"} ·{" "}
                              {formatCurrency(Number(a.invoice.total_amount))}
                            </Badge>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AdmitDialog
        open={admitOpen}
        onOpenChange={setAdmitOpen}
        rooms={rooms}
        defaultBedId={admitBed}
        onAdmitted={(id) => router.push(`/inpatient/${id}`)}
      />
    </div>
  );
}
