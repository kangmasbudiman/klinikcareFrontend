import api from "@/lib/axios";
import type { ClinicModule, ClinicType } from "@/lib/clinic-modules";

export interface ClinicModuleSettings {
  type: ClinicType;
  type_label: string;
  modules: ClinicModule[];
  plan: string;
  plan_label: string;
  /** Modul yang boleh dinyalakan: isi paket + add-on */
  entitled_modules: ClinicModule[];
  extra_modules: ClinicModule[];
}

const clinicModuleService = {
  async get(): Promise<ClinicModuleSettings> {
    const res = await api.get<{ data: ClinicModuleSettings }>("/api/clinic-modules");
    return res.data.data;
  },
  async update(payload: { type: ClinicType; modules: ClinicModule[] }) {
    const res = await api.put<{ data: ClinicModuleSettings; message: string }>(
      "/api/clinic-modules",
      payload,
    );
    return res.data;
  },
};

export default clinicModuleService;
