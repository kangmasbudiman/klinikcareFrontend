"use client";

import { useState, useEffect, useRef } from "react";
import { useConfirm } from "@/providers/confirm-provider";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Save,
  CheckCircle,
  User,
  Calendar,
  Building2,
  FileText,
  Stethoscope,
  ClipboardList,
  Pill,
  MessageSquare,
  History,
  Loader2,
  NotebookPen,
  FlaskConical,
  SkipForward,
  Copy,
  Smile,
} from "lucide-react";
import { OdontogramPanel } from "@/components/odontogram/odontogram-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { VitalSignsForm } from "./vital-signs-form";
import {
  PrescriptionForm,
  type PrescriptionItemData,
} from "./prescription-form";
import { ServiceInput, type ServiceItemData } from "./service-input";
import { CpptForm } from "./cppt-form";
import { LabResultsPanel } from "./lab-results-panel";
import { AnamnesisTextareaField } from "./anamnesis-textarea-field";
import { DiagnosisInput, type DiagnosisData } from "./diagnosis-input";
import { PatientHistoryModal } from "./patient-history-modal";
import type {
  MedicalRecord,
  UpdateMedicalRecordPayload,
} from "@/types/medical-record";
import type { Queue } from "@/types/queue";
import type { MedicalRecord as PastRecord } from "@/types/medical-record";
import medicalRecordService from "@/services/medical-record.service";
import { toast } from "sonner";
import { useAuth } from "@/providers/auth-provider";
import { activeModules } from "@/lib/clinic-modules";
import { getApiErrorMessage } from "@/lib/api-error";

interface ExaminationFormProps {
  medicalRecord: MedicalRecord;
  queue: Queue | null;
  onClose: () => void;
  onUpdate: (record: MedicalRecord) => void;
  /** Pasien berikutnya yang menunggu (untuk tombol "Selesai & Berikutnya"). */
  nextQueue?: Queue | null;
  /** Dipanggil setelah selesai bila dokter memilih langsung lanjut ke pasien berikutnya. */
  onCompleteAndNext?: () => void;
}

