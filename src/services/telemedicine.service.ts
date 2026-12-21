import api from "@/lib/axios";
import type {
  CompleteTeleconsultationPayload,
  Teleconsultation,
  TeleconsultationFilters,
  TelemedicineDoctor,
  TelemedicineSettings,
  TelemedicineSummary,
  TeleMessage,
  TeleMessagesMeta,
  TeleVideo,
} from "@/types/telemedicine";

const BASE = "/api/telemedicine";

interface Paginated<T> {
  success: boolean;
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

interface Single<T> {
  success: boolean;
  data: T;
  message?: string;
}

/** Ambil file (bukti transfer / lampiran chat) dengan header Authorization → object URL. */
async function blobUrl(path: string): Promise<{ url: string; type: string }> {
  const res = await api.get(path, { responseType: "blob" });
  const blob = res.data as Blob;
  return { url: URL.createObjectURL(blob), type: blob.type };
}

const telemedicineService = {
  async getConsultations(filters: TeleconsultationFilters = {}) {
    const res = await api.get<Paginated<Teleconsultation>>(`${BASE}/consultations`, { params: filters });
    return res.data;
  },

  async getSummary(): Promise<TelemedicineSummary> {
    const res = await api.get<Single<TelemedicineSummary>>(`${BASE}/summary`);
    const d = res.data.data;
    // Laravel mengirim [] (bukan {}) bila belum ada konsultasi sama sekali
    return { ...d, by_status: Array.isArray(d.by_status) ? {} : d.by_status };
  },

  async getConsultation(id: number | string): Promise<Teleconsultation> {
    const res = await api.get<Single<Teleconsultation>>(`${BASE}/consultations/${id}`);
    return res.data.data;
  },

  getProof(id: number) {
    return blobUrl(`${BASE}/consultations/${id}/proof`);
  },

  async confirmPayment(id: number, note?: string) {
    const res = await api.post<Single<Teleconsultation>>(`${BASE}/consultations/${id}/confirm-payment`, {
      note: note || null,
    });
    return res.data;
  },

  async rejectPayment(id: number, reason: string) {
    const res = await api.post<Single<Teleconsultation>>(`${BASE}/consultations/${id}/reject-payment`, { reason });
    return res.data;
  },

  async start(id: number) {
    const res = await api.post<Single<Teleconsultation>>(`${BASE}/consultations/${id}/start`);
    return res.data;
  },

  async complete(id: number, payload: CompleteTeleconsultationPayload) {
    const res = await api.post<Single<Teleconsultation & { medical_record_id: number }>>(
      `${BASE}/consultations/${id}/complete`,
      payload,
    );
    return res.data;
  },

  async cancel(id: number, reason: string) {
    const res = await api.post<Single<Teleconsultation>>(`${BASE}/consultations/${id}/cancel`, { reason });
    return res.data;
  },

  async getMessages(id: number, afterId?: number) {
    const res = await api.get<{ success: boolean; data: TeleMessage[]; meta: TeleMessagesMeta }>(
      `${BASE}/consultations/${id}/messages`,
      { params: afterId ? { after_id: afterId } : undefined },
    );
    return res.data;
  },

  async sendMessage(id: number, payload: { body?: string; attachment?: File | null }) {
    if (payload.attachment) {
      const form = new FormData();
      if (payload.body) form.append("body", payload.body);
      form.append("attachment", payload.attachment);
      const res = await api.post<Single<TeleMessage>>(`${BASE}/consultations/${id}/messages`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    }
    const res = await api.post<Single<TeleMessage>>(`${BASE}/consultations/${id}/messages`, { body: payload.body });
    return res.data;
  },

  getAttachment(id: number, messageId: number) {
    return blobUrl(`${BASE}/consultations/${id}/messages/${messageId}/attachment`);
  },

  async getVideo(id: number): Promise<TeleVideo> {
    const res = await api.get<Single<TeleVideo>>(`${BASE}/consultations/${id}/video`);
    return res.data.data;
  },

  async getSettings(): Promise<TelemedicineSettings> {
    const res = await api.get<Single<TelemedicineSettings>>(`${BASE}/settings`);
    return res.data.data;
  },

  async updateSettings(payload: TelemedicineSettings) {
    const res = await api.put<Single<TelemedicineSettings>>(`${BASE}/settings`, payload);
    return res.data;
  },

  async getDoctors(): Promise<TelemedicineDoctor[]> {
    const res = await api.get<Single<TelemedicineDoctor[]>>(`${BASE}/doctors`);
    return res.data.data;
  },

  async updateDoctor(
    doctorId: number,
    payload: { is_active: boolean; fee: number; duration_minutes: number; department_id?: number | null; bio?: string | null },
  ) {
    const res = await api.put<Single<unknown>>(`${BASE}/doctors/${doctorId}`, payload);
    return res.data;
  },
};

export default telemedicineService;
