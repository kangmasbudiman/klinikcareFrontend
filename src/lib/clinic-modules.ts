/**
 * Jenis klinik & modul fitur (cermin dari App\Models\Clinic di backend).
 * Menu dan halaman menyesuaikan modul yang aktif di klinik.
 */
import {
  Baby,
  BedDouble,
  Building2,
  FlaskConical,
  HeartPulse,
  Monitor,
  Pill,
  PlugZap,
  ScrollText,
  ShieldCheck,
  Smile,
  Sparkles,
  Stethoscope,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { User } from "@/types";

export type ClinicModule =
  | "farmasi"
  | "penunjang"
  | "antrian_mandiri"
  | "satusehat"
  | "surat_medis"
  | "rawat_inap"
  | "kecantikan"
  | "gigi"
  | "bpjs"
  | "telemedisin";

export type ClinicType =
  | "umum"
  | "utama"
  | "gigi"
  | "kecantikan"
  | "ibu_anak"
  | "rawat_inap";

export interface ModuleInfo {
  key: ClinicModule;
  label: string;
  description: string;
  icon: LucideIcon;
  /** false = belum tersedia ("segera hadir") */
  available: boolean;
}

export interface ClinicTypeInfo {
  key: ClinicType;
  label: string;
  description: string;
  icon: LucideIcon;
  modules: ClinicModule[];
}

export const CLINIC_MODULES: ModuleInfo[] = [
  {
    key: "farmasi",
    label: "Farmasi & Stok Obat",
    description: "Apotek, supplier, pembelian, stok, dan penyerahan resep.",
    icon: Pill,
    available: true,
  },
  {
    key: "penunjang",
    label: "Laboratorium & Radiologi",
    description: "Hasil pemeriksaan penunjang di form pemeriksaan.",
    icon: FlaskConical,
    available: true,
  },
  {
    key: "antrian_mandiri",
    label: "Anjungan & Layar Antrian",
    description: "Pasien ambil nomor sendiri, layar panggilan di TV.",
    icon: Monitor,
    available: true,
  },
  {
    key: "satusehat",
    label: "Integrasi SATUSEHAT",
    description: "Kirim data kunjungan ke platform Kemenkes.",
    icon: PlugZap,
    available: true,
  },
  {
    key: "surat_medis",
    label: "Surat Medis",
    description: "Surat sakit, surat sehat, dan rujukan.",
    icon: ScrollText,
    available: true,
  },
  {
    key: "rawat_inap",
    label: "Rawat Inap",
    description: "Kamar & bed, pasien menginap, visite, tagihan harian.",
    icon: BedDouble,
    available: true,
  },
  {
    key: "kecantikan",
    label: "Perawatan Kecantikan",
    description: "Paket treatment, foto sebelum-sesudah, membership.",
    icon: Sparkles,
    available: false,
  },
  {
    key: "gigi",
    label: "Odontogram Gigi",
    description: "Peta gigi interaktif, riwayat & tindakan per gigi, cetak.",
    icon: Smile,
    available: true,
  },
  {
    key: "bpjs",
    label: "Bridging BPJS (PCare)",
    description: "Cek peserta, pendaftaran & kunjungan pasien BPJS ke PCare.",
    icon: ShieldCheck,
    available: true,
  },
  {
    key: "telemedisin",
    label: "Telemedisin (Chat & Video)",
    description: "Konsultasi online: pasien booking & transfer, dokter chat dan video call.",
    icon: Video,
    available: true,
  },
];

const BASIC: ClinicModule[] = [
  "farmasi",
  "penunjang",
  "antrian_mandiri",
  "satusehat",
  "surat_medis",
];

export const CLINIC_TYPES: ClinicTypeInfo[] = [
  {
    key: "umum",
    label: "Klinik Pratama / Umum",
    description: "Poli umum, dokter keluarga, praktik bersama.",
    icon: Stethoscope,
    modules: BASIC,
  },
  {
    key: "utama",
    label: "Klinik Utama / Spesialis",
    description: "Layanan dokter spesialis.",
    icon: Building2,
    modules: BASIC,
  },
  {
    key: "gigi",
    label: "Klinik Gigi",
    description: "Perawatan & tindakan gigi.",
    icon: Smile,
    modules: ["farmasi", "antrian_mandiri", "satusehat", "surat_medis", "gigi"],
  },
  {
    key: "kecantikan",
    label: "Klinik Kecantikan",
    description: "Estetika, skincare, perawatan kulit.",
    icon: Sparkles,
    modules: ["farmasi", "kecantikan"],
  },
  {
    key: "ibu_anak",
    label: "Klinik Ibu & Anak",
    description: "KIA, bersalin, imunisasi.",
    icon: Baby,
    modules: [...BASIC, "rawat_inap"],
  },
  {
    key: "rawat_inap",
    label: "Klinik Rawat Inap",
    description: "Punya kamar & pasien menginap.",
    icon: HeartPulse,
    modules: [...BASIC, "rawat_inap"],
  },
];

export const ALL_MODULES = CLINIC_MODULES.map((m) => m.key);

export function moduleInfo(key: ClinicModule) {
  return CLINIC_MODULES.find((m) => m.key === key);
}

/** Modul aktif klinik user; tanpa klinik (admin platform) = semua. */
export function activeModules(user: User | null | undefined): ClinicModule[] {
  return (user?.clinic?.modules as ClinicModule[] | undefined) ?? ALL_MODULES;
}

/** Halaman milik modul tertentu. Halaman lain selalu tersedia. */
const PAGE_MODULES: { module: ClinicModule; prefix: string; exact?: boolean }[] = [
  { module: "farmasi", prefix: "/pharmacy/suppliers" },
  { module: "farmasi", prefix: "/pharmacy/purchase-orders" },
  { module: "farmasi", prefix: "/pharmacy/goods-receipt" },
  { module: "farmasi", prefix: "/pharmacy/stock-movements" },
  { module: "farmasi", prefix: "/pharmacy/reports" },
  { module: "farmasi", prefix: "/pharmacy/prescriptions", exact: true },
  { module: "antrian_mandiri", prefix: "/queue/display" },
  { module: "antrian_mandiri", prefix: "/kiosk" },
  { module: "satusehat", prefix: "/master/satusehat" },
  { module: "bpjs", prefix: "/master/bpjs" },
  { module: "surat_medis", prefix: "/letters" },
  { module: "rawat_inap", prefix: "/inpatient" },
  { module: "telemedisin", prefix: "/telemedicine" },
];

export function moduleForPath(path: string): ClinicModule | null {
  const hit = PAGE_MODULES.find((p) =>
    p.exact
      ? path === p.prefix
      : path === p.prefix || path.startsWith(p.prefix + "/"),
  );
  return hit?.module ?? null;
}

export function isPathEnabled(path: string, modules: ClinicModule[]) {
  const mod = moduleForPath(path);
  return !mod || modules.includes(mod);
}

/**
 * Halaman awal setelah login sesuai pekerjaan sehari-hari tiap peran.
 * Bila modul halamannya tidak aktif, kembali ke Dashboard.
 */
const ROLE_HOME: Record<string, string> = {
  dokter: "/examination",
  perawat: "/queue",
  kasir: "/cashier",
  apoteker: "/pharmacy/prescriptions",
};

export function homePathFor(user: User | null | undefined): string {
  if (!user) return "/login";
  if (user.is_platform_admin) return "/platform/clinics";
  // Langganan habis: admin langsung ke halaman Langganan untuk memperpanjang
  if (user.clinic?.subscription_expired) return "/settings/subscription";
  const path = ROLE_HOME[user.role as string];
  return path && isPathEnabled(path, activeModules(user)) ? path : "/dashboard";
}
