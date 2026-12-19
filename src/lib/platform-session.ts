/**
 * Admin platform (pemilik aplikasi) tidak terikat klinik, jadi data global
 * (kode ICD, hak akses) dibaca lewat /api/platform/*, bukan rute klinik.
 */
export function isPlatformAdminSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const user = JSON.parse(localStorage.getItem("auth_user") || "null");
    return user?.is_platform_admin === true;
  } catch {
    return false;
  }
}

/** Prefix API untuk data global: platform admin → /api/platform. */
export function globalDataBase(resource: "icd-codes" | "permissions"): string {
  return isPlatformAdminSession()
    ? `/api/platform/${resource}`
    : `/api/${resource}`;
}
