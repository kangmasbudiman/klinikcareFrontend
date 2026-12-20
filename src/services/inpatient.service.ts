import api from "@/lib/axios";
import type {
  Admission,
  AdmissionCharge,
  AdmissionDetail,
  AdmissionNote,
  BedStats,
  BedStatus,
  ChargeType,
  DischargeType,
  InpatientRoom,
  RoomClass,
} from "@/types/inpatient";
import type { Invoice } from "@/types/medical-record";

type Ok<T> = { success: boolean; message?: string; data: T };

export interface RoomPayload {
  code: string;
  name: string;
  room_class: RoomClass;
  daily_rate: number;
  description?: string | null;
  is_active?: boolean;
  bed_codes?: string[];
}

export interface AdmitPayload {
  patient_id: number;
  doctor_id: number;
  inpatient_bed_id: number;
  admission_diagnosis: string;
  admission_notes?: string;
}

export type NotePayload = Partial<
  Omit<AdmissionNote, "id" | "author" | "author_role" | "noted_at">
>;

export interface ChargePayload {
  item_type: ChargeType;
  service_id?: number;
  medicine_id?: number;
  item_name?: string;
  quantity: number;
  unit_price?: number;
  notes?: string;
}

const inpatientService = {
  async getRooms(all = false) {
    const res = await api.get<Ok<InpatientRoom[]> & { stats: BedStats }>(
      "/api/inpatient/rooms",
      { params: all ? { all: 1 } : {} },
    );
    return res.data;
  },
  async createRoom(payload: RoomPayload) {
    return (await api.post<Ok<InpatientRoom>>("/api/inpatient/rooms", payload)).data;
  },
  async updateRoom(id: number, payload: Partial<RoomPayload>) {
    return (await api.put<Ok<InpatientRoom>>(`/api/inpatient/rooms/${id}`, payload)).data;
  },
  async deleteRoom(id: number) {
    return (await api.delete<Ok<null>>(`/api/inpatient/rooms/${id}`)).data;
  },
  async addBed(roomId: number, code: string) {
    return (await api.post(`/api/inpatient/rooms/${roomId}/beds`, { code })).data;
  },
  async deleteBed(bedId: number) {
    return (await api.delete(`/api/inpatient/beds/${bedId}`)).data;
  },
  async setBedStatus(bedId: number, status: Exclude<BedStatus, "occupied">) {
    return (await api.patch(`/api/inpatient/beds/${bedId}/status`, { status })).data;
  },

  async getAdmissions(
    params: { status?: string; search?: string; page?: number; patient_id?: number; per_page?: number } = {},
  ) {
    const res = await api.get<{
      success: boolean;
      data: Admission[];
      current_page: number;
      last_page: number;
      total: number;
    }>("/api/inpatient/admissions", { params });
    return res.data;
  },
  async getAdmission(id: number | string) {
    return (await api.get<Ok<AdmissionDetail>>(`/api/inpatient/admissions/${id}`)).data;
  },
  async admit(payload: AdmitPayload) {
    return (await api.post<Ok<Admission>>("/api/inpatient/admissions", payload)).data;
  },
  async transfer(id: number, bedId: number) {
    return (
      await api.post<Ok<Admission>>(`/api/inpatient/admissions/${id}/transfer`, {
        inpatient_bed_id: bedId,
      })
    ).data;
  },
  async addNote(id: number, payload: NotePayload) {
    return (await api.post<Ok<AdmissionNote>>(`/api/inpatient/admissions/${id}/notes`, payload)).data;
  },
  async addCharge(id: number, payload: ChargePayload) {
    return (
      await api.post<Ok<AdmissionCharge>>(`/api/inpatient/admissions/${id}/charges`, payload)
    ).data;
  },
  async removeCharge(id: number, chargeId: number) {
    return (await api.delete(`/api/inpatient/admissions/${id}/charges/${chargeId}`)).data;
  },
  async discharge(
    id: number,
    payload: { discharge_type: DischargeType; discharge_diagnosis?: string; discharge_notes?: string },
  ) {
    return (await api.post<Ok<Admission>>(`/api/inpatient/admissions/${id}/discharge`, payload)).data;
  },
  async cancel(id: number) {
    return (await api.post(`/api/inpatient/admissions/${id}/cancel`)).data;
  },
  async getUnpaidInvoices() {
    return (
      await api.get<Ok<(Invoice & { admission?: { admission_number: string; admitted_at: string; discharged_at: string | null; doctor?: { name: string } } })[]>>(
        "/api/inpatient/invoices/unpaid",
      )
    ).data;
  },
};

export default inpatientService;

/** Pesan error dari respons API (validasi / pesan server). */
export function apiMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
    ?.response?.data;
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
  return first || data?.message || fallback;
}
