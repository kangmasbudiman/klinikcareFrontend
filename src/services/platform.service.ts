import type { ClinicModule, ClinicType } from "@/lib/clinic-modules";
import api from "@/lib/axios";

/** basic = paket "Klinik", pro = "Klinik Plus" (kunci lama dipertahankan) */
export type ClinicPlan = "trial" | "perintis" | "basic" | "pro";

export interface PlatformClinic {
  id: number;
  code: string;
  name: string;
  plan: ClinicPlan;
  /** platform = didaftarkan pemilik aplikasi, self_signup = daftar sendiri (trial) */
  registered_via: "platform" | "self_signup";
  is_active: boolean;
  is_subscription_valid: boolean;
  subscription_ends_at: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  notes: string | null;
  /** Jenis klinik & modul aktif (lihat lib/clinic-modules) */
  type?: ClinicType;
  modules?: ClinicModule[] | null;
  created_at: string;
  staff_count?: number;
  patient_count?: number;
  queues_last_30_days?: number;
}

export interface PlatformStats {
  total: number;
  active: number;
  expiring_14_days: number;
  expired: number;
}

export interface CreateClinicPayload {
  code: string;
  name: string;
  plan: ClinicPlan;
  subscription_ends_at?: string | null;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  admin_name: string;
  admin_email: string;
  admin_password: string;
}

export type UpdateClinicPayload = Partial<
  Pick<
    PlatformClinic,
    | "name"
    | "plan"
    | "is_active"
    | "subscription_ends_at"
    | "contact_name"
    | "contact_phone"
    | "contact_email"
    | "notes"
    | "type"
  > & { modules: ClinicModule[] }
>;

export type SatuSehatMonitorStatus =
  | "not_configured"
  | "disabled"
  | "connection_error"
  | "sandbox"
  | "no_visits"
  | "below_target"
  | "ok";

interface ReadyCount {
  total: number;
  ready: number;
}

export interface SatuSehatMonitorRow {
  clinic: Pick<PlatformClinic, "id" | "code" | "name" | "plan" | "is_active">;
  connection: {
    configured: boolean;
    enabled: boolean;
    environment: "sandbox" | "production";
    last_test_ok: boolean | null;
    last_tested_at: string | null;
  };
  visits: {
    completed: number;
    sent: number;
    failed: number;
    pending: number;
    unsent: number;
    coverage: number | null;
    meets_target: boolean;
    last_sent_at: string | null;
    last_error: string | null;
  };
  dispense: { completed: number; sent: number; failed: number };
  readiness: { doctors: ReadyCount; departments: ReadyCount; medicines: ReadyCount };
  status: SatuSehatMonitorStatus;
}

export interface SatuSehatMonitorSummary {
  days: number;
  target_percent: number;
  clinics: number;
  connected: number;
  production: number;
  meets_target: number;
  visits_completed: number;
  visits_sent: number;
  visits_failed: number;
  coverage: number | null;
  dispense_sent: number;
}

interface Paginated<T> {
  success: boolean;
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

/** Panel pemilik aplikasi: klinik pelanggan (multi-tenant). */
const platformService = {
  async getClinics(params: { search?: string; status?: string; page?: number }) {
    const res = await api.get<Paginated<PlatformClinic>>("/api/platform/clinics", { params });
    return res.data;
  },

  async getClinic(id: number) {
    const res = await api.get<{ success: boolean; data: PlatformClinic }>(`/api/platform/clinics/${id}`);
    return res.data.data;
  },

  /** Pemantauan kepatuhan kirim data SATUSEHAT semua klinik. */
  async getSatuSehatOverview(days: 7 | 28 | 90 = 28) {
    const res = await api.get<{
      success: boolean;
      data: SatuSehatMonitorRow[];
      summary: SatuSehatMonitorSummary;
    }>("/api/platform/satusehat/overview", { params: { days } });
    return res.data;
  },

  async getStats() {
    const res = await api.get<{ success: boolean; data: PlatformStats }>(
      "/api/platform/clinics/stats",
    );
    return res.data.data;
  },

  async createClinic(payload: CreateClinicPayload) {
    const res = await api.post<{ success: boolean; data: PlatformClinic }>(
      "/api/platform/clinics",
      payload,
    );
    return res.data.data;
  },

  async updateClinic(id: number, payload: UpdateClinicPayload) {
    const res = await api.put<{ success: boolean; data: PlatformClinic }>(
      `/api/platform/clinics/${id}`,
      payload,
    );
    return res.data.data;
  },
};

export default platformService;
