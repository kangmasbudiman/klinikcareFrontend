import api from "@/lib/axios";
import type { ClinicModule } from "@/lib/clinic-modules";

export type SubscriptionStatus = "trial" | "active" | "expiring" | "expired" | "inactive";

export interface SubscriptionInfo {
  clinic: { name: string; code: string };
  plan: string;
  plan_label: string;
  status: SubscriptionStatus;
  subscription_ends_at: string | null;
  /** null = tanpa batas waktu */
  days_left: number | null;
  entitled_modules: ClinicModule[];
  active_modules: ClinicModule[];
  extra_modules: ClinicModule[];
  plans: { key: string; label: string; modules: ClinicModule[] }[];
  modules: { key: ClinicModule; label: string; available: boolean }[];
  contact: { whatsapp: string | null; email: string | null };
}

const subscriptionService = {
  async get(): Promise<SubscriptionInfo> {
    const res = await api.get<{ data: SubscriptionInfo }>("/api/subscription");
    return res.data.data;
  },
};

export default subscriptionService;

/** Tautan hubungi tim penjualan (WhatsApp, lalu email) dengan pesan terisi. */
export function salesLink(
  contact: { whatsapp: string | null; email: string | null } | undefined,
  message: string,
): string | null {
  const wa = contact?.whatsapp || process.env.NEXT_PUBLIC_SALES_WHATSAPP;
  if (wa) return `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
  if (contact?.email) {
    return `mailto:${contact.email}?subject=${encodeURIComponent("Langganan Clinexa")}&body=${encodeURIComponent(message)}`;
  }
  return null;
}
