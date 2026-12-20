import api from "@/lib/axios";

export type BpjsEnvironment = "development" | "production";

export interface BpjsSettings {
  environment: BpjsEnvironment;
  cons_id: string | null;
  has_secret_key: boolean;
  has_user_key: boolean;
  pcare_username: string | null;
  has_pcare_password: boolean;
  app_code: string;
  provider_code: string | null;
  is_enabled: boolean;
  auto_register: boolean;
  auto_send_visit: boolean;
  is_configured: boolean;
  last_tested_at: string | null;
  last_test_ok: boolean | null;
  last_test_message: string | null;
}

export interface BpjsSettingsPayload {
  environment: BpjsEnvironment;
  cons_id: string;
  /** Kosong = rahasia lama tidak diubah */
  secret_key: string;
  user_key: string;
  pcare_username: string;
  pcare_password: string;
  app_code: string;
  provider_code: string;
  is_enabled: boolean;
  auto_register: boolean;
  auto_send_visit: boolean;
}

export interface BpjsParticipant {
  no_kartu: string | null;
  nik: string | null;
  nama: string | null;
  jenis_kelamin: string | null;
  tanggal_lahir: string | null;
  hubungan_keluarga: string | null;
  aktif: boolean;
  keterangan_aktif: string | null;
  kode_provider: string | null;
  nama_provider: string | null;
  kelas: string | null;
  jenis_peserta: string | null;
  no_hp: string | null;
  tunggakan: number | string | null;
}

export interface BpjsReference {
  code: string;
  name: string;
  is_sick_visit?: boolean;
}

export interface BpjsMapping {
  departments: { id: number; code: string; name: string; is_active: boolean; bpjs_poli_code: string | null }[];
  doctors: { id: number; name: string; is_active: boolean; bpjs_doctor_code: string | null }[];
}

export type BpjsSyncStatus = "pending" | "sending" | "registered" | "sent" | "failed" | "cancelled" | null;
export type BpjsVisitFilter = "all" | "unsent" | "sent" | "failed";

export interface BpjsVisit {
  queue_id: number;
  queue_code: string;
  queue_date: string;
  queue_status: string;
  patient: { id: number; name: string; medical_record_number: string; bpjs_number: string | null } | null;
  department: { id: number; name: string; bpjs_poli_code: string | null } | null;
  registration: { status: BpjsSyncStatus; queue_no: string | null; card_no: string | null; error: string | null; attempts: number };
  visit: {
    medical_record_id: number;
    record_number: string;
    record_status: string;
    doctor: string | null;
    status: BpjsSyncStatus;
    visit_no: string | null;
    error: string | null;
    attempts: number;
    sent_at: string | null;
  } | null;
}

export interface BpjsVisitCounts {
  total: number;
  registered: number;
  visit_sent: number;
  failed: number;
}

export interface BpjsLog {
  id: number;
  service: string;
  action: string;
  http_method: string;
  url: string;
  status_code: number | null;
  meta_code: number | null;
  success: boolean;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
}

interface Result<T = unknown> {
  success: boolean;
  message?: string;
  data: T;
}

interface Page<T, M = object> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number } & M;
}

const base = "/api/bpjs";

export const bpjsService = {
  async getSettings() {
    return (await api.get<Result<BpjsSettings>>(`${base}/settings`)).data.data;
  },
  async saveSettings(payload: BpjsSettingsPayload) {
    return (await api.put<Result<BpjsSettings>>(`${base}/settings`, payload)).data;
  },
  async testConnection() {
    return (await api.post<Result<BpjsSettings>>(`${base}/test`)).data;
  },
  /** Nomor kartu 13 digit atau NIK 16 digit. */
  async checkParticipant(number: string) {
    return (await api.get<Result<BpjsParticipant>>(`${base}/peserta`, { params: { number } })).data.data;
  },
  async references(type: "poli" | "dokter" | "kesadaran" | "statuspulang") {
    return (await api.get<Result<BpjsReference[]>>(`${base}/references/${type}`)).data.data;
  },
  async getMapping() {
    return (await api.get<Result<BpjsMapping>>(`${base}/mapping`)).data.data;
  },
  async setDepartmentPoli(departmentId: number, code: string | null) {
    return (await api.put<Result>(`${base}/departments/${departmentId}/poli`, { code })).data;
  },
  async setDoctorCode(userId: number, code: string | null) {
    return (await api.put<Result>(`${base}/doctors/${userId}/code`, { code })).data;
  },
  async getVisits(params: { date_from?: string; date_to?: string; status?: BpjsVisitFilter; page?: number }) {
    return (await api.get<Page<BpjsVisit, { counts: BpjsVisitCounts; date_from: string; date_to: string }>>(`${base}/visits`, { params })).data;
  },
  async register(queueId: number) {
    return (await api.post<Result>(`${base}/queues/${queueId}/register`)).data;
  },
  async sendVisit(medicalRecordId: number) {
    return (await api.post<Result>(`${base}/visits/${medicalRecordId}/send`)).data;
  },
  async getLogs(params: { page?: number; status?: "success" | "failed" }) {
    return (await api.get<Page<BpjsLog>>(`${base}/logs`, { params })).data;
  },
};

export default bpjsService;
