/**
 * Pola logo PHM di latar halaman masuk.
 *
 * Aturannya (revisi narasumber Des 2026, putaran kedua: "lebih rapi, tidak
 * berantakan"):
 * - Bentuknya logo asli (`logo-phm-white.svg`), bukan gambar ulang. Versi
 *   putih dipakai karena biru aslinya hampir hilang di atas gradasi navy.
 * - Pola teratur, bukan tebaran: satu ukuran, tegak (tanpa rotasi), jarak
 *   sama, disusun selang-seling seperti bata. Dibuat dengan `<pattern>` SVG,
 *   jadi berulang sendiri mengikuti ukuran layar tanpa posisi yang dihitung
 *   manual dan tanpa logo besar yang terpotong di tepi.
 * - Opasitas tunggal 0,05: cukup untuk terasa, tidak cukup untuk mengganggu
 *   keterbacaan formulir. Tanpa animasi.
 * - Dekoratif murni: `aria-hidden`, tidak bisa diklik, di belakang kartu.
 * - Markup statis, jadi render server dan klien selalu sama (tanpa galat hidrasi).
 */

/** Lebar logo dalam pola (px). Tingginya mengikuti rasio asli logo, 1843 : 1759. */
const LEBAR = 80;
const TINGGI = Math.round((LEBAR * 1759) / 1843);
/** Satu petak pola memuat dua logo: satu di kiri atas, satu bergeser setengah petak. */
const PETAK_X = 320;
const PETAK_Y = 260;
export const OPASITAS_POLA = 0.05;

export function LoginWatermark() {
  const logo = (x: number, y: number) => (
    <image href="/brand/logo-phm-white.svg" x={x} y={y} width={LEBAR} height={TINGGI} preserveAspectRatio="xMidYMid meet" />
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none overflow-hidden">
      <svg data-pola-logo className="absolute inset-0 size-full" style={{ opacity: OPASITAS_POLA }}>
        <defs>
          <pattern id="pola-logo-phm" width={PETAK_X} height={PETAK_Y} patternUnits="userSpaceOnUse">
            {logo((PETAK_X / 2 - LEBAR) / 2, (PETAK_Y / 2 - TINGGI) / 2)}
            {logo(PETAK_X / 2 + (PETAK_X / 2 - LEBAR) / 2, PETAK_Y / 2 + (PETAK_Y / 2 - TINGGI) / 2)}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pola-logo-phm)" />
      </svg>
    </div>
  );
}
