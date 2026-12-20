import type { Patient } from "./patient";

export type RoomClass = "vip" | "kelas_1" | "kelas_2" | "kelas_3" | "isolasi" | "khusus";
export type BedStatus = "available" | "occupied" | "cleaning" | "maintenance";
export type AdmissionStatus = "active" | "discharged" | "cancelled";
export type DischargeType = "sembuh" | "membaik" | "rujuk" | "aps" | "meninggal";
export type ChargeType = "service" | "medicine" | "other";

export const ROOM_CLASS_LABELS: Record<RoomClass, string> = {
  vip: "VIP",
  kelas_1: "Kelas 1",
  kelas_2: "Kelas 2",
  kelas_3: "Kelas 3",
  isolasi: "Isolasi",
  khusus: "Khusus",
};

export const BED_STATUS_LABELS: Record<BedStatus, string> = {
  available: "Kosong",
  occupied: "Terisi",
  cleaning: "Dibersihkan",
  maintenance: "Perbaikan",
};

export const DISCHARGE_TYPE_LABELS: Record<DischargeType, string> = {
  sembuh: "Sembuh",
  membaik: "Membaik / kontrol rawat jalan",
  rujuk: "Dirujuk",
  aps: "Pulang atas permintaan sendiri",
  meninggal: "Meninggal",
};

export interface PersonRef {
  id: number;
  name: string;
  role?: string;
}

export interface InpatientBed {
  id: number;
  inpatient_room_id: number;
  code: string;
  status: BedStatus;
  current_admission?: {
    id: number;
    admission_number: string;
    admitted_at: string;
    patient: Patient;
    doctor: PersonRef;
  } | null;
}

export interface InpatientRoom {
  id: number;
  code: string;
  name: string;
  room_class: RoomClass;
  room_class_label: string;
  daily_rate: string | number;
  description: string | null;
  is_active: boolean;
  beds: InpatientBed[];
}

export interface BedStats {
  total: number;
  available: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
}

export interface AdmissionStay {
  id: number;
  room_name: string;
  room_class: RoomClass;
  bed_code: string;
  daily_rate: string | number;
  started_at: string;
  ended_at: string | null;
}

export interface AdmissionNote {
  id: number;
  noted_at: string;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  heart_rate: number | null;
  respiratory_rate: number | null;
  temperature: string | number | null;
  oxygen_saturation: number | null;
  author_role: string | null;
  author?: PersonRef | null;
}

export interface AdmissionCharge {
  id: number;
  item_type: ChargeType;
  item_name: string;
  quantity: number;
  unit_price: string | number;
  total_price: string | number;
  charged_at: string;
  notes: string | null;
  user?: PersonRef | null;
}

export interface RoomChargeRow {
  room_name: string;
  room_class: RoomClass;
  bed_code: string;
  daily_rate: number;
  nights: number;
  total: number;
  started_at: string;
  ended_at: string | null;
}

export interface Admission {
  id: number;
  admission_number: string;
  status: AdmissionStatus;
  admitted_at: string;
  discharged_at: string | null;
  admission_diagnosis: string;
  admission_notes: string | null;
  discharge_type: DischargeType | null;
  discharge_diagnosis: string | null;
  discharge_notes: string | null;
  patient: Patient;
  doctor: PersonRef;
  bed?: (InpatientBed & { room: InpatientRoom }) | null;
  invoice?: {
    id: number;
    invoice_number: string;
    payment_status: "unpaid" | "partial" | "paid";
    total_amount: string | number;
  } | null;
}

export interface AdmissionDetail extends Admission {
  stays: AdmissionStay[];
  notes: AdmissionNote[];
  charges: AdmissionCharge[];
  billing: {
    rooms: RoomChargeRow[];
    nights: number;
    room_total: number;
    charge_total: number;
    total: number;
  };
}
