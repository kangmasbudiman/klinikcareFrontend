/**
 * Paket langganan Clinexa & harganya. Satu sumber untuk landing page dan
 * halaman Langganan klinik. Isi modul per paket diatur admin platform
 * (/platform/plans), bukan di sini.
 */

export type PricingPlan = {
  /** Kunci paket di backend (Clinic::PLAN_*) */
  key: "basic" | "pro" | "perintis";
  name: string;
  desc: string;
  monthly: number;
  /** null = tidak ada pilihan tahunan */
  yearly: number | null;
  features: string[];
  badge?: string;
  highlight?: "popular" | "promo";
  note?: string;
  cta: { label: string; href: string };
};

export const pricingPlans: PricingPlan[] = [
  {
    key: "basic",
    name: "Klinik",
    desc: "Semua yang dibutuhkan klinik untuk beroperasi penuh",
    monthly: 249000,
    yearly: 2490000,
    features: [
      "Pendaftaran & antrean",
      "Rekam medis",
      "Farmasi & stok",
      "Kasir",
      "Laporan",
      "SATUSEHAT",
      "BPJS",
      "Aplikasi mobile",
      "Telemedisin (chat & video)",
      "Pengguna tanpa batas",
      "1 lokasi",
    ],
    badge: "Paling Populer",
    highlight: "popular",
    cta: { label: "Coba Gratis", href: "/daftar-klinik" },
  },
  {
    key: "pro",
    name: "Klinik Plus",
    desc: "Untuk klinik yang berkembang dan punya beberapa cabang",
    monthly: 499000,
    yearly: 4990000,
    features: [
      "Semua isi paket Klinik",
      "Multi-cabang",
      "Pengingat WhatsApp ke pasien",
      "Laporan lanjutan",
    ],
    cta: { label: "Coba Gratis", href: "/daftar-klinik" },
  },
  {
    key: "perintis",
    name: "Perintis",
    desc: "Khusus 10 klinik pertama",
    monthly: 199000,
    yearly: null,
    features: [
      "Isi paket Klinik",
      "Harga dikunci 12 bulan",
      "Didampingi langsung sampai jalan",
    ],
    badge: "Terbatas 10 Klinik",
    highlight: "promo",
    note: "Hanya bulanan · harga dikunci 12 bulan",
    cta: { label: "Daftar Perintis", href: "#kontak" },
  },
];

export const formatRupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
