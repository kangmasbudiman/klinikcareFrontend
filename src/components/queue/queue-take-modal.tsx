"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Ticket,
  Loader2,
  Building2,
  CheckCircle,
  Search,
  UserPlus,
  Check,
  ShieldCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { PatientModal } from "@/components/patients/patient-modal";
import type { Department } from "@/types/department";
import type { Queue } from "@/types/queue";
import type { Patient } from "@/types/patient";
import queueService from "@/services/queue.service";
import departmentService from "@/services/department.service";
import patientService from "@/services/patient.service";
import { toast } from "sonner";

const LAST_DEPT_KEY = "clinexa:last-queue-department";

interface QueueTakeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (queue: Queue) => void;
  /** Pasien yang langsung didaftarkan (mis. dari halaman Pasien). */
  initialPatient?: Patient | null;
}

/**
 * Daftar & Antri dalam satu dialog: pilih/daftarkan pasien, pilih poli, selesai.
 * Pasien langsung tertaut ke antrian, jadi dokter dan PCare tahu siapa pasiennya.
 */
export function QueueTakeModal({
  open,
  onOpenChange,
  onSuccess,
  initialPatient = null,
}: QueueTakeModalProps) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);
  const [createdQueue, setCreatedQueue] = useState<Queue | null>(null);
  const [createdCount, setCreatedCount] = useState(0);

  // Pasien
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);

  // Ambil daftar poli; pilih otomatis poli terakhir / satu-satunya poli
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setIsLoadingDepartments(true);
    departmentService
      .getActiveDepartments()
      .then((response) => {
        if (cancelled) return;
        const list = response.data;
        setDepartments(list);
        const last = typeof window !== "undefined" ? localStorage.getItem(LAST_DEPT_KEY) : null;
        if (list.length === 1) setSelectedDepartment(list[0].id.toString());
        else if (last && list.some((d) => d.id.toString() === last)) setSelectedDepartment(last);
      })
      .catch((error) => console.error("Error fetching departments:", error))
      .finally(() => !cancelled && setIsLoadingDepartments(false));
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Reset saat dialog dibuka/ditutup
  useEffect(() => {
    if (open) {
      setSelectedPatient(initialPatient);
    } else {
      setCreatedQueue(null);
      setCreatedCount(0);
      setSelectedPatient(null);
      setSearchQuery("");
      setSearchResults([]);
    }
  }, [open, initialPatient]);

  // Cari pasien
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await patientService.searchPatients(searchQuery.trim());
        setSearchResults(response.data);
      } catch (error) {
        console.error("Error searching patients:", error);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleTakeQueue = async () => {
    if (!selectedDepartment) return;

    setIsSubmitting(true);
    try {
      const response = await queueService.takeQueue({
        department_id: parseInt(selectedDepartment),
        patient_id: selectedPatient?.id ?? null,
      });
      localStorage.setItem(LAST_DEPT_KEY, selectedDepartment);
      setCreatedQueue(response.data);
      setCreatedCount((c) => c + 1);
    } catch (error: any) {
      console.error("Error taking queue:", error);
      toast.error("Gagal mengambil nomor antrian", {
        description: error.response?.data?.message || "Terjadi kesalahan",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (createdQueue) onSuccess(createdQueue);
    onOpenChange(false);
  };

  // Daftarkan pasien berikutnya tanpa menutup dialog (poli tetap)
  const handleNext = () => {
    if (createdQueue) onSuccess(createdQueue);
    setCreatedQueue(null);
    setSelectedPatient(null);
    setSearchQuery("");
    setSearchResults([]);
  };

  const selectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setSearchQuery("");
    setSearchResults([]);
  };

  const isBpjs = (p?: Patient | null) => p?.patient_type === "bpjs";

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : handleClose())}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            {createdQueue ? "Nomor Antrian" : "Daftar & Ambil Antrian"}
          </DialogTitle>
          <DialogDescription>
            {createdQueue
              ? "Pasien sudah masuk antrian"
              : "Pilih pasien dan poli tujuan, lalu ambil nomor antrian"}
          </DialogDescription>
        </DialogHeader>

        {createdQueue ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-6 text-center"
          >
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-100 dark:bg-green-950 mb-3">
              <CheckCircle className="h-7 w-7 text-green-600 dark:text-green-400" />
            </div>
            <p className="text-sm text-muted-foreground mb-1">Nomor Antrian</p>
            <div className="text-6xl font-bold text-primary mb-4">
              {createdQueue.queue_code}
            </div>
            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Pasien</p>
                <p className="font-medium truncate">
                  {createdQueue.patient?.name || selectedPatient?.name || "Belum ada data pasien"}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground">Poli Tujuan</p>
                <p className="font-medium truncate">{createdQueue.department?.name}</p>
              </div>
            </div>
            {isBpjs(createdQueue.patient ?? selectedPatient) && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" />
                Pendaftaran BPJS (PCare) diproses otomatis bila integrasi aktif
              </p>
            )}
          </motion.div>
        ) : (
          <div className="py-2 space-y-5">
            {/* Pasien */}
            <div className="space-y-2">
              <Label>Pasien</Label>
              {selectedPatient ? (
                <div className="p-3 rounded-lg border bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 shrink-0 rounded-full bg-green-500 flex items-center justify-center text-white">
                      <Check className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{selectedPatient.name}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{selectedPatient.medical_record_number}</span>
                        {selectedPatient.patient_type_label && (
                          <Badge className={patientService.getPatientTypeColorClass(selectedPatient.patient_type)}>
                            {selectedPatient.patient_type_label}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedPatient(null)}>
                    Ganti
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        autoFocus
                        placeholder="Cari nama, NIK, No. RM, atau No. BPJS..."
                        className="pl-10"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <Button type="button" variant="outline" onClick={() => setIsPatientModalOpen(true)}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Pasien Baru
                    </Button>
                  </div>

                  {(isSearching || searchResults.length > 0 || searchQuery.trim().length >= 2) && (
                    <div className="max-h-[220px] overflow-y-auto space-y-1.5 rounded-lg border p-1.5">
                      {isSearching && (
                        <div className="flex items-center justify-center py-3">
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        </div>
                      )}
                      {!isSearching && searchResults.length === 0 && (
                        <div className="py-3 text-center text-sm text-muted-foreground">
                          Pasien tidak ditemukan.{" "}
                          <button
                            type="button"
                            className="font-medium text-primary underline-offset-2 hover:underline"
                            onClick={() => setIsPatientModalOpen(true)}
                          >
                            Daftarkan pasien baru
                          </button>
                        </div>
                      )}
                      {searchResults.map((patient) => (
                        <button
                          type="button"
                          key={patient.id}
                          onClick={() => selectPatient(patient)}
                          className="w-full text-left p-2.5 rounded-md hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex items-center gap-3"
                        >
                          <div
                            className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                              patient.gender === "male" ? "bg-blue-500" : "bg-pink-500"
                            }`}
                          >
                            {patient.name.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{patient.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {patient.medical_record_number}
                              {patient.nik ? ` · NIK ${patient.nik}` : ""}
                            </p>
                          </div>
                          {patient.patient_type_label && (
                            <Badge className={patientService.getPatientTypeColorClass(patient.patient_type)}>
                              {patient.patient_type_label}
                            </Badge>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Poli */}
            <div className="space-y-2">
              <Label>
                Poli Tujuan <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Select
                  value={selectedDepartment}
                  onValueChange={setSelectedDepartment}
                  disabled={isLoadingDepartments}
                >
                  <SelectTrigger className="pl-10">
                    <SelectValue placeholder={isLoadingDepartments ? "Memuat..." : "Pilih poli tujuan"} />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id.toString()}>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${departmentService.getColorClass(dept.color)}`} />
                          <span>{dept.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!selectedPatient && (
              <p className="text-xs text-muted-foreground">
                Boleh ambil nomor tanpa pasien (mis. pasien belum datang ke loket), tapi pasien
                harus ditautkan sebelum diperiksa dokter.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {createdQueue ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                Selesai
              </Button>
              <Button onClick={handleNext}>
                <UserPlus className="mr-2 h-4 w-4" />
                Daftarkan Pasien Berikutnya
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
                {createdCount > 0 ? "Tutup" : "Batal"}
              </Button>
              <Button
                onClick={handleTakeQueue}
                disabled={!selectedDepartment || isSubmitting}
                className="min-w-[170px]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Mendaftarkan...
                  </>
                ) : (
                  <>
                    <Ticket className="mr-2 h-4 w-4" />
                    {selectedPatient ? "Daftarkan ke Antrian" : "Ambil Nomor Saja"}
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>

        <PatientModal
          open={isPatientModalOpen}
          onOpenChange={setIsPatientModalOpen}
          onSuccess={(saved) => saved && selectPatient(saved)}
        />
      </DialogContent>
    </Dialog>
  );
}
