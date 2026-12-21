"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PrescriptionForm, type PrescriptionItemData } from "@/components/examination/prescription-form";
import { SoapTextareaField } from "@/components/examination/soap-textarea-field";
import { getApiErrorMessage, getApiFieldErrors } from "@/lib/api-error";
import { notifyTelemedicineChanged, todayISO } from "@/lib/telemedicine";
import telemedicineService from "@/services/telemedicine.service";
import type { Teleconsultation } from "@/types/telemedicine";

type SoapKey = "soap_subjective" | "soap_objective" | "soap_assessment" | "soap_plan";

const SOAP_FIELDS: {
  key: SoapKey;
  letter: string;
  label: string;
  color: string;
  placeholder: string;
  description?: string;
}[] = [
  {
    key: "soap_subjective",
    letter: "S",
    label: "Subjective",
    color: "bg-blue-500",
    placeholder: "Keluhan pasien dari chat / video…",
  },
  {
    key: "soap_objective",
    letter: "O",
    label: "Objective",
    color: "bg-green-500",
    placeholder: "Temuan yang terlihat lewat video / foto (opsional)…",
    description: "Pemeriksaan fisik terbatas pada telekonsultasi.",
  },
  {
    key: "soap_assessment",
    letter: "A",
    label: "Assessment *",
    color: "bg-amber-500",
    placeholder: "Penilaian / diagnosis kerja (wajib)…",
  },
  {
    key: "soap_plan",
    letter: "P",
    label: "Plan",
    color: "bg-purple-500",
    placeholder: "Rencana tata laksana, edukasi, rujukan…",
  },
];

/**
 * Form penyelesaian konsultasi: SOAP + diagnosis, saran, kontrol, dan resep
 * opsional. Backend membuat rekam medis kanal telemedisin & resep ke farmasi.
 */
export function CompleteConsultationDialog({
  consultation,
  open,
  onOpenChange,
  onCompleted,
}: {
  consultation: Teleconsultation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (updated: Teleconsultation) => void;
}) {
  const [soap, setSoap] = useState<Record<SoapKey, string>>({
    soap_subjective: "",
    soap_objective: "",
    soap_assessment: "",
    soap_plan: "",
  });
  const [diagnosis, setDiagnosis] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [items, setItems] = useState<PrescriptionItemData[]>([]);
  const [rxNotes, setRxNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [recording, setRecording] = useState<SoapKey | null>(null);

  // Isi S dari keluhan saat booking setiap kali form dibuka pertama kali
  useEffect(() => {
    if (open) {
      setSoap((s) => (s.soap_subjective ? s : { ...s, soap_subjective: consultation.complaint ?? "" }));
      setErrors({});
    }
  }, [open, consultation.complaint]);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!soap.soap_assessment.trim()) errs.soap_assessment = "Assessment wajib diisi.";
    const badItem = items.findIndex((i) => !i.medicine_name.trim());
    if (badItem >= 0) errs.prescription = `Nama obat ke-${badItem + 1} belum diisi.`;
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error(Object.values(errs)[0]);
      return;
    }

    setSaving(true);
    try {
      const clean = (v: string) => (v.trim() ? v.trim() : null);
      const res = await telemedicineService.complete(consultation.id, {
        soap_subjective: clean(soap.soap_subjective),
        soap_objective: clean(soap.soap_objective),
        soap_assessment: soap.soap_assessment.trim(),
        soap_plan: clean(soap.soap_plan),
        diagnosis: clean(diagnosis),
        recommendations: clean(recommendations),
        follow_up_date: followUp || null,
        prescription: items.length
          ? {
              notes: clean(rxNotes),
              items: items.map((i) => ({
                medicine_id: i.medicine_id,
                medicine_name: i.medicine_name.trim(),
                dosage: i.dosage || undefined,
                frequency: i.frequency || undefined,
                duration: i.duration || undefined,
                quantity: i.quantity || undefined,
                instructions: i.instructions || undefined,
              })),
            }
          : undefined,
      });
      toast.success(res.message ?? "Konsultasi selesai", {
        description: items.length ? "Resep dikirim ke antrean farmasi." : undefined,
      });
      notifyTelemedicineChanged();
      onCompleted(res.data);
      onOpenChange(false);
    } catch (e) {
      setErrors(getApiFieldErrors(e));
      toast.error("Gagal menyelesaikan konsultasi", { description: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Selesaikan Konsultasi</DialogTitle>
          <DialogDescription>
            {consultation.consult_number} · {consultation.patient?.name}. Catatan disimpan sebagai rekam medis
            (kanal telemedisin) dan dikirim ke pasien.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {SOAP_FIELDS.map((f) => (
            <div key={f.key}>
              <SoapTextareaField
                label={f.label}
                badgeLetter={f.letter}
                badgeColor={f.color}
                placeholder={f.placeholder}
                description={f.description}
                rows={f.key === "soap_assessment" || f.key === "soap_subjective" ? 3 : 2}
                value={soap[f.key]}
                onChange={(v) => setSoap((s) => ({ ...s, [f.key]: v }))}
                isRecordingActive={recording === f.key}
                onRecordingStart={() => setRecording(f.key)}
                onRecordingStop={() => setRecording(null)}
              />
              {errors[f.key] && <p className="mt-1 text-xs text-destructive">{errors[f.key]}</p>}
            </div>
          ))}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tele_diagnosis">Diagnosis</Label>
              <Input
                id="tele_diagnosis"
                placeholder="mis. ISPA (J06.9)"
                value={diagnosis}
                maxLength={500}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
              {errors.diagnosis && <p className="text-xs text-destructive">{errors.diagnosis}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tele_follow_up">Tanggal kontrol (opsional)</Label>
              <Input
                id="tele_follow_up"
                type="date"
                min={todayISO()}
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
              />
              {errors.follow_up_date && <p className="text-xs text-destructive">{errors.follow_up_date}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tele_recommendations">Saran / anjuran untuk pasien</Label>
            <Textarea
              id="tele_recommendations"
              rows={3}
              placeholder="mis. Istirahat cukup, perbanyak minum air putih, segera ke IGD bila sesak."
              value={recommendations}
              onChange={(e) => setRecommendations(e.target.value)}
            />
          </div>

          <PrescriptionForm items={items} onChange={setItems} disabled={saving} />
          {items.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="tele_rx_notes">Catatan resep (opsional)</Label>
              <Input
                id="tele_rx_notes"
                placeholder={`Resep telemedisin ${consultation.consult_number}`}
                value={rxNotes}
                onChange={(e) => setRxNotes(e.target.value)}
              />
            </div>
          )}
          {(errors.prescription ||
            Object.entries(errors).find(([k]) => k.startsWith("prescription."))?.[1]) && (
            <p className="text-xs text-destructive">
              {errors.prescription ?? Object.entries(errors).find(([k]) => k.startsWith("prescription."))?.[1]}
            </p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            Selesaikan & Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
