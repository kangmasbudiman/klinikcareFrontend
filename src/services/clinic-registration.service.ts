import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Tanpa header klinik: pendaftaran membuat klinik baru, bukan milik klinik lain
const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

export interface ClinicRegistrationPayload {
  clinic_name: string;
  code: string;
  owner_name: string;
  phone: string;
  email: string;
  password: string;
  password_confirmation: string;
  type?: string;
  modules?: string[];
}

export interface ClinicRegistrationResult {
  code: string;
  name: string;
  plan: string;
  trial_days: number;
  subscription_ends_at: string | null;
}

export interface CodeCheck {
  code: string | null;
  valid: boolean;
  available: boolean;
  suggestion: string | null;
  trial_days: number;
  open: boolean;
}

const clinicRegistrationService = {
  async checkCode(params: { code?: string; name?: string }): Promise<CodeCheck> {
    const res = await api.get<{ data: CodeCheck }>(
      "/api/clinic-registration/check-code",
      { params },
    );
    return res.data.data;
  },

  async register(
    payload: ClinicRegistrationPayload,
  ): Promise<{ message: string; data: ClinicRegistrationResult }> {
    const res = await api.post("/api/clinic-registration", payload);
    return res.data;
  },
};

export default clinicRegistrationService;
