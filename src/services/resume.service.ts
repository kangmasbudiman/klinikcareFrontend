import api from "@/lib/axios";

/** Kunjungan rawat jalan atau rawat inap yang dibuatkan resume. */
export type ResumeSource = { medical_record_id: number } | { admission_id: number };

/** Bagian yang boleh dirapikan dokter sebelum tanda tangan. */
export interface ResumeFields {
  anamnesis: string | null;
  findings: string | null;
  treatment: string | null;
  condition: string | null;
  advice: string | null;
  follow_up_date: string | null;
}

export interface ResumeContent extends ResumeFields {
  patient: { name: string | null; medical_record_number: string | null };
  visit: { number: string | null; date: string | null; unit: string | null; doctor: string | null };
  diagnoses: { code: string | null; name: string | null; primary: boolean }[];
  procedures: { name: string; quantity: number }[];
  medicines: { name: string; quantity: number | null; usage: string }[];
}

export interface DoctorSignature {
  configured: boolean;
  sip_number: string | null;
  image: string | null;
  updated_at: string | null;
}

export interface ResumeShare {
  id: number;
  channel: "email" | "whatsapp" | "link";
  recipient: string | null;
  created_at: string;
  expires_at: string;
  opened_at: string | null;
}

export interface ResumeContext {
  draft: ResumeContent;
  finished: boolean;
  resume: {
    id: number;
    resume_number: string;
    version: number;
    type: "rawat_jalan" | "rawat_inap";
    doctor_name: string;
    sip_number: string;
    signed_at: string;
  } | null;
  signed_content: ResumeContent | null;
  versions: { id: number; version: number; status: string; doctor_name: string; signed_at: string }[];
  shares: ResumeShare[];
  can_sign: boolean;
  signer_name: string | null;
  signature: DoctorSignature;
  patient: { email: string | null; phone: string | null; has_app_account: boolean };
}

type Ok<T> = { success: boolean; message?: string | null; data: T };

export const resumeService = {
  async context(source: ResumeSource) {
    return (await api.get<Ok<ResumeContext>>("/api/resumes/context", { params: source })).data.data;
  },

  async sign(source: ResumeSource, fields: ResumeFields, pin: string) {
    return (await api.post<Ok<ResumeContext>>("/api/resumes", { ...source, ...fields, pin })).data.data;
  },

  /** PDF butuh token, jadi diambil sebagai blob lalu dibuka dari alamat lokal. */
  async pdfUrl(id: number) {
    const res = await api.get(`/api/resumes/${id}/pdf`, { responseType: "blob" });
    return URL.createObjectURL(res.data as Blob);
  },

  async share(id: number, payload: { channel: ResumeShare["channel"]; email?: string; phone?: string }) {
    return (
      await api.post<Ok<{ url: string; whatsapp_url: string | null; shares: ResumeShare[] }>>(
        `/api/resumes/${id}/share`,
        payload,
      )
    ).data;
  },

  async getSignature() {
    return (await api.get<Ok<DoctorSignature>>("/api/doctor-signature")).data.data;
  },

  async saveSignature(payload: { sip_number: string; image?: string; pin?: string; password: string }) {
    return (await api.put<Ok<DoctorSignature>>("/api/doctor-signature", payload)).data.data;
  },
};

export default resumeService;
