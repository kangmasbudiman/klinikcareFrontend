import api from "@/lib/axios";
import type { NewOdontogramEntry, OdontogramData } from "@/types/odontogram";

export const odontogramService = {
  async get(patientId: number): Promise<OdontogramData> {
    const res = await api.get<{ success: boolean; data: OdontogramData }>(
      `/api/patients/${patientId}/odontogram`,
    );
    return res.data.data;
  },

  async add(medicalRecordId: number, entries: NewOdontogramEntry[]) {
    const res = await api.post(`/api/medical-records/${medicalRecordId}/odontogram`, { entries });
    return res.data;
  },

  async remove(entryId: number) {
    const res = await api.delete(`/api/odontogram-entries/${entryId}`);
    return res.data;
  },
};

export default odontogramService;
