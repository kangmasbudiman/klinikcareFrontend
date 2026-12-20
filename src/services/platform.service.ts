import type { ClinicModule, ClinicType } from "@/lib/clinic-modules";
import api from "@/lib/axios";
import type { BankInfo, SubscriptionOrder } from "@/services/subscription.service";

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
  /** Add-on di luar paket (diberikan admin platform) */
  extra_modules?: ClinicModule[] | null;
  /** Modul yang benar-benar aktif (pilihan ∩ hak paket) */
  active_modules?: ClinicModule[];
  /** Hak modul: isi paket + add-on */
  entitled_modules?: ClinicModule[];
  plan_label?: string;
  created_at: string;
  staff_count?: number;
  patient_count?: number;
  queues_last_30_days?: number;
}

export interface PlanModulesData {
  plans: { key: ClinicPlan; label: string; clinic_count: number }[];
  modules: { key: ClinicModule; label: string; available: boolean }[];
  matrix: Record<ClinicPlan, ClinicModule[]>;
  defaults: Record<ClinicPlan, ClinicModule[]>;
  contact: { whatsapp: string | null; email: string | null };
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

  async getPlanModules() {
    const res = await api.get<{ data: PlanModulesData }>("/api/platform/plan-modules");
    return res.data.data;
  },

  async updatePlanModules(plans: Record<ClinicPlan, ClinicModule[]>) {
    const res = await api.put<{ data: PlanModulesData; message: string }>(
      "/api/platform/plan-modules",
      { plans },
    );
    return res.data;
  },

  async updateSalesContact(contact: { whatsapp: string; email: string }) {
    const res = await api.put<{ data: PlanModulesData; message: string }>(
      "/api/platform/sales-contact",
      { whatsapp: contact.whatsapp || null, email: contact.email || null },
    );
    return res.data;
  },

  async getSubscriptionOrders(params: { status?: string; search?: string; page?: number }) {
    const res = await api.get<{
      data: SubscriptionOrder[];
      meta: { current_page: number; last_page: number; total: number; awaiting: number };
      bank: BankInfo;
    }>("/api/platform/subscription-orders", { params });
    return res.data;
  },

  /** Bukti transfer sebagai blob URL (butuh token, jadi tidak bisa <a href> biasa). */
  async getOrderProofUrl(orderId: number) {
    const res = await api.get(`/api/platform/subscription-orders/${orderId}/proof`, { responseType: "blob" });
    return URL.createObjectURL(res.data as Blob);
  },

  async confirmOrder(orderId: number, admin_note?: string) {
    const res = await api.post<{ data: SubscriptionOrder; message: string }>(
      `/api/platform/subscription-orders/${orderId}/confirm`,
      { admin_note: admin_note || null },
    );
    return res.data;
  },

  async rejectOrder(orderId: number, admin_note: string) {
    const res = await api.post<{ data: SubscriptionOrder; message: string }>(
      `/api/platform/subscription-orders/${orderId}/reject`,
      { admin_note },
    );
    return res.data;
  },

  async updatePaymentBank(bank: BankInfo) {
    const res = await api.put<{ data: BankInfo; message: string }>("/api/platform/payment-bank", bank);
    return res.data;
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
