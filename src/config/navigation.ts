import {
  LayoutDashboard,
  Users,
  Settings,
  UserCog,
  Stethoscope,
  ClipboardList,
  Calendar,
  ListOrdered,
  Pill,
  CreditCard,
  FileText,
  Building2,
  Crown,
  Layers,
  Wallet,
  Shield,
  Monitor,
  Ticket,
  Banknote,
  Truck,
  FolderTree,
  Package,
  ShoppingCart,
  PackageCheck,
  ArrowRightLeft,
  TrendingUp,
  TrendingDown,
  BarChart3,
  ScrollText,
  type LucideIcon,
  FileCode2,
  KeyRound,
  PlugZap,
  ShieldCheck,
  Blocks,
  BedDouble,
  DoorOpen,
  Video,
  SlidersHorizontal,
} from "lucide-react";
import type { PlatformRole, UserRole } from "@/types";
import { isPathEnabled, type ClinicModule } from "@/lib/clinic-modules";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
  children?: NavItem[];
  /** Layar publik (monitor/kiosk) — dibuka di tab baru */
  newTab?: boolean;
  /** Lencana angka di menu (dihitung di sidebar) */
  badge?: "telemedicine";
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

// Navigation items per role
const dashboardItem: NavItem = {
  title: "Dashboard",
  href: "/dashboard",
  icon: LayoutDashboard,
  description: "Ringkasan dan statistik",
};

const masterDataSection: NavSection = {
  title: "Master Data",
  items: [
    {
      title: "Pengaturan Klinik",
      href: "/master/clinic",
      icon: Building2,
      description: "Informasi dan pengaturan klinik",
    },
    {
      title: "Jenis & Modul Klinik",
      href: "/master/modules",
      icon: Blocks,
      description: "Pilih fitur yang dipakai klinik",
    },
    {
      title: "Departemen/Poli",
      href: "/master/departments",
      icon: Building2,
      description: "Kelola departemen dan poli",
    },
    {
      title: "Layanan",
      href: "/master/services",
      icon: ClipboardList,
      description: "Kelola layanan dan tarif",
    },
    {
      title: "Kode ICD",
      href: "/master/icd-codes",
      icon: FileText,
      description: "Kelola kode diagnosis ICD",
    },
    {
      title: "SATUSEHAT",
      href: "/master/satusehat",
      icon: PlugZap,
      description: "Koneksi & kesiapan data SATUSEHAT Kemenkes",
    },
    {
      title: "BPJS PCare",
      href: "/master/bpjs",
      icon: ShieldCheck,
      description: "Bridging pendaftaran & kunjungan pasien BPJS",
    },
  ],
};

const userManagementSection: NavSection = {
  title: "Manajemen User",
  items: [
    {
      title: "Daftar User",
      href: "/users",
      icon: Users,
      description: "Kelola pengguna sistem",
    },
    {
      title: "Hak Akses",
      href: "/settings/roles",
      icon: Shield,
      description: "Kelola role dan permission",
    },
  ],
};

const patientSection: NavSection = {
  title: "Pasien",
  items: [
    {
      title: "Daftar Pasien",
      href: "/patients",
      icon: Users,
      description: "Data pasien",
    },
    {
      title: "Rekam Medis",
      href: "/medical-records",
      icon: ClipboardList,
      description: "Riwayat rekam medis",
    },
  ],
};

const operationalSection: NavSection = {
  title: "Operasional",
  items: [
    {
      title: "Jadwal Dokter",
      href: "/schedules",
      icon: Calendar,
      description: "Kelola jadwal praktek",
    },
    {
      title: "Antrian",
      href: "/queue",
      icon: ListOrdered,
      description: "Sistem antrian pasien",
    },
    {
      title: "Atur Antrian per Poli",
      href: "/queue/settings",
      icon: Settings,
      description: "Konfigurasi antrian per poli",
    },
    {
      title: "Pemeriksaan",
      href: "/examination",
      icon: Stethoscope,
      description: "Pemeriksaan pasien",
    },
  ],
};

