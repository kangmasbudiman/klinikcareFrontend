import type { Patient } from "./patient";
import type { Prescription } from "./medical-record";

/** Status konsultasi telemedisin (cermin App\Models\Teleconsultation). */
export type TeleconsultationStatus =
  | "pending_payment"
  | "awaiting_confirmation"
  | "rejected"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired";

export interface TeleconsultationMedicalRecord {
  id: number;
  record_number: string;
  visit_date: string;
  chief_complaint: string | null;
  soap_subjective: string | null;
  soap_objective: string | null;
  soap_assessment: string | null;
  soap_plan: string | null;
  diagnosis: string | null;
  recommendations: string | null;
  follow_up_date: string | null;
  prescriptions?: Prescription[];
}

export interface Teleconsultation {
  id: number;
  consult_number: string;
  patient_id: number;
  doctor_id: number;
  department_id: number | null;
  /** Jam dinding klinik "Y-m-d H:i:s" */
  scheduled_at: string;
  ends_at: string;
  duration_minutes: number;
  fee: number;
  complaint: string | null;
  status: TeleconsultationStatus;
  status_label: string;
  payment_due_at: string | null;
  payer_name: string | null;
  payer_bank: string | null;
  transfer_date: string | null;
  submitted_at: string | null;
  payment_confirmed_at: string | null;
  payment_note: string | null;
  invoice_id: number | null;
  started_at: string | null;
  ended_at: string | null;
  medical_record_id: number | null;
  cancel_reason: string | null;
  has_proof: boolean;
  can_chat: boolean;
  can_join_video: boolean;
  unread_count?: number;
  created_at: string;
  updated_at: string;
  patient?: Patient;
  doctor?: { id: number; name: string } | null;
  department?: { id: number; name: string } | null;
  confirmer?: { id: number; name: string } | null;
  medical_record?: TeleconsultationMedicalRecord | null;
}

export interface TelemedicineSummary {
  by_status: Partial<Record<TeleconsultationStatus, number>>;
  awaiting_confirmation: number;
  today: number;
  in_progress: number;
  upcoming: number;
  unread_messages: number;
}

export type TeleMessageSender = "patient" | "doctor" | "staff" | "system";

export interface TeleMessage {
  id: number;
  sender_type: TeleMessageSender;
  sender_name: string | null;
  body: string | null;
  has_attachment: boolean;
  attachment_mime: string | null;
  is_read: boolean;
  created_at: string;
}

export interface TeleMessagesMeta {
  status: TeleconsultationStatus;
  can_chat: boolean;
  can_join_video: boolean;
}

export interface TeleVideo {
  url: string;
  base_url: string;
  room: string;
  display_name: string;
}

export interface TelemedicineSettings {
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  payment_window_minutes: number;
  payment_instructions: string | null;
}

export interface TelemedicineDoctor {
  doctor_id: number;
  name: string;
  email: string;
  configured: boolean;
  is_active: boolean;
  fee: number;
  duration_minutes: number;
  department: { id: number; name: string } | null;
  department_id: number | null;
  bio: string | null;
}

export interface TeleconsultationFilters {
  status?: string;
  date?: string;
  doctor_id?: number;
  search?: string;
  sort?: "latest";
  page?: number;
  per_page?: number;
}

export interface CompleteTeleconsultationPayload {
  soap_subjective?: string | null;
  soap_objective?: string | null;
  soap_assessment: string;
  soap_plan?: string | null;
  diagnosis?: string | null;
  recommendations?: string | null;
  follow_up_date?: string | null;
  prescription?: {
    notes?: string | null;
    items: {
      medicine_id?: number;
      medicine_name: string;
      dosage?: string;
      frequency?: string;
      duration?: string;
      quantity?: number;
      instructions?: string;
    }[];
  };
}
