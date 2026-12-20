/**
 * Ambil pesan error yang bisa dibaca manusia dari respons API (Laravel).
 * 422 → pesan validasi pertama; lainnya → `message` dari server; jaringan → pesan koneksi.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = "Terjadi kesalahan. Silakan coba lagi.",
): string {
  const err = error as {
    response?: { status?: number; data?: { message?: string; errors?: Record<string, string[] | string> } };
    request?: unknown;
  };
  const data = err?.response?.data;
  if (!err?.response) {
    return err?.request ? "Tidak dapat terhubung ke server. Periksa koneksi internet Anda." : fallback;
  }
  const first = data?.errors ? Object.values(data.errors)[0] : undefined;
  const firstMsg = Array.isArray(first) ? first[0] : first;
  if (err.response.status === 422 && firstMsg) return firstMsg;
  return data?.message || firstMsg || fallback;
}

/** Field error validasi Laravel (422) → { field: pesan }. Kosong bila bukan 422. */
export function getApiFieldErrors(error: unknown): Record<string, string> {
  const err = error as { response?: { status?: number; data?: { errors?: Record<string, string[] | string> } } };
  if (err?.response?.status !== 422 || !err.response.data?.errors) return {};
  return Object.fromEntries(
    Object.entries(err.response.data.errors).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
}
