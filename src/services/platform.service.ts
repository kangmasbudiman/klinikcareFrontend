import api from "@/lib/axios";

export type ClinicPlan = "trial" | "basic" | "pro";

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
  >
>;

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