// Layar untuk monitor ruang tunggu & mesin anjungan — di luar tampilan aplikasi
const publicScreenSection: NavSection = {
  title: "Layar Publik",
  items: [
    {
      title: "Display Antrian",
      href: "/queue/display",
      icon: Monitor,
      description: "Tampilan antrian untuk monitor",
      newTab: true,
    },
    {
      title: "Anjungan Pasien",
      href: "/kiosk",
      icon: Ticket,
      description: "Mesin ambil antrian pasien",
      newTab: true,
    },
  ],
};

const inpatientBoardItem: NavItem = {
  title: "Papan Bed",
  href: "/inpatient",
  icon: BedDouble,
  description: "Bed & pasien rawat inap",
};

const inpatientSection: NavSection = {
  title: "Rawat Inap",
  items: [
    inpatientBoardItem,
    {
      title: "Kamar & Bed",
      href: "/inpatient/rooms",
      icon: DoorOpen,
      description: "Master kamar, kelas, dan tarif",
    },
  ],
};

const pharmacySection: NavSection = {
  title: "Farmasi",
  items: [
    {
      title: "Supplier",
      href: "/pharmacy/suppliers",
      icon: Truck,
      description: "Kelola data supplier/distributor",
    },
    {
      title: "Kategori Obat",
      href: "/pharmacy/categories",
      icon: FolderTree,
      description: "Kelola kategori obat",
    },
    {
      title: "Master Obat",
      href: "/pharmacy/medicines",
      icon: Pill,
      description: "Kelola data obat",
    },
    {
      title: "Pesanan Pembelian",
      href: "/pharmacy/purchase-orders",
      icon: ShoppingCart,
      description: "Kelola pesanan ke supplier",
    },
    {
      title: "Penerimaan Barang",
      href: "/pharmacy/goods-receipt",
      icon: PackageCheck,
      description: "Penerimaan barang dari supplier",
    },
    {
      title: "Mutasi Stok",
      href: "/pharmacy/stock-movements",
      icon: ArrowRightLeft,
      description: "Catatan keluar masuk barang",
    },
    {
      title: "Penyerahan Resep",
      href: "/pharmacy/prescriptions",
      icon: Package,
      description: "Proses resep obat dari dokter",
    },
  ],
};

const pharmacyReportSection: NavSection = {
  title: "Laporan Farmasi",
  items: [
    {
      title: "Laporan Penerimaan",
      href: "/pharmacy/reports/receipts",
      icon: BarChart3,
      description: "Analisis penerimaan & laba rugi",
    },
    {
      title: "Laporan Stok Masuk",
      href: "/pharmacy/reports/stock-in",
      icon: TrendingUp,
      description: "Laporan obat masuk",
    },
    {
      title: "Laporan Stok Keluar",
      href: "/pharmacy/reports/stock-out",
      icon: TrendingDown,
      description: "Laporan obat keluar",
    },
  ],
};

const paymentSection: NavSection = {
  title: "Pembayaran",
  items: [
    {
      title: "Kasir",
      href: "/cashier",
      icon: CreditCard,
      description: "Transaksi pembayaran",
    },
    {
      title: "Riwayat Transaksi",
      href: "/payments/history",
      icon: FileText,
      description: "Riwayat pembayaran",
    },
  ],
};

const reportSection: NavSection = {
  title: "Laporan",
  items: [
    {
      title: "Laporan Klinik",
      href: "/reports",
      icon: BarChart3,
      description: "Laporan kunjungan, pendapatan, dan kinerja",
    },
    {
      title: "Surat Medis",
      href: "/letters",
      icon: ScrollText,
      description: "Buat dan cetak surat-surat medis",
    },
  ],
};

