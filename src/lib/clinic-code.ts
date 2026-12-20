/**
 * Kode klinik untuk halaman publik (kiosk, layar antrian, landing).
 *
 * Multi-tenant: halaman tanpa login harus menyebut kliniknya. Urutan:
 * ?clinic=KODE di URL (lalu disimpan di perangkat) → yang tersimpan →
 * NEXT_PUBLIC_CLINIC_CODE (untuk deploy khusus satu klinik).
 */
const STORAGE_KEY = "clinic_code";

export function getClinicCode(): string | null {
  if (typeof window === "undefined") return null;

  const fromUrl = new URLSearchParams(window.location.search).get("clinic");
  if (fromUrl?.trim()) {
    const code = fromUrl.trim().toUpperCase();
    localStorage.setItem(STORAGE_KEY, code);
    return code;
  }

  return (
    localStorage.getItem(STORAGE_KEY) ||
    loggedInClinicCode() ||
    process.env.NEXT_PUBLIC_CLINIC_CODE ||
    null
  );
}

/**
 * Klinik untuk halaman staf (sudah login): selalu klinik akunnya, bukan kode
 * yang tersimpan dari halaman publik (kiosk/landing) klinik lain.
 */
export function staffClinicCode(): string | null {
  if (typeof window === "undefined") return null;
  return loggedInClinicCode() || getClinicCode();
}

/** Staf yang membuka kiosk/layar antrian dari menu: pakai klinik akunnya. */
function loggedInClinicCode(): string | null {
  try {
    const user = JSON.parse(localStorage.getItem("auth_user") || "null");
    return user?.clinic?.code ?? null;
  } catch {
    return null;
  }
}

export function setClinicCode(code: string) {
  localStorage.setItem(STORAGE_KEY, code.trim().toUpperCase());
}

export function clearClinicCode() {
  localStorage.removeItem(STORAGE_KEY);
}
