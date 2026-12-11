/**
 * Pola logo PHM di latar halaman masuk.
 *
 * Aturannya (revisi narasumber Des 2026):
 * - Bentuknya logo asli (`logo-phm-white.svg`), bukan gambar ulang. Versi
 *   putih dipakai karena biru aslinya hampir hilang di atas gradasi navy.
 * - Opasitas 0,05–0,08: cukup untuk terasa, tidak cukup untuk mengganggu
 *   keterbacaan formulir. Tanpa animasi.
 * - Posisi adalah DATA TETAP, bukan `Math.random()`: angka acak berbeda antara
 *   render server dan klien, dan itu galat hidrasi.
 * - Rotasi −14° s.d. +10°, skala selalu proporsional (hanya `width`).
 * - Dekoratif murni: `aria-hidden`, tidak bisa diklik, di belakang kartu.
 */
const MARKS = [
  { top: '-8%', left: '-10%', size: 560, rot: -14, o: 0.07 },
  { top: '18%', left: '26%', size: 340, rot: 8, o: 0.05 },
  { top: '52%', left: '-6%', size: 460, rot: -10, o: 0.06 },
  { top: '74%', left: '30%', size: 380, rot: 6, o: 0.05 },
  { top: '-4%', left: '68%', size: 480, rot: -8, o: 0.07 },
  { top: '40%', left: '74%', size: 560, rot: 10, o: 0.06 },
  { top: '82%', left: '80%', size: 400, rot: -12, o: 0.05 },
] as const;

export function LoginWatermark() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none overflow-hidden">
      {MARKS.map((m, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src="/brand/logo-phm-white.svg"
          alt=""
          draggable={false}
          decoding="async"
          className="absolute h-auto max-w-none"
          style={{
            top: m.top,
            left: m.left,
            // Ukuran penuh di layar 1920 px, menyusut proporsional di layar
            // sempit (tidak pernah di bawah 45%), supaya komposisinya sama di HP.
            width: `clamp(${Math.round(m.size * 0.45)}px, ${(m.size / 19.2).toFixed(2)}vw, ${m.size}px)`,
            opacity: m.o,
            transform: `rotate(${m.rot}deg)`,
          }}
        />
      ))}
    </div>
  );
}