export function ExaminationForm({
  medicalRecord,
  queue,
  onClose,
  onUpdate,
  nextQueue = null,
  onCompleteAndNext,
}: ExaminationFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("anamnesis");
  const { user } = useAuth();
  const hasPenunjang = activeModules(user).includes("penunjang");
  const hasGigi = activeModules(user).includes("gigi");
  const tabCols = 6 + (hasPenunjang ? 1 : 0) + (hasGigi ? 1 : 0);
  const tabColsClass = { 6: "lg:grid-cols-6", 7: "lg:grid-cols-7", 8: "lg:grid-cols-8" }[tabCols];
  const [resultsRefresh, setResultsRefresh] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [anamnesisRecordingField, setAnamnesisRecordingField] = useState<
    string | null
  >(null);

  // Form state
  const [formData, setFormData] = useState<UpdateMedicalRecordPayload>({
    // Anamnesis
    chief_complaint: medicalRecord.chief_complaint || "",
    present_illness: medicalRecord.present_illness || "",
    past_medical_history: medicalRecord.past_medical_history || "",
    family_history: medicalRecord.family_history || "",
    allergy_notes: medicalRecord.allergy_notes || "",
    // Vital Signs
    blood_pressure_systolic: medicalRecord.blood_pressure_systolic,
    blood_pressure_diastolic: medicalRecord.blood_pressure_diastolic,
    heart_rate: medicalRecord.heart_rate,
    respiratory_rate: medicalRecord.respiratory_rate,
    temperature: medicalRecord.temperature,
    weight: medicalRecord.weight,
    height: medicalRecord.height,
    oxygen_saturation: medicalRecord.oxygen_saturation,
    physical_examination: medicalRecord.physical_examination || "",
    // Diagnosis
    diagnosis: medicalRecord.diagnosis || "",
    diagnosis_notes: medicalRecord.diagnosis_notes || "",
    // Treatment
    treatment: medicalRecord.treatment || "",
    treatment_notes: medicalRecord.treatment_notes || "",
    // Recommendations
    recommendations: medicalRecord.recommendations || "",
    follow_up_date: medicalRecord.follow_up_date || "",
    // CPPT / SOAP
    soap_subjective: medicalRecord.soap_subjective || "",
    soap_objective: medicalRecord.soap_objective || "",
    soap_assessment: medicalRecord.soap_assessment || "",
    soap_plan: medicalRecord.soap_plan || "",
  });

  // Prescription items
  const [prescriptionItems, setPrescriptionItems] = useState<
    PrescriptionItemData[]
  >([]);

  // Services/Tindakan
  const [services, setServices] = useState<ServiceItemData[]>([]);

  // Diagnoses (ICD)
  const [diagnoses, setDiagnoses] = useState<DiagnosisData[]>([]);

  // Load existing prescriptions
  useEffect(() => {
    if (medicalRecord.prescriptions && medicalRecord.prescriptions.length > 0) {
      // Resep yang dibatalkan apotek tidak dimuat ulang ke form.
      const existingItems = medicalRecord.prescriptions
        .filter((p) => p.status !== "cancelled")
        .flatMap((p) =>
        (p.items || []).map((item) => ({
          medicine_id: item.medicine_id ?? undefined,
          medicine_name: item.medicine_name,
          dosage: item.dosage || "",
          frequency: item.frequency || "",
          duration: item.duration || "",
          quantity: item.quantity,
          instructions: item.instructions || "",
        })),
      );
      setPrescriptionItems(existingItems);
    }
  }, [medicalRecord.prescriptions]);

  // Load existing services
  useEffect(() => {
    if (medicalRecord.services && medicalRecord.services.length > 0) {
      setServices(
        medicalRecord.services.map((s) => ({
          service_id: s.service_id ?? undefined,
          service_name: s.service_name,
          quantity: s.quantity,
          unit_price: s.unit_price,
          notes: s.notes ?? undefined,
        })),
      );
    }
  }, [medicalRecord.services]);

  // Load existing diagnoses
  useEffect(() => {
    if (medicalRecord.diagnoses && medicalRecord.diagnoses.length > 0) {
      setDiagnoses(
        medicalRecord.diagnoses.map((d) => ({
          icd_code: d.icd_code || "",
          icd_name: d.icd_name || "",
          diagnosis_type: d.diagnosis_type,
          notes: d.notes || "",
        })),
      );
    }
  }, [medicalRecord.diagnoses]);

  // Kunjungan terakhir pasien (untuk "Salin dari kunjungan terakhir")
  // Diambil terpisah: kunjungan terakhir yang punya diagnosis, dan yang punya resep.
  const [pastVisits, setPastVisits] = useState<PastRecord[]>([]);
  useEffect(() => {
    if (!medicalRecord.patient_id) return;
    let cancelled = false;
    medicalRecordService
      .getPatientMedicalHistory(medicalRecord.patient_id, 1, 5)
      .then((res) => {
        if (!cancelled) setPastVisits(res.data.filter((r) => r.id !== medicalRecord.id));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [medicalRecord.patient_id, medicalRecord.id]);
  const lastDxVisit = pastVisits.find((r) => (r.diagnoses ?? []).length > 0) ?? null;
  const lastRxVisit =
    pastVisits.find((r) =>
      (r.prescriptions ?? []).some((p) => p.status !== "cancelled" && (p.items ?? []).length > 0),
    ) ?? null;
  const visitDate = (r: PastRecord | null) =>
    r?.visit_date
      ? new Date(r.visit_date).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
      : "";

  const lastDiagnoses: DiagnosisData[] = (lastDxVisit?.diagnoses ?? []).map((d) => ({
    icd_code: d.icd_code || "",
    icd_name: d.icd_name || "",
    diagnosis_type: d.diagnosis_type,
    notes: "",
  }));
  const lastPrescriptionItems: PrescriptionItemData[] = (lastRxVisit?.prescriptions ?? [])
    .filter((p) => p.status !== "cancelled")
    .flatMap((p) =>
      (p.items || []).map((item) => ({
        medicine_id: item.medicine_id ?? undefined,
        medicine_name: item.medicine_name,
        dosage: item.dosage || "",
        frequency: item.frequency || "",
        duration: item.duration || "",
        quantity: item.quantity,
        instructions: item.instructions || "",
      })),
    );

  const copyLastDiagnoses = () => {
    const have = new Set(diagnoses.map((d) => d.icd_code));
    const add = lastDiagnoses.filter((d) => !have.has(d.icd_code));
    const hasPrimary = diagnoses.some((d) => d.diagnosis_type === "primary");
    setDiagnoses([
      ...diagnoses,
      ...add.map((d) =>
        hasPrimary && d.diagnosis_type === "primary" ? { ...d, diagnosis_type: "secondary" as DiagnosisData["diagnosis_type"] } : d,
      ),
    ]);
    toast.success(`${add.length} diagnosis disalin dari kunjungan ${visitDate(lastDxVisit)}`);
  };

  const copyLastPrescription = () => {
    const key = (i: PrescriptionItemData) => i.medicine_id ?? i.medicine_name.toLowerCase();
    const have = new Set(prescriptionItems.filter((i) => i.medicine_name).map(key));
    const add = lastPrescriptionItems.filter((i) => !have.has(key(i)));
    setPrescriptionItems([...prescriptionItems.filter((i) => i.medicine_name), ...add]);
    toast.success(`${add.length} obat disalin dari kunjungan ${visitDate(lastRxVisit)}`, {
      description: "Periksa kembali dosis dan jumlahnya.",
    });
  };

  // Deteksi perubahan belum disimpan: bandingkan isi form dengan
  // patokan (diambil setelah data awal dimuat, dan setelah simpan berhasil).
  const confirmDialog = useConfirm();
  const snapshot = JSON.stringify({ formData, prescriptionItems, services, diagnoses });
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const [baseline, setBaseline] = useState<string | null>(null);
  const resetBaseline = () =>
    setTimeout(() => setBaseline(snapshotRef.current), 0);
  useEffect(() => {
    const t = setTimeout(() => setBaseline(snapshotRef.current), 0);
    return () => clearTimeout(t);
  }, []);
  const isDirty = baseline !== null && baseline !== snapshot;

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const handleBack = async () => {
    if (
      isDirty &&
      !(await confirmDialog({
        title: "Keluar tanpa menyimpan?",
        description:
          "Ada perubahan pada form pemeriksaan yang belum disimpan dan akan hilang.",
        confirmText: "Keluar",
        cancelText: "Tetap di sini",
        variant: "destructive",
      }))
    )
      return;
    onClose();
  };


  const handleFieldChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Handle vital signs change
  const handleVitalChange = (field: string, value: number | null) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Save form
  const handleSave = async (silent = false): Promise<boolean> => {
    setIsSaving(true);
    try {
      const payload: UpdateMedicalRecordPayload = {
        ...formData,
        diagnoses: diagnoses
          .filter((d) => d.icd_code || d.icd_name)
          .map((d) => ({
            icd_code: d.icd_code || null,
            icd_name: d.icd_name || null,
            diagnosis_type: d.diagnosis_type,
            notes: d.notes || null,
          })),
        services: services.map((s) => ({
          service_id: s.service_id ?? null,
          service_name: s.service_name,
          quantity: s.quantity,
          unit_price: s.unit_price,
          notes: s.notes ?? null,
        })),
      };

      const response = await medicalRecordService.updateMedicalRecord(
        medicalRecord.id,
        payload,
      );
      onUpdate(response.data);
      setResultsRefresh((n) => n + 1);

      // Save prescription if there are items
      if (
        prescriptionItems.length > 0 &&
        prescriptionItems.some((i) => i.medicine_name)
      ) {
        await medicalRecordService.addPrescription(medicalRecord.id, {
          items: prescriptionItems.filter((i) => i.medicine_name),
        });
      }

      resetBaseline();
      if (!silent) {
        toast.success("Data berhasil disimpan", {
          description: "Data pemeriksaan telah tersimpan",
        });
      }
      return true;
    } catch (error: any) {
      console.error("Error saving:", error);
      toast.error("Gagal menyimpan data", {
        description: getApiErrorMessage(error),
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Complete examination
  const handleComplete = async (goNext = false) => {
    const next = goNext && onCompleteAndNext ? nextQueue : null;
    if (
      !(await confirmDialog({
        title: "Selesaikan pemeriksaan?",
        description: next
          ? `Data disimpan, tagihan dibuat, pasien diteruskan ke kasir, lalu ${next.queue_code}${next.patient ? ` (${next.patient.name})` : ""} langsung dipanggil.`
          : "Data akan disimpan, tagihan dibuat, dan pasien diteruskan ke kasir.",
        confirmText: next ? "Selesaikan & Panggil" : "Selesaikan",
      }))
    )
      return;

    setIsLoading(true);
    try {
      // Simpan dulu — kalau gagal, jangan selesaikan (data dokter bisa hilang)
      const saved = await handleSave(true);
      if (!saved) {
        toast.error("Pemeriksaan belum diselesaikan", {
          description: "Perbaiki data yang gagal disimpan, lalu coba lagi.",
        });
        return;
      }

      // Then complete
      const response = await medicalRecordService.completeExamination(
        medicalRecord.id,
        true,
      );
      toast.success("Pemeriksaan selesai", {
        description:
          "Pasien diteruskan ke kasir. Resume medis bisa ditandatangani di tab Selesai Hari Ini.",
      });
      if (next && onCompleteAndNext) onCompleteAndNext();
      else onClose();
    } catch (error: any) {
      console.error("Error completing:", error);
      toast.error("Gagal menyelesaikan pemeriksaan", {
        description: error.response?.data?.message || "Terjadi kesalahan",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Layanan di form berbeda dengan yang tersimpan → tab Penunjang belum mencerminkannya
  const savedServiceIds = (medicalRecord.services ?? []).map((s) => s.service_id ?? 0).sort().join(",");
  const formServiceIds = services.map((s) => s.service_id ?? 0).sort().join(",");
  const hasUnsavedSupportServices = savedServiceIds !== formServiceIds;

  const patient = medicalRecord.patient;

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleBack}
            aria-label="Kembali"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Form Pemeriksaan
            </h1>
            <p className="text-muted-foreground">
              {medicalRecord.record_number} - {queue?.queue_code}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Belum disimpan
            </span>
          )}
          <Button
            variant="outline"
            onClick={() => handleSave()}
            disabled={isSaving || isLoading}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Simpan
          </Button>
          <Button
            variant={nextQueue && onCompleteAndNext ? "outline" : "default"}
            onClick={() => handleComplete(false)}
            disabled={isLoading || isSaving}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            Selesai Periksa
          </Button>
          {nextQueue && onCompleteAndNext && (
            <Button
              onClick={() => handleComplete(true)}
              disabled={isLoading || isSaving}
              title={`Berikutnya: ${nextQueue.queue_code}${nextQueue.patient ? ` - ${nextQueue.patient.name}` : ""}`}
            >
              <SkipForward className="h-4 w-4 mr-2" />
              Selesai & Panggil {nextQueue.queue_code}
            </Button>
          )}
        </div>
      </motion.div>

      {/* Patient Info Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <User className="h-8 w-8 text-primary" />
              </div>
              <div className="flex-1 grid grid-cols-2 gap-2 md:grid-cols-4">
                <div>
                  <p className="text-sm text-muted-foreground">Nama Pasien</p>
                  <p className="font-semibold">{patient?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">No. RM</p>
                  <p className="font-medium">
                    {patient?.medical_record_number}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Umur / Jenis Kelamin
                  </p>
                  <p className="font-medium">
                    {patient?.age} tahun / {patient?.gender_label}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tipe Pasien</p>
                  <Badge
                    variant={
                      patient?.patient_type === "bpjs" ? "success" : "secondary"
                    }
                  >
                    {patient?.patient_type_label}
                  </Badge>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHistoryOpen(true)}
                >
                  <History className="h-4 w-4 mr-1" />
                  Riwayat
                </Button>
                <Badge variant="outline">
                  <Building2 className="h-3 w-3 mr-1" />
                  {medicalRecord.department?.name}
                </Badge>
                <Badge variant="outline">
                  <Calendar className="h-3 w-3 mr-1" />
                  {new Date(medicalRecord.visit_date).toLocaleDateString(
                    "id-ID",
                  )}
                </Badge>
              </div>
            </div>
            {patient?.allergies && (
              <div className="mt-3 p-2 rounded bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-sm">
                <strong>Alergi:</strong> {patient.allergies}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Form Tabs */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
      >
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList
            className={`flex w-full justify-start overflow-x-auto lg:grid ${tabColsClass}`}
          >
            <TabsTrigger value="anamnesis" className="shrink-0 gap-1">
              <ClipboardList className="h-4 w-4" />
              <span>Anamnesis</span>
            </TabsTrigger>
            <TabsTrigger value="vitals" className="shrink-0 gap-1">
              <Stethoscope className="h-4 w-4" />
              <span>Tanda Vital</span>
            </TabsTrigger>
            <TabsTrigger value="diagnosis" className="shrink-0 gap-1">
              <FileText className="h-4 w-4" />
              <span>Diagnosis</span>
            </TabsTrigger>
            {hasGigi && (
              <TabsTrigger value="odontogram" className="shrink-0 gap-1">
                <Smile className="h-4 w-4" />
                <span>Odontogram</span>
              </TabsTrigger>
            )}
            {hasPenunjang && (
              <TabsTrigger value="results" className="shrink-0 gap-1">
                <FlaskConical className="h-4 w-4" />
                <span>Penunjang</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="prescription" className="shrink-0 gap-1">
              <Pill className="h-4 w-4" />
              <span>Resep</span>
            </TabsTrigger>
            <TabsTrigger value="recommendation" className="shrink-0 gap-1">
              <MessageSquare className="h-4 w-4" />
              <span>Anjuran</span>
            </TabsTrigger>
            <TabsTrigger value="cppt" className="shrink-0 gap-1">
              <NotebookPen className="h-4 w-4" />
              <span>CPPT</span>
            </TabsTrigger>
          </TabsList>

          {/* Anamnesis Tab */}
          <TabsContent value="anamnesis" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Anamnesis (Keluhan)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <AnamnesisTextareaField
                  label="Keluhan Utama"
                  placeholder="Masukkan keluhan utama pasien..."
                  value={formData.chief_complaint || ""}
                  onChange={(val) => handleFieldChange("chief_complaint", val)}
                  rows={3}
                  required
                  isRecordingActive={
                    anamnesisRecordingField === "chief_complaint"
                  }
                  onRecordingStart={() =>
                    setAnamnesisRecordingField("chief_complaint")
                  }
                  onRecordingStop={() => setAnamnesisRecordingField(null)}
                />
                <AnamnesisTextareaField
                  label="Riwayat Penyakit Sekarang"
                  placeholder="Ceritakan perjalanan penyakit..."
                  value={formData.present_illness || ""}
                  onChange={(val) => handleFieldChange("present_illness", val)}
                  rows={3}
                  isRecordingActive={
                    anamnesisRecordingField === "present_illness"
                  }
                  onRecordingStart={() =>
                    setAnamnesisRecordingField("present_illness")
                  }
                  onRecordingStop={() => setAnamnesisRecordingField(null)}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <AnamnesisTextareaField
                    label="Riwayat Penyakit Dahulu"
                    placeholder="Penyakit yang pernah diderita..."
                    value={formData.past_medical_history || ""}
                    onChange={(val) =>
                      handleFieldChange("past_medical_history", val)
                    }
                    rows={2}
                    isRecordingActive={
                      anamnesisRecordingField === "past_medical_history"
                    }
                    onRecordingStart={() =>
                      setAnamnesisRecordingField("past_medical_history")
                    }
                    onRecordingStop={() => setAnamnesisRecordingField(null)}
                  />
                  <AnamnesisTextareaField
                    label="Riwayat Penyakit Keluarga"
                    placeholder="Riwayat penyakit dalam keluarga..."
                    value={formData.family_history || ""}
                    onChange={(val) => handleFieldChange("family_history", val)}
                    rows={2}
                    isRecordingActive={
                      anamnesisRecordingField === "family_history"
                    }
                    onRecordingStart={() =>
                      setAnamnesisRecordingField("family_history")
                    }
                    onRecordingStop={() => setAnamnesisRecordingField(null)}
                  />
                </div>
                <AnamnesisTextareaField
                  label="Catatan Alergi"
                  placeholder="Alergi obat, makanan, dll..."
                  value={formData.allergy_notes || ""}
                  onChange={(val) => handleFieldChange("allergy_notes", val)}
                  rows={2}
                  isRecordingActive={
                    anamnesisRecordingField === "allergy_notes"
                  }
                  onRecordingStart={() =>
                    setAnamnesisRecordingField("allergy_notes")
                  }
                  onRecordingStop={() => setAnamnesisRecordingField(null)}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Vital Signs Tab */}
          <TabsContent value="vitals" className="space-y-4 mt-4">
            <VitalSignsForm
              values={{
                blood_pressure_systolic: formData.blood_pressure_systolic,
                blood_pressure_diastolic: formData.blood_pressure_diastolic,
                heart_rate: formData.heart_rate,
                respiratory_rate: formData.respiratory_rate,
                temperature: formData.temperature,
                weight: formData.weight,
                height: formData.height,
                oxygen_saturation: formData.oxygen_saturation,
              }}
              onChange={handleVitalChange}
            />
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Pemeriksaan Fisik</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Hasil pemeriksaan fisik..."
                  value={formData.physical_examination || ""}
                  onChange={(e) =>
                    handleFieldChange("physical_examination", e.target.value)
                  }
                  rows={4}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Diagnosis Tab */}
          <TabsContent value="diagnosis" className="space-y-4 mt-4">
            {lastDiagnoses.length > 0 && (
              <div className="flex flex-col gap-2 rounded-lg border border-dashed p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-muted-foreground">
                  Diagnosis kunjungan {visitDate(lastDxVisit)}:{" "}
                  <span className="text-foreground">
                    {lastDiagnoses.map((d) => `${d.icd_code} ${d.icd_name}`.trim()).join(", ")}
                  </span>
                </span>
                <Button type="button" size="sm" variant="outline" onClick={copyLastDiagnoses}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Salin diagnosis
                </Button>
              </div>
            )}
            <DiagnosisInput diagnoses={diagnoses} onChange={setDiagnoses} />

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Tindakan / Treatment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Tindakan</Label>
                  <Textarea
                    placeholder="Tindakan yang dilakukan..."
                    value={formData.treatment || ""}
                    onChange={(e) =>
                      handleFieldChange("treatment", e.target.value)
                    }
                    rows={3}
                  />
                </div>
                <div>
                  <Label>Catatan Tambahan</Label>
                  <Textarea
                    placeholder="Catatan tambahan..."
                    value={formData.treatment_notes || ""}
                    onChange={(e) =>
                      handleFieldChange("treatment_notes", e.target.value)
                    }
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Services/Layanan dengan komponen baru */}
            <ServiceInput
              items={services}
              onChange={setServices}
              departmentId={medicalRecord.department_id}
            />
          </TabsContent>

          {hasGigi && medicalRecord.patient_id && (
            <TabsContent value="odontogram" className="mt-4">
              <OdontogramPanel
                patientId={medicalRecord.patient_id}
                patientName={medicalRecord.patient?.name}
                patientRm={medicalRecord.patient?.medical_record_number}
                medicalRecordId={medicalRecord.status === "in_progress" ? medicalRecord.id : undefined}
                onAddService={(item) => setServices((prev) => [...prev, item])}
              />
            </TabsContent>
          )}

          {/* Hasil pemeriksaan penunjang (lab/radiologi) */}
          {hasPenunjang && (
            <TabsContent value="results" className="mt-4">
              <LabResultsPanel
                medicalRecordId={medicalRecord.id}
                refreshKey={resultsRefresh}
                hasUnsavedServices={hasUnsavedSupportServices}
              />
            </TabsContent>
          )}

          {/* Prescription Tab */}
          <TabsContent value="prescription" className="mt-4 space-y-4">
            {lastPrescriptionItems.length > 0 && (
              <div className="flex flex-col gap-2 rounded-lg border border-dashed p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-muted-foreground">
                  Resep kunjungan {visitDate(lastRxVisit)}:{" "}
                  <span className="text-foreground">
                    {lastPrescriptionItems.map((i) => `${i.medicine_name}${i.frequency ? ` ${i.frequency}` : ""}`).join(", ")}
                  </span>
                </span>
                <Button type="button" size="sm" variant="outline" onClick={copyLastPrescription}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Salin resep
                </Button>
              </div>
            )}
            <PrescriptionForm
              items={prescriptionItems}
              onChange={setPrescriptionItems}
            />
          </TabsContent>

          {/* Recommendation Tab */}
          <TabsContent value="recommendation" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Anjuran & Kontrol</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Anjuran untuk Pasien</Label>
                  <Textarea
                    placeholder="Anjuran, saran, dan edukasi untuk pasien..."
                    value={formData.recommendations || ""}
                    onChange={(e) =>
                      handleFieldChange("recommendations", e.target.value)
                    }
                    rows={4}
                  />
                </div>
                <div>
                  <Label>Tanggal Kontrol</Label>
                  <Input
                    type="date"
                    value={formData.follow_up_date || ""}
                    onChange={(e) =>
                      handleFieldChange("follow_up_date", e.target.value)
                    }
                    className="w-full sm:w-48"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* CPPT Tab */}
          <TabsContent value="cppt" className="space-y-4 mt-4">
            <CpptForm
              values={{
                soap_subjective: formData.soap_subjective || "",
                soap_objective: formData.soap_objective || "",
                soap_assessment: formData.soap_assessment || "",
                soap_plan: formData.soap_plan || "",
              }}
              onChange={(field, value) => handleFieldChange(field, value)}
            />
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Patient History Modal */}
      <PatientHistoryModal
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        patient={medicalRecord.patient || null}
      />
    </div>
  );
}
