const SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function bawahSeribu(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} belas`;
  if (n < 100) {
    const sisa = n % 10;
    return `${SATUAN[Math.floor(n / 10)]} puluh${sisa ? ` ${SATUAN[sisa]}` : ""}`;
  }
  const ratus = Math.floor(n / 100);
  const sisa = n % 100;
  const depan = ratus === 1 ? "seratus" : `${SATUAN[ratus]} ratus`;
  return sisa ? `${depan} ${bawahSeribu(sisa)}` : depan;
}

const SKALA = ["", "ribu", "juta", "miliar", "triliun"];

/** Angka → kata Bahasa Indonesia, mis. 1150000 → "satu juta seratus lima puluh ribu". */
export function terbilang(value: number | string): string {
  let n = Math.floor(Math.abs(Number(value) || 0));
  if (n === 0) return "nol";

  const bagian: string[] = [];
  let i = 0;
  while (n > 0 && i < SKALA.length) {
    const kelompok = n % 1000;
    if (kelompok) {
      const kata =
        i === 1 && kelompok === 1 ? "seribu" : `${bawahSeribu(kelompok)}${SKALA[i] ? ` ${SKALA[i]}` : ""}`;
      bagian.unshift(kata);
    }
    n = Math.floor(n / 1000);
    i++;
  }
  return bagian.join(" ").replace(/\s+/g, " ").trim();
}

/** "Seratus lima puluh ribu rupiah" — huruf depan kapital. */
export function terbilangRupiah(value: number | string): string {
  const s = `${terbilang(value)} rupiah`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
