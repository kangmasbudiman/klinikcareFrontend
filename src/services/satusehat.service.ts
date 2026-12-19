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

export interface SatuSehatReadiness {
  patients: { total: number; with_nik: number; with_ihs: number };
  doctors: ReadinessDoctor[];
  departments: ReadinessDepartment[];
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

interface Result<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

const satusehatService = {
  async getSettings() {
    return (await api.get<Result<SatuSehatSettings>>("/api/satusehat/settings")).data.data;
  },
  async saveSettings(payload: SatuSehatSettingsPayload) {
    return (await api.put<Result<SatuSehatSettings>>("/api/satusehat/settings", payload)).data;
  },
  async testConnection() {
    return (await api.post<Result<SatuSehatSettings>>("/api/satusehat/test")).data;
  },
  async getReadiness() {
    return (await api.get<Result<SatuSehatReadiness>>("/api/satusehat/readiness")).data.data;
  },
  async syncPractitioner(userId: number) {
    return (await api.post<Result>(`/api/satusehat/practitioners/${userId}/sync`)).data;
  },
  async syncAllPractitioners() {
    return (await api.post<Result>("/api/satusehat/practitioners/sync")).data;
  },
  async syncPatientsBatch(afterId = 0) {
    return (
      await api.post<
        Result<{ found: number; not_found: number; invalid_nik: number; errors: string[]; last_id: number; remaining: number }>
      >("/api/satusehat/patients/sync", { after_id: afterId })
    ).data;
  },
  async syncLocation(departmentId: number) {
    return (await api.post<Result>(`/api/satusehat/locations/${departmentId}/sync`)).data;
  },
  async syncAllLocations() {
    return (await api.post<Result>("/api/satusehat/locations/sync")).data;
  },
  async getLogs(params: { page?: number; status?: "success" | "failed" } = {}) {
    return (
      await api.get<{ data: SatuSehatLog[]; meta: { current_page: number; last_page: number; total: number } }>(
        "/api/satusehat/logs",
        { params },
      )
    ).data;
  },
};

export default satusehatService;
