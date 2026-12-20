/**
 * Latar belakang beranimasi halus di belakang seluruh dashboard:
 * - gumpalan warna yang melayang pelan + pola titik,
 * - garis gelombang tipis yang mengalir di bawah,
 * - partikel kecil (tanda "+" dan lingkaran garis) yang naik perlahan.
 * Warna garis & partikel mengikuti template tema (--color-primary-*).
 * Murni CSS (transform/opacity) agar ringan; animasi berhenti bila pengguna
 * memilih "kurangi gerakan" di sistem operasinya.
 */

// Posisi & tempo partikel tetap (bukan acak) agar render server = klien.
const PARTICLES: { left: number; size: number; dur: number; delay: number; kind: "plus" | "ring" | "dot" }[] = [
  { left: 6, size: 10, dur: 26, delay: 0, kind: "plus" },
  { left: 14, size: 6, dur: 34, delay: 9, kind: "ring" },
  { left: 23, size: 4, dur: 30, delay: 17, kind: "dot" },
  { left: 31, size: 12, dur: 38, delay: 4, kind: "plus" },
  { left: 42, size: 8, dur: 28, delay: 21, kind: "ring" },
  { left: 51, size: 5, dur: 33, delay: 12, kind: "dot" },
  { left: 60, size: 9, dur: 36, delay: 2, kind: "plus" },
  { left: 68, size: 7, dur: 29, delay: 25, kind: "ring" },
  { left: 76, size: 4, dur: 31, delay: 7, kind: "dot" },
  { left: 84, size: 11, dur: 40, delay: 15, kind: "plus" },
  { left: 91, size: 6, dur: 27, delay: 19, kind: "ring" },
  { left: 97, size: 5, dur: 35, delay: 5, kind: "dot" },
];

const WAVES = [
  "M0 120 C 180 80, 360 160, 540 120 S 900 80, 1080 120 S 1260 160, 1440 120",
  "M0 150 C 200 110, 340 190, 560 150 S 880 110, 1100 150 S 1280 190, 1440 150",
  "M0 185 C 160 150, 380 215, 540 185 S 920 150, 1080 185 S 1300 215, 1440 185",
];

export function AnimatedBackground() {
  return (
    <div aria-hidden className="app-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="app-bg-blob app-bg-blob-1" />
      <div className="app-bg-blob app-bg-blob-2" />
      <div className="app-bg-blob app-bg-blob-3" />
      <div className="app-bg-blob app-bg-blob-4" />
      <div className="app-bg-dots" />

      {/* Garis gelombang tipis: dua salinan berdampingan digeser -50% → putaran mulus */}
      <div className="app-bg-waves">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`app-bg-wave app-bg-wave-${i + 1}`}>
            {[0, 1].map((copy) => (
              <svg key={copy} viewBox="0 0 1440 260" preserveAspectRatio="none">
                <path d={WAVES[i]} />
              </svg>
            ))}
          </div>
        ))}
      </div>

      {/* Partikel naik perlahan */}
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className={`app-bg-particle app-bg-particle-${p.kind}`}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            animationDuration: `${p.dur}s`,
            animationDelay: `-${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
