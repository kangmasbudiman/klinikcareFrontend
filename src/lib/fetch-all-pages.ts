/**
 * Ambil semua halaman data untuk ekspor/cetak, bertahap per `perPage` baris,
 * alih-alih satu permintaan `per_page: 10000` yang lambat dan bisa terpotong.
 *
 *   const rows = await fetchAllPages((page, per_page) =>
 *     medicalRecordService.getInvoices({ ...filters, page, per_page }));
 */
export async function fetchAllPages<T>(
  fetchPage: (
    page: number,
    perPage: number,
  ) => Promise<{ data: T[]; meta?: { last_page?: number } }>,
  { perPage = 200, maxPages = 100 }: { perPage?: number; maxPages?: number } = {},
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await fetchPage(page, perPage);
    rows.push(...(res.data ?? []));
    const last = res.meta?.last_page;
    if (last ? page >= last : (res.data?.length ?? 0) < perPage) break;
  }
  return rows;
}
