"use client";

import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { useConfirm } from "@/providers/confirm-provider";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  ScanLine,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import labResultService, {
  type LabResultPayload,
  type LabResultRow,
  type ResultInterpretation,
} from "@/services/lab-result.service";

const INTERPRETATIONS: Record<ResultInterpretation, string> = {
  N: "Normal",
  H: "Tinggi",
  L: "Rendah",
  A: "Abnormal",
};

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
    return first ?? data?.message ?? fallback;
  }
  return fallback;
}

interface Props {
  medicalRecordId: number;
  /** Naikkan setelah rekam medis disimpan agar daftar layanan dimuat ulang. */
  refreshKey: number;
  /** Daftar layanan di form belum disimpan. */
  hasUnsavedServices: boolean;
}

/** Input hasil laboratorium/radiologi untuk layanan penunjang pada kunjungan. */
export function LabResultsPanel({ medicalRecordId, refreshKey, hasUnsavedServices }: Props) {
  const [rows, setRows] = useState<LabResultRow[] | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await labResultService.list(medicalRecordId));
    } catch (error) {
      toast.error(errorMessage(error, "Gagal memuat hasil pemeriksaan"));
      setRows([]);
    }
  }, [medicalRecordId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FlaskConical className="h-4 w-4" />
          Hasil Pemeriksaan Penunjang
        </CardTitle>
        <CardDescription>
          Isi hasil layanan laboratorium & radiologi. Hasil dengan kode LOINC dikirim ke SATUSEHAT
          setelah kunjungan terkirim; hasil yang sudah terkirim tidak bisa diubah.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasUnsavedServices && (
          <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Daftar layanan di tab Diagnosis belum disimpan. Klik Simpan dulu agar layanan penunjang yang baru muncul di sini.
          </p>
        )}
        {!rows ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Belum ada layanan laboratorium atau radiologi pada kunjungan ini. Tambahkan di tab Diagnosis
            (bagian Layanan), lalu simpan.
          </p>
        ) : (
          rows.map((row) => (
            <ResultRow
              key={row.service_id}
              row={row}
              medicalRecordId={medicalRecordId}
              onSaved={(next) => setRows(next)}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}

function ResultRow({
  row,
  medicalRecordId,
  onSaved,
}: {
  row: LabResultRow;
  medicalRecordId: number;
  onSaved: (rows: LabResultRow[]) => void;
}) {
  const isLab = row.category === "laboratorium";
  const sent = row.result?.satusehat_status === "sent";
  const [form, setForm] = useState<LabResultPayload>({});
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const confirm = useConfirm();

  useEffect(() => {
    setForm({
      value: row.result?.value ?? "",
      unit: row.result?.unit ?? "",
      reference_range: row.result?.reference_range ?? "",
      interpretation: row.result?.interpretation ?? null,
      conclusion: row.result?.conclusion ?? "",
    });
  }, [row.result]);

  const set = (field: keyof LabResultPayload, value: string | null) =>
    setForm((f) => ({ ...f, [field]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await labResultService.save(medicalRecordId, row.service_id, {
        value: form.value?.trim() || null,
        unit: form.unit?.trim() || null,
        reference_range: form.reference_range?.trim() || null,
        interpretation: form.interpretation || null,
        conclusion: form.conclusion?.trim() || null,
      });
      toast.success(res.message ?? "Hasil disimpan");
      onSaved(res.data);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menyimpan hasil"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Hapus hasil ${row.service_name}?`,
      description: "Hasil pemeriksaan yang sudah diisi akan dihapus dan perlu diinput ulang.",
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    setRemoving(true);
    try {
      const res = await labResultService.remove(medicalRecordId, row.service_id);
      toast.success(res.message ?? "Hasil dihapus");
      onSaved(res.data);
    } catch (error) {
      toast.error(errorMessage(error, "Gagal menghapus hasil"));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted">
            {isLab ? <FlaskConical className="h-4 w-4" /> : <ScanLine className="h-4 w-4" />}
          </span>
          <div>
            <p className="font-medium">{row.service_name}</p>
            <p className="text-xs text-muted-foreground">
              {isLab ? "Laboratorium" : "Radiologi"}
              {row.loinc_code ? (
                <>
                  {" · LOINC "}
                  <span className="font-mono">{row.loinc_code}</span>
                </>
              ) : (
                <span className="text-amber-600"> · belum ada kode LOINC (atur di Master Data → Layanan)</span>
              )}
            </p>
          </div>
        </div>
        <ResultStatus row={row} />
      </div>

      <fieldset disabled={sent || saving} className="space-y-3">
        {isLab && (
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="grid gap-1.5">
              <Label className="text-xs">Hasil</Label>
              <Input
                value={form.value ?? ""}
                onChange={(e) => set("value", e.target.value)}
                placeholder="mis. 110 / Negatif"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Satuan</Label>
              <Input value={form.unit ?? ""} onChange={(e) => set("unit", e.target.value)} placeholder="mg/dL" />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Nilai rujukan</Label>
              <Input
                value={form.reference_range ?? ""}
                onChange={(e) => set("reference_range", e.target.value)}
                placeholder="70 - 140"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Interpretasi</Label>
              <Select
                value={form.interpretation ?? "none"}
                onValueChange={(v) => set("interpretation", v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">-</SelectItem>
                  {Object.entries(INTERPRETATIONS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        <div className="grid gap-1.5">
          <Label className="text-xs">{isLab ? "Catatan / kesimpulan (opsional)" : "Kesimpulan / expertise"}</Label>
          <Textarea
            rows={isLab ? 2 : 3}
            value={form.conclusion ?? ""}
            onChange={(e) => set("conclusion", e.target.value)}
            placeholder={isLab ? "" : "mis. Cor dan pulmo dalam batas normal."}
          />
        </div>
      </fieldset>

      {!sent && (
        <div className="flex justify-end gap-2">
          {row.result && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={removing || saving}
              onClick={remove}
            >
              {removing ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1 h-3.5 w-3.5" />}
              Hapus
            </Button>
          )}
          <Button type="button" size="sm" disabled={saving} onClick={save}>
            {saving && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
            Simpan hasil
          </Button>
        </div>
      )}
    </div>
  );
}

function ResultStatus({ row }: { row: LabResultRow }) {
  const r = row.result;
  if (!r) return <Badge variant="outline">Belum diisi</Badge>;
  switch (r.satusehat_status) {
    case "sent":
      return (
        <Badge className="gap-1 border-0 bg-brand-soft text-brand-text">
          <CheckCircle2 className="h-3 w-3" />
          Terkirim ke SATUSEHAT
        </Badge>
      );
    case "failed":
      return (
        <div className="max-w-xs text-right">
          <Badge className="border-0 bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300">Gagal dikirim</Badge>
          {r.satusehat_error && <p className="mt-1 text-xs text-red-600">{r.satusehat_error}</p>}
        </div>
      );
    case "pending":
    case "sending":
      return <Badge className="border-0 bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Menunggu dikirim</Badge>;
    default:
      return (
        <Badge variant="secondary" title={row.loinc_code ? "Dikirim setelah kunjungan terkirim ke SATUSEHAT" : undefined}>
          Tersimpan
        </Badge>
      );
  }
}