// Telemedisin (modul `telemedisin`): konsultasi chat & video berbayar transfer
const telemedicineItem: NavItem = {
  title: "Telemedisin",
  href: "/telemedicine",
  icon: Video,
  description: "Konsultasi online chat & video",
  badge: "telemedicine",
};

const telemedicineSection: NavSection = {
  title: "Telemedisin",
  items: [telemedicineItem],
};

const adminTelemedicineSection: NavSection = {
  title: "Telemedisin",
  items: [
    telemedicineItem,
    {
      title: "Pengaturan Telemedisin",
      href: "/telemedicine/settings",
      icon: SlidersHorizontal,
      description: "Rekening pembayaran & dokter telemedisin",
    },
  ],
};

const settingsItem: NavItem = {
  title: "Akun Saya",
  href: "/settings",
  icon: Settings,
  description: "Profil dan kata sandi",
};

const subscriptionItem: NavItem = {
  title: "Langganan",
  href: "/settings/subscription",
  icon: Crown,
  description: "Paket, masa berlaku, dan perpanjangan",
};

// Admin: semua laporan dalam satu grup; Surat Medis ke grup Pasien
const adminPatientSection: NavSection = {
  ...patientSection,
  items: [...patientSection.items, reportSection.items[1]],
};

const adminReportSection: NavSection = {
  title: "Laporan",
  items: [reportSection.items[0], ...pharmacyReportSection.items],
};

