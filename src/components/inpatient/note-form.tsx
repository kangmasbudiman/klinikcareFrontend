"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import inpatientService, { apiMessage, type NotePayload } from "@/services/inpatient.service";

const SOAP: { key: "subjective" | "objective" | "assessment" | "plan"; label: string; hint: string }[] = [
  { key: "subjective", label: "S – Subjektif", hint: "Keluhan pasien" },
  { key: "objective", label: "O – Objektif", hint: "Hasil pemeriksaan" },
  { key: "assessment", label: "A – Asesmen", hint: "Penilaian / diagnosis kerja" },
  { key: "plan", label: "P – Rencana", hint: "Terapi & instruksi" },
];

const VITALS: { key: keyof NotePayload; label: string; unit: string; step?: string }[] = [
  { key: "blood_pressure_systolic", label: "Sistolik", unit: "mmHg" },
  { key: "blood_pressure_diastolic", label: "Diastolik", unit: "mmHg" },
  { key: "heart_rate", label: "Nadi", unit: "x/mnt" },
  { key: "respiratory_rate", label: "Napas", unit: "x/mnt" },
  { key: "temperature", label: "Suhu", unit: "°C", step: "0.1" },
  { key: "oxygen_saturation", label: "SpO₂", unit: "%" },
];

/** Catatan visite / CPPT harian dengan format SOAP dan tanda vital. */
export function NoteForm({ admissionId, onSaved }: { admissionId: number; onSaved: () => void }) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const payload: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(form)) {
      if (v.trim() === "") continue;
      payload[k] = VITALS.some((x) => x.key === k) ? Number(v) : v.trim();
    }
    if (Object.keys(payload).length === 0) {
      toast.error("Isi minimal satu bagian catatan");
      return;
    }
    setSaving(true);
    try {
      await inpatientService.addNote(admissionId, payload as NotePayload);
      toast.success("Catatan visite disimpan");
      setForm({});
      onSaved();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menyimpan catatan"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {VITALS.map((v) => (
          <div key={v.key} className="space-y-1">
            <Label className="text-xs">
              {v.label} <span className="text-muted-foreground">({v.unit})</span>
            </Label>
            <Input
              type="number"
              step={v.step ?? "1"}
              className="h-9"
              value={form[v.key] ?? ""}
              onChange={(e) => setForm({ ...form, [v.key]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {SOAP.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label className="text-xs">{f.label}</Label>
            <Textarea
              rows={2}
              placeholder={f.hint}
              value={form[f.key] ?? ""}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <Button onClick={submit} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Simpan Catatan
        </Button>
      </div>
    </div>
  );
}
