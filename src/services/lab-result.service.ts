import api from "@/lib/axios";

export type ResultCategory = "laboratorium" | "radiologi";
export type ResultInterpretation = "N" | "H" | "L" | "A";

export interface LabResult {
  id: number;
  value: string | null;
  unit: string | null;
  reference_range: string | null;
  interpretation: ResultInterpretation | null;
  conclusion: string | null;
  observed_at: string | null;
  performer: string | null;
  satusehat_status: "pending" | "sending" | "sent" | "failed" | null;
  satusehat_error: string | null;
  satusehat_sent_at: string | null;
}

export interface LabResultRow {
  service_id: number;
  service_name: string;
  category: ResultCategory;
  loinc_code: string | null;
  loinc_display: string | null;
  result: LabResult | null;
}

export interface LabResultPayload {
  value?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  interpretation?: ResultInterpretation | null;
  conclusion?: string | null;
}

interface RowsResponse {
  success: boolean;
  message?: string;
  data: LabResultRow[];
}

/** Hasil pemeriksaan penunjang (lab/radiologi) per layanan pada kunjungan. */
const labResultService = {
  async list(medicalRecordId: number) {
    return (await api.get<RowsResponse>(`/api/medical-records/${medicalRecordId}/results`)).data.data;
  },
  async save(medicalRecordId: number, serviceId: number, payload: LabResultPayload) {
    return (await api.put<RowsResponse>(`/api/medical-records/${medicalRecordId}/results/${serviceId}`, payload)).data;
  },
  async remove(medicalRecordId: number, serviceId: number) {
    return (await api.delete<RowsResponse>(`/api/medical-records/${medicalRecordId}/results/${serviceId}`)).data;
  },
};

export default labResultService;
