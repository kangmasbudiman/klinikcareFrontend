"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Search, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import patientService from "@/services/patient.service";
import userService from "@/services/user.service";
import inpatientService, { apiMessage } from "@/services/inpatient.service";
import type { Patient } from "@/types/patient";
import type { InpatientRoom } from "@/types/inpatient";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rooms: InpatientRoom[];
  defaultBedId?: number | null;
  onAdmitted: (admissionId: number) => void;
}

/** Daftarkan pasien masuk rawat inap: pilih pasien, DPJP, bed, dan diagnosis masuk. */
export function AdmitDialog({ open, onOpenChange, rooms, defaultBedId, onAdmitted }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [doctors, setDoctors] = useState<{ id: number; name: string }[]>([]);
  const [doctorId, setDoctorId] = useState("");
  const [bedId, setBedId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setResults([]);
    setPatient(null);
    setTried(false);
    setDiagnosis("");
    setNotes("");
    setBedId(defaultBedId ? String(defaultBedId) : "");
    userService
      .getDoctorsByDepartment()
      .then((r) => setDoctors(r.data))
      .catch(() => setDoctors([]));
  }, [open, defaultBedId]);

  useEffect(() => {
    if (patient || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const id = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await patientService.searchPatients(query.trim(), 8);
        setResults(r.data);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(id);
  }, [query, patient]);

  const availableRooms = useMemo(
    () =>
      rooms
        .filter((r) => r.is_active)
        .map((r) => ({ ...r, beds: r.beds.filter((b) => b.status === "available") }))
        .filter((r) => r.beds.length > 0),
    [rooms],
  );

  const submit = async () => {
    if (!patient || !doctorId || !bedId || !diagnosis.trim()) {
      setTried(true);
      return;
    }
    setSaving(true);
    try {
      const res = await inpatientService.admit({
        patient_id: patient.id,
        doctor_id: Number(doctorId),
        inpatient_bed_id: Number(bedId),
        admission_diagnosis: diagnosis.trim(),
        admission_notes: notes.trim() || undefined,
      });
      toast.success(res.message ?? "Pasien masuk rawat inap");
      onOpenChange(false);
      onAdmitted(res.data.id);
    } catch (e) {
      toast.error(apiMessage(e, "Gagal mendaftarkan rawat inap"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Daftarkan Rawat Inap</DialogTitle>
          <DialogDescription>Pasien masuk ke bed yang dipilih mulai sekarang.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label>Pasien <span className="text-destructive">*</span></Label>
            {patient ? (
              <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-text">
                  <UserRound className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{patient.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {patient.medical_record_number}
                    {patient.age != null && ` · ${patient.age} th`}
                  </p>
                </div>
                <Button aria-label="Batalkan pilihan pasien" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setPatient(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  className="pl-9"
                  placeholder="Cari nama, No. RM, atau NIK…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {searching && (
                  <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                )}
                {results.length > 0 && (
                  <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
                    {results.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPatient(p)}
                        className="flex w-full flex-col items-start rounded-md px-3 py-2 text-left hover:bg-muted"
                      >
                        <span className="text-sm font-medium">{p.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {p.medical_record_number}
                          {p.age != null && ` · ${p.age} th`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!patient && query.trim().length > 0 && query.trim().length < 2 && (
              <p className="text-xs text-muted-foreground">Ketik minimal 2 huruf untuk mencari.</p>
            )}
            {tried && !patient && <p className="text-xs text-destructive">Pilih pasien terlebih dahulu</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Dokter penanggung jawab (DPJP) <span className="text-destructive">*</span></Label>
              <Select value={doctorId} onValueChange={setDoctorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih dokter" />
                </SelectTrigger>
                <SelectContent>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {tried && !doctorId && <p className="text-xs text-destructive">Pilih DPJP</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Bed <span className="text-destructive">*</span></Label>
              <Select value={bedId} onValueChange={setBedId}>
                <SelectTrigger>
                  <SelectValue placeholder={availableRooms.length ? "Pilih bed" : "Tidak ada bed kosong"} />
                </SelectTrigger>
                <SelectContent>
                  {availableRooms.map((r) => (
                    <SelectGroup key={r.id}>
                      <SelectLabel>
                        {r.name} · {r.room_class_label} · {formatCurrency(Number(r.daily_rate))}
                      </SelectLabel>
                      {r.beds.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {r.name} – bed {b.code}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
              {tried && !bedId && <p className="text-xs text-destructive">Pilih bed</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Diagnosis masuk <span className="text-destructive">*</span></Label>
            <Textarea
              rows={2}
              placeholder="mis. Demam berdarah dengue grade II"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            />
            {tried && !diagnosis.trim() && <p className="text-xs text-destructive">Isi diagnosis masuk</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Catatan (opsional)</Label>
            <Textarea
              rows={2}
              placeholder="Alasan rawat, kondisi saat masuk, pesan untuk perawat…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Masukkan Pasien
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
