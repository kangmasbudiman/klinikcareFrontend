/**
 * Latar belakang beranimasi halus di belakang seluruh dashboard:
 * gumpalan warna (lime brand, pasir hangat, sage) yang melayang pelan + pola titik.
 * Murni CSS (transform/opacity) agar ringan; animasi berhenti bila pengguna
 * memilih "kurangi gerakan" di sistem operasinya.
 */
export function AnimatedBackground() {
  return (
    <div aria-hidden className="app-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="app-bg-blob app-bg-blob-1" />
      <div className="app-bg-blob app-bg-blob-2" />
      <div className="app-bg-blob app-bg-blob-3" />
      <div className="app-bg-blob app-bg-blob-4" />
      <div className="app-bg-dots" />
    </div>
  );
}
