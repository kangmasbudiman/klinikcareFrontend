import api from "@/lib/axios";

export type SatuSehatEnvironment = "sandbox" | "production";

export interface SatuSehatSettings {
  environment: SatuSehatEnvironment;
  client_id: string | null;
  has_client_secret: boolean;
  organization_id: string | null;
  is_enabled: boolean;
  is_configured: boolean;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  last_test_message: string | null;
}

export interface SatuSehatSettingsPayload {
  environment: SatuSehatEnvironment;
  client_id: string;
  /** Kosong = secret lama tidak diubah */
  client_secret: string;
  organization_id: string;
  is_enabled: boolean;
}

export interface ReadinessDoctor {
  id: number;
  name: string;
  nik: string | null;
  satusehat_practitioner_id: string | null;
  is_active: boolean;
}

export interface ReadinessDepartment {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  satusehat_location_id: string | null;
}

export interface ReadinessMedicine {
  id: number;
  code: string;
  name: string;
  generic_name: string | null;
  unit: string | null;
  kfa_code: string | null;
  kfa_name: string | null;
}

export interface KfaProduct {
  kfa_code: string;
  name: string;
  dosage_form: string | null;
  manufacturer: string | null;
}

export interface SatuSehatReadiness {
  patients: { total: number; with_nik: number; with_ihs: number };
  doctors: ReadinessDoctor[];
  departments: ReadinessDepartment[];
  medicines: ReadinessMedicine[];
}

export interface SatuSehatLog {
  id: number;
  resource_type: string;
  action: string;
  http_method: string;
  url: string;
  status_code: number | null;
  success: boolean;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
}

export type EncounterStatus = "pending" | "sending" | "sent" | "failed" | null;
export type EncounterFilter = "all" | "unsent" | "pending" | "sent" | "failed";

export interface SatuSehatEncounter {
  id: number;
  record_number: string;
  visit_date: string | null;
  completed_at: string | null;
  patient: { id: number; name: string; medical_record_number: string } | null;
  doctor: { id: number; name: string } | null;
  department: { id: number; name: string } | null;
  satusehat_status: EncounterStatus;
  satusehat_encounter_id: string | null;
  satusehat_error: string | null;
  satusehat_attempts: number;
  satusehat_sent_at: string | null;
  /** Jumlah resource tersimpan per jenis, mis. { Condition: 1, Observation: 8 } */
  resources: Record<string, number>;
  warnings: string[];
  dispense: { total: number; sent: number; failed: number; error: string | null } | null;
  /** Hasil lab/radiologi ber-LOINC pada kunjungan */
  results: { total: number; sent: number; failed: number; error: string | null } | null;
}

export interface RemoteReference {
  reference: string | null;
  display: string | null;
}

export interface RemoteEncounter {
  encounter: {
    id: string;
    identifier: string | null;
    status: string | null;
    class: string | null;
    period_start: string | null;
    period_end: string | null;
    patient: RemoteReference | null;
    practitioner: RemoteReference | null;
    location: RemoteReference | null;
    organization: string | null;
    last_updated: string | null;
  };
  conditions: {
    id: string | null;
    code: string | null;
    display: string | null;
    clinical_status: string | null;
    recorded_date: string | null;
  }[];
  observations: {
    id: string | null;
    code: string | null;
    display: string | null;
    value: number | null;
    unit: string | null;
    effective: string | null;
  }[];
  environment: "sandbox" | "production";
}

export interface EncounterSummary {
  unsent: number;
  pending: number;
  sent: number;
  failed: number;
}

interface Result<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

/**
 * Klien API SATUSEHAT. `base` default untuk klinik yang login; admin platform
 * memakai /api/platform/clinics/{id}/satusehat (baca saja).
 */
export function createSatuSehatService(base = "/api/satusehat") {
  return {
  async getSettings() {
    return (await api.get<Result<SatuSehatSettings>>(`${base}/settings`)).data.data;
  },
  async saveSettings(payload: SatuSehatSettingsPayload) {
    return (await api.put<Result<SatuSehatSettings>>(`${base}/settings`, payload)).data;
  },
  async testConnection() {
    return (await api.post<Result<SatuSehatSettings>>(`${base}/test`)).data;
  },
  async getReadiness() {
    return (await api.get<Result<SatuSehatReadiness>>(`${base}/readiness`)).data.data;
  },
  async syncPractitioner(userId: number) {
    return (await api.post<Result>(`${base}/practitioners/${userId}/sync`)).data;
  },
  async syncAllPractitioners() {
    return (await api.post<Result>(`${base}/practitioners/sync`)).data;
  },
  async syncPatientsBatch(afterId = 0) {
    return (
      await api.post<
        Result<{ found: number; not_found: number; invalid_nik: number; errors: string[]; last_id: number; remaining: number }>
      >(`${base}/patients/sync`, { after_id: afterId })
    ).data;
  },
  async syncLocation(departmentId: number) {
    return (await api.post<Result>(`${base}/locations/${departmentId}/sync`)).data;
  },
  async syncAllLocations() {
    return (await api.post<Result>(`${base}/locations/sync`)).data;
  },
  async getLogs(params: { page?: number; status?: "success" | "failed" } = {}) {
    return (
      await api.get<{ data: SatuSehatLog[]; meta: { current_page: number; last_page: number; total: number } }>(
        `${base}/logs`,
        { params },
      )
    ).data;
  },
  async getEncounters(params: { page?: number; status?: EncounterFilter; search?: string } = {}) {
    const { status, ...rest } = params;
    return (
      await api.get<{
        data: SatuSehatEncounter[];
        meta: { current_page: number; last_page: number; total: number };
        summary: EncounterSummary;
      }>(`${base}/encounters`, {
        params: { ...rest, status: status && status !== "all" ? status : undefined },
      })
    ).data;
  },
  async getRemoteEncounter(medicalRecordId: number) {
    return (await api.get<Result<RemoteEncounter>>(`${base}/encounters/${medicalRecordId}/remote`)).data.data;
  },
  async sendDispense(medicalRecordId: number) {
    return (await api.post<Result>(`${base}/encounters/${medicalRecordId}/dispense`)).data;
  },
  async sendResults(medicalRecordId: number) {
    return (await api.post<Result>(`${base}/encounters/${medicalRecordId}/results`)).data;
  },
  async searchKfa(keyword: string) {
    return (await api.get<Result<KfaProduct[]>>(`${base}/kfa`, { params: { keyword } })).data.data;
  },
  async setMedicineKfa(medicineId: number, kfa: { kfa_code: string | null; kfa_name: string | null }) {
    return (await api.put<Result>(`${base}/medicines/${medicineId}/kfa`, kfa)).data;
  },
  async sendEncounter(medicalRecordId: number) {
    return (await api.post<Result>(`${base}/encounters/${medicalRecordId}/send`)).data;
  },
  async sendEncounterBatch(afterId = 0) {
    return (
      await api.post<Result<{ sent: number; failed: number; last_id: number; remaining: number }>>(
        `${base}/encounters/send`,
        { after_id: afterId },
      )
    ).data;
  },
  };
}

export type SatuSehatApi = ReturnType<typeof createSatuSehatService>;

const satusehatService = createSatuSehatService();

export default satusehatService;
