import api from "@/lib/axios";
import type { ClinicModule } from "@/lib/clinic-modules";

export type SubscriptionStatus = "trial" | "active" | "expiring" | "expired" | "inactive";

export type OrderStatus =
  | "pending_payment"
  | "awaiting_confirmation"
  | "paid"
  | "rejected"
  | "cancelled";

export interface SubscriptionOrder {
  id: number;
  order_number: string;
  plan: string;
  plan_label: string;
  months: number;
  amount: number;
  status: OrderStatus;
  status_label: string;
  has_proof: boolean;
  payer_name: string | null;
  payer_bank: string | null;
  transfer_date: string | null;
  notes: string | null;
  admin_note: string | null;
  submitted_at: string | null;
  decided_at: string | null;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
  clinic?: { id: number; code: string; name: string; plan: string; subscription_ends_at: string | null };
}

export interface BankInfo {
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  instructions: string | null;
}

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
  bank: BankInfo;
  prices: { plan: string; label: string; prices: { months: number; amount: number }[] }[];
  open_order: SubscriptionOrder | null;
  orders: SubscriptionOrder[];
}

const subscriptionService = {
  async get(): Promise<SubscriptionInfo> {
    const res = await api.get<{ data: SubscriptionInfo }>("/api/subscription");
    return res.data.data;
  },
  async createOrder(plan: string, months: number) {
    const res = await api.post<{ data: SubscriptionOrder; message: string }>("/api/subscription/orders", {
      plan,
      months,
    });
    return res.data;
  },
  async submitProof(
    orderId: number,
    payload: { proof: File; payer_name: string; payer_bank: string; transfer_date: string; notes?: string },
  ) {
    const form = new FormData();
    Object.entries(payload).forEach(([k, v]) => v !== undefined && v !== "" && form.append(k, v));
    const res = await api.post<{ data: SubscriptionOrder; message: string }>(
      `/api/subscription/orders/${orderId}/proof`,
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data;
  },
  async cancelOrder(orderId: number) {
    const res = await api.post<{ data: SubscriptionOrder; message: string }>(
      `/api/subscription/orders/${orderId}/cancel`,
    );
    return res.data;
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
