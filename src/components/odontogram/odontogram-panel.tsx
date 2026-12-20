"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Printer, Save, Trash2, X, Smile, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { odontogramService } from "@/services/odontogram.service";
import serviceService from "@/services/service.service";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAuth } from "@/providers/auth-provider";
import type { Service } from "@/types/service";
import type {
  OdontogramCondition,
  OdontogramData,
  ToothSurface,
} from "@/types/odontogram";
import type { ServiceItemData } from "@/components/examination/service-input";
import { OdontogramChart, OdontogramLegend, type ToothSelection } from "./odontogram-chart";
import {
  CONDITIONS,
  SURFACE_CONDITIONS,
  SURFACE_LABEL,
  TOOTH_CONDITIONS,
  toothLabel,
} from "./odontogram-config";

interface OdontogramPanelProps {
  patientId: number;
  patientName?: string;
  patientRm?: string;
  /** Pemeriksaan yang sedang berlangsung; tanpa ini panel hanya-baca. */
  medicalRecordId?: number;
  /** Tindakan bertarif ditambahkan ke daftar layanan (→ tagihan kasir). */
  onAddService?: (item: ServiceItemData) => void;
}

const NONE = "__none__";

export function OdontogramPanel({
  patientId,
  patientName,
  patientRm,
  medicalRecordId,
  onAddService,
}: OdontogramPanelProps) {
  const { user } = useAuth();
  const editable = !!medicalRecordId;
  const [data, setData] = useState<OdontogramData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<ToothSelection | null>(null);
  const [condition, setCondition] = useState<OdontogramCondition | null>(null);
  const [serviceId, setServiceId] = useState<string>(NONE);
  const [treatment, setTreatment] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const printRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      setData(await odontogramService.get(patientId));
    } catch (e) {
      toast.error("Gagal memuat odontogram", { description: getApiErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!editable) return;
    serviceService
      .getActiveServices()
      .then((r) => setServices(r.data))
      .catch(() => {});
  }, [editable]);

  const resetForm = () => {
    setCondition(null);
    setServiceId(NONE);
    setTreatment("");
    setNotes("");
  };

  const selectTooth = (tooth: number) => {
    setSelection((cur) => (cur?.tooth === tooth && cur.surfaces.length === 0 ? null : { tooth, surfaces: [] }));
    resetForm();
  };

  const toggleSurface = (tooth: number, surface: ToothSurface) => {
    if (!editable) return selectTooth(tooth);
    setSelection((cur) => {
      if (!cur || cur.tooth !== tooth) return { tooth, surfaces: [surface] };
      const has = cur.surfaces.includes(surface);
      return { tooth, surfaces: has ? cur.surfaces.filter((s) => s !== surface) : [...cur.surfaces, surface] };
    });
    setCondition((c) => (c && CONDITIONS[c].scope === "tooth" ? null : c));
  };

  const surfaceMode = (selection?.surfaces.length ?? 0) > 0;
  const options = surfaceMode ? SURFACE_CONDITIONS : TOOTH_CONDITIONS;

  const pickService = (id: string) => {
    setServiceId(id);
    const svc = services.find((s) => String(s.id) === id);
    if (svc && !treatment) setTreatment(svc.name);
  };

  const save = async () => {
    if (!selection || !condition || !medicalRecordId) return;
    setSaving(true);
    try {
      await odontogramService.add(medicalRecordId, [
        {
          tooth: selection.tooth,
          surfaces: surfaceMode ? selection.surfaces : null,
          condition,
          treatment: treatment.trim() || null,
          notes: notes.trim() || null,
        },
      ]);
      const svc = services.find((s) => String(s.id) === serviceId);
      if (svc && onAddService) {
        // Nomor gigi ikut di nama tindakan supaya tampil di tagihan & kuitansi
        const where = `Gigi ${selection.tooth}${surfaceMode ? ` (${selection.surfaces.join(",")})` : ""}`;
        onAddService({
          service_id: svc.id,
          service_name: `${svc.name} – ${where}`,
          quantity: 1,
          unit_price: svc.total_price ?? svc.base_price + svc.doctor_fee + svc.hospital_fee,
          notes: where,
        });
        toast.success(`Gigi ${selection.tooth} dicatat`, {
          description: `${svc.name} ditambahkan ke tindakan — tersimpan ke tagihan saat pemeriksaan disimpan.`,
        });
      } else {
        toast.success(`Gigi ${selection.tooth} dicatat`);
      }
      setSelection(null);
      resetForm();
      await load();
    } catch (e) {
      toast.error("Gagal menyimpan odontogram", { description: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await odontogramService.remove(id);
      toast.success("Catatan dihapus");
      await load();
    } catch (e) {
      toast.error("Gagal menghapus", { description: getApiErrorMessage(e) });
    }
  };

  const history = useMemo(() => {
    const list = [...(data?.entries ?? [])].reverse();
    return selection ? list.filter((e) => e.tooth === selection.tooth) : list.slice(0, 15);
  }, [data, selection]);

  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";

  const print = () => {
    const html = printRef.current?.innerHTML;
    if (!html) return;
    const w = window.open("", "", "width=1000,height=750");
    if (!w) {
      toast.error("Jendela cetak diblokir browser");
      return;
    }
    w.document.write(`<!doctype html><html><head><title>Odontogram ${patientName ?? ""}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px}
        h1{font-size:18px;margin:0} h2{font-size:14px;margin:18px 0 8px}
        table{width:100%;border-collapse:collapse;font-size:11px} th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left}
        button{pointer-events:none}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact;margin:12mm}}
      </style></head><body>${html}<script>window.onload=function(){window.print();window.onafterprint=function(){window.close()}}<\/script></body></html>`);
    w.document.close();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Memuat odontogram...
      </div>
    );
  }

  const state = data?.state ?? {};
  const selectedState = selection ? state[String(selection.tooth)] : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Smile className="h-5 w-5 text-primary" />
              Odontogram
            </span>
            <Button type="button" size="sm" variant="outline" onClick={print}>
              <Printer className="mr-1.5 h-4 w-4" />
              Cetak
            </Button>
          </CardTitle>
          {editable && (
            <p className="text-sm text-muted-foreground">
              Klik permukaan gigi untuk kondisi per permukaan (karies, tambalan), atau klik nomor gigi untuk
              kondisi seluruh gigi (cabut, mahkota, hilang).
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <OdontogramChart
            state={state}
            selection={selection}
            onSelectTooth={selectTooth}
            onToggleSurface={toggleSurface}
          />
          <OdontogramLegend />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Editor */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {selection ? toothLabel(selection.tooth) : "Pilih gigi"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selection ? (
              <p className="text-sm text-muted-foreground">
                Klik gigi pada peta untuk {editable ? "mencatat kondisi atau tindakan" : "melihat riwayatnya"}.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Kondisi sekarang:</span>
                  {selectedState?.condition && (
                    <Badge variant="outline">{CONDITIONS[selectedState.condition].label}</Badge>
                  )}
                  {Object.entries(selectedState?.surfaces ?? {}).map(([s, c]) => (
                    <Badge key={s} variant="outline">
                      {s}: {CONDITIONS[c as OdontogramCondition].label}
                    </Badge>
                  ))}
                  {!selectedState && <span>tidak ada catatan</span>}
                </div>

                {editable && (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Dicatat untuk:</span>
                      {surfaceMode ? (
                        selection.surfaces.map((s) => (
                          <Badge key={s} className="gap-1">
                            {s} · {SURFACE_LABEL[s]}
                            <button
                              type="button"
                              aria-label={`Hapus permukaan ${s}`}
                              onClick={() => toggleSurface(selection.tooth, s)}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      ) : (
                        <Badge variant="secondary">Seluruh gigi</Badge>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>Kondisi</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {options.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setCondition(c)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                              condition === c ? "border-primary bg-primary/10 font-semibold" : "hover:bg-muted"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-sm border"
                              style={{ background: CONDITIONS[c].color, borderColor: CONDITIONS[c].color }}
                            />
                            {CONDITIONS[c].label}
                          </button>
                        ))}
                      </div>
                      {!surfaceMode && (
                        <p className="text-xs text-muted-foreground">
                          Untuk karies/tambalan, klik permukaan giginya di peta.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Tindakan bertarif (opsional)</Label>
                        <Select value={serviceId} onValueChange={pickService}>
                          <SelectTrigger>
                            <SelectValue placeholder="Tanpa tagihan" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE}>Tanpa tagihan</SelectItem>
                            {services.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                {s.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Keterangan tindakan</Label>
                        <Input
                          value={treatment}
                          onChange={(e) => setTreatment(e.target.value)}
                          placeholder="mis. Tambal komposit"
                          maxLength={150}
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Catatan</Label>
                      <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" onClick={() => setSelection(null)}>
                        Batal
                      </Button>
                      <Button type="button" onClick={save} disabled={!condition || saving}>
                        {saving ? (
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : serviceId !== NONE ? (
                          <Receipt className="mr-1.5 h-4 w-4" />
                        ) : (
                          <Save className="mr-1.5 h-4 w-4" />
                        )}
                        Catat gigi {selection.tooth}
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Riwayat */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {selection ? `Riwayat gigi ${selection.tooth}` : "Riwayat terbaru"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada catatan.</p>
            ) : (
              <ul className="space-y-2 max-h-[360px] overflow-y-auto">
                {history.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-2 rounded-md border p-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">
                        Gigi {e.tooth}
                        {e.surfaces?.length ? ` (${e.surfaces.join(",")})` : ""} ·{" "}
                        <span style={{ color: CONDITIONS[e.condition].color === "#ffffff" ? undefined : CONDITIONS[e.condition].color }}>
                          {CONDITIONS[e.condition].label}
                        </span>
                      </p>
                      {e.treatment && <p className="text-muted-foreground">Tindakan: {e.treatment}</p>}
                      {e.notes && <p className="text-muted-foreground">{e.notes}</p>}
                      <p className="text-xs text-muted-foreground">
                        {fmtDate(e.visit_date ?? e.created_at)}
                        {e.created_by_name ? ` · ${e.created_by_name}` : ""}
                      </p>
                    </div>
                    {editable && e.medical_record_id === medicalRecordId && e.record_status === "in_progress" && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-destructive"
                        aria-label="Hapus catatan"
                        onClick={() => remove(e.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Versi cetak (disalin ke jendela cetak) */}
      <div ref={printRef} className="hidden">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: "2px solid #0f172a", paddingBottom: 8, marginBottom: 12 }}>
          <div>
            <h1>{user?.clinic?.name ?? "Klinik"}</h1>
            <div style={{ fontSize: 12 }}>Odontogram Pasien</div>
          </div>
          <div style={{ fontSize: 12, textAlign: "right" }}>
            <div><b>{patientName}</b></div>
            <div>No. RM: {patientRm}</div>
            <div>Dicetak: {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</div>
          </div>
        </div>
        <OdontogramChart state={state} size={36} />
        <div style={{ marginTop: 10 }}>
          <OdontogramLegend />
        </div>
        <h2>Riwayat Tindakan</h2>
        <table>
          <thead>
            <tr><th>Tanggal</th><th>Gigi</th><th>Kondisi</th><th>Tindakan</th><th>Catatan</th><th>Dokter</th></tr>
          </thead>
          <tbody>
            {[...(data?.entries ?? [])].reverse().map((e) => (
              <tr key={e.id}>
                <td>{fmtDate(e.visit_date ?? e.created_at)}</td>
                <td>{e.tooth}{e.surfaces?.length ? ` (${e.surfaces.join(",")})` : ""}</td>
                <td>{CONDITIONS[e.condition].label}</td>
                <td>{e.treatment ?? "-"}</td>
                <td>{e.notes ?? "-"}</td>
                <td>{e.created_by_name ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