// Role-based navigation configuration
export const roleNavigation: Record<UserRole | PlatformRole, NavSection[]> = {
  // Pemilik aplikasi: hanya kelola klinik pelanggan
  platform_admin: [
    {
      title: "Platform",
      items: [
        {
          title: "Klinik Pelanggan",
          href: "/platform/clinics",
          icon: Building2,
          description: "Daftar klinik, langganan, dan pendaftaran klinik baru",
        },
        {
          title: "Pembayaran Langganan",
          href: "/platform/billing",
          icon: Wallet,
          description: "Konfirmasi bukti transfer & rekening pembayaran",
        },
        {
          title: "Paket & Modul",
          href: "/platform/plans",
          icon: Layers,
          description: "Modul yang termasuk di tiap paket langganan",
        },
        {
          title: "Pemantauan SATUSEHAT",
          href: "/platform/satusehat",
          icon: PlugZap,
          description: "Kepatuhan kirim data SATUSEHAT tiap klinik",
        },
      ],
    },
    {
      title: "Data Pusat",
      items: [
        {
          title: "Kode ICD",
          href: "/platform/icd-codes",
          icon: FileCode2,
          description: "Kode ICD-10 & ICD-9-CM untuk semua klinik",
        },
        {
          title: "Hak Akses",
          href: "/platform/permissions",
          icon: KeyRound,
          description: "Daftar hak akses yang bisa diberikan ke peran klinik",
        },
      ],
    },
  ],
  super_admin: [
    { title: "Menu Utama", items: [dashboardItem] },
    adminPatientSection,
    operationalSection,
    adminTelemedicineSection,
    inpatientSection,
    paymentSection,
    pharmacySection,
    adminReportSection,
    publicScreenSection,
    masterDataSection,
    userManagementSection,
    { title: "Lainnya", items: [subscriptionItem, settingsItem] },
  ],
  admin_klinik: [
    { title: "Menu Utama", items: [dashboardItem] },
    adminPatientSection,
    operationalSection,
    adminTelemedicineSection,
    inpatientSection,
    paymentSection,
    pharmacySection,
    adminReportSection,
    publicScreenSection,
    masterDataSection,
    userManagementSection,
    { title: "Lainnya", items: [subscriptionItem, settingsItem] },
  ],
  dokter: [
    { title: "Menu Utama", items: [dashboardItem] },
    {
      title: "Praktek",
      items: [
        {
          title: "Jadwal Saya",
          href: "/schedules",
          icon: Calendar,
          description: "Jadwal praktek saya",
        },
        {
          title: "Antrian Pasien",
          href: "/queue",
          icon: ListOrdered,
          description: "Pasien dalam antrian",
        },
        {
          title: "Pemeriksaan",
          href: "/examination",
          icon: Stethoscope,
          description: "Pemeriksaan pasien",
        },
      ],
    },
    telemedicineSection,
    { title: "Rawat Inap", items: [inpatientBoardItem] },
    patientSection,
    {
      title: "Resep",
      items: [
        {
          title: "Buat Resep",
          href: "/pharmacy/prescriptions/create",
          icon: Stethoscope,
          description: "Buat resep obat",
        },
        {
          title: "Riwayat Resep",
          href: "/pharmacy/prescriptions",
          icon: ClipboardList,
          description: "Riwayat resep",
        },
      ],
    },
    {
      title: "Surat Medis",
      items: [
        {
          title: "Surat Medis",
          href: "/letters",
          icon: ScrollText,
          description: "Buat dan cetak surat medis",
        },
      ],
    },
    { title: "Lainnya", items: [settingsItem] },
  ],
  perawat: [
    { title: "Menu Utama", items: [dashboardItem] },
    {
      title: "Pendaftaran",
      items: [
        {
          title: "Daftar Pasien Baru",
          href: "/patients/register",
          icon: Users,
          description: "Daftarkan pasien baru",
        },
        {
          title: "Daftar Pasien",
          href: "/patients",
          icon: Users,
          description: "Data pasien",
        },
      ],
    },
    { title: "Rawat Inap", items: [inpatientBoardItem] },
    {
      title: "Antrian",
      items: [
        {
          title: "Kelola Antrian",
          href: "/queue",
          icon: ListOrdered,
          description: "Kelola antrian pasien",
        },
      ],
    },
    { title: "Lainnya", items: [settingsItem] },
  ],
  kasir: [
    { title: "Menu Utama", items: [dashboardItem] },
    {
      title: "Pembayaran",
      items: [
        {
          title: "Kasir",
          href: "/cashier",
          icon: Banknote,
          description: "Pembayaran pasien",
        },
        {
          title: "Riwayat Transaksi",
          href: "/payments/history",
          icon: FileText,
          description: "Riwayat pembayaran",
        },
      ],
    },
    telemedicineSection,
    { title: "Lainnya", items: [settingsItem] },
  ],
  pasien: [
    { title: "Menu Utama", items: [dashboardItem] },
    {
      title: "Layanan",
      items: [
        {
          title: "Booking",
          href: "/booking",
          icon: Calendar,
          description: "Booking jadwal periksa",
        },
        {
          title: "Riwayat Kunjungan",
          href: "/visits",
          icon: ClipboardList,
          description: "Riwayat kunjungan",
        },
        {
          title: "Rekam Medis",
          href: "/my-records",
          icon: FileText,
          description: "Rekam medis saya",
        },
      ],
    },
    { title: "Lainnya", items: [settingsItem] },
  ],
  apoteker: [
    { title: "Menu Utama", items: [dashboardItem] },
    pharmacySection,
    pharmacyReportSection,
    {
      title: "Pasien",
      items: [
        {
          title: "Daftar Pasien",
          href: "/patients",
          icon: Users,
          description: "Lihat data pasien",
        },
      ],
    },
    reportSection,
    { title: "Lainnya", items: [settingsItem] },
  ],
};

export function getNavigationForRole(
  role: UserRole | PlatformRole,
  modules?: ClinicModule[],
): NavSection[] {
  const sections = roleNavigation[role] || [];
  if (!modules) return sections;
  // Sembunyikan menu milik modul yang tidak aktif di klinik
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => isPathEnabled(item.href, modules))
        .map((item) =>
          item.children
            ? {
                ...item,
                children: item.children.filter((c) =>
                  isPathEnabled(c.href, modules),
                ),
              }
            : item,
        ),
    }))
    .filter((section) => section.items.length > 0);
}
