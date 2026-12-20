export type ToothSurface = "O" | "M" | "D" | "B" | "L";

export type OdontogramCondition =
  | "sehat"
  | "karies"
  | "tambalan_amalgam"
  | "tambalan_komposit"
  | "sealant"
  | "fraktur"
  | "mahkota"
  | "non_vital"
  | "perawatan_saluran_akar"
  | "sisa_akar"
  | "perlu_cabut"
  | "hilang"
  | "belum_erupsi"
  | "impaksi"
  | "implan"
  | "gigi_tiruan";

export interface ToothState {
  condition: OdontogramCondition | null;
  surfaces: Partial<Record<ToothSurface, OdontogramCondition>>;
}

export interface OdontogramEntry {
  id: number;
  tooth: number;
  surfaces: ToothSurface[] | null;
  condition: OdontogramCondition;
  treatment: string | null;
  notes: string | null;
  created_at: string;
  medical_record_id: number | null;
  record_number: string | null;
  visit_date: string | null;
  record_status: string | null;
  created_by_name: string | null;
}

export interface OdontogramData {
  state: Record<string, ToothState>;
  entries: OdontogramEntry[];
}

export interface NewOdontogramEntry {
  tooth: number;
  surfaces?: ToothSurface[] | null;
  condition: OdontogramCondition;
  treatment?: string | null;
  notes?: string | null;
}
