/**
 * Menarik periode dari kalimat Bahasa Indonesia. Keluarannya adalah
 * `MasukanPeriode` yang sama dengan yang dipakai filter halaman, lalu
 * `tentukanPeriode()` yang mengubahnya menjadi rentang — jadi tidak ada
 * perhitungan tanggal kedua di berkas ini.
 *
 * `disebut: false` penting: bila pengguna tidak menyebut periode, pemanggil
 * memakai periode yang aktif di halaman, lalu menampilkan chip "Ganti periode"
 * (SPEC §7: "Untuk 'bulan ini', tampilkan rentang tanggal yang dipakai").
 */
import { tambahHari } from '../../format';
import type { MasukanPeriode } from '../periode';

export interface PeriodeTeks {
  masukan: MasukanPeriode;
  disebut: boolean;
}

const BULAN: readonly { nama: readonly string[]; n: number }[] = [
  { nama: ['januari', 'jan'], n: 1 },
  { nama: ['februari', 'feb', 'pebruari'], n: 2 },
  { nama: ['maret', 'mar'], n: 3 },
  { nama: ['april', 'apr'], n: 4 },
  { nama: ['mei'], n: 5 },
  { nama: ['juni', 'jun'], n: 6 },
  { nama: ['juli', 'jul'], n: 7 },
  { nama: ['agustus', 'agu', 'ags', 'aug'], n: 8 },
  { nama: ['september', 'sep', 'sept'], n: 9 },
  { nama: ['oktober', 'okt', 'oct'], n: 10 },
  { nama: ['november', 'nov'], n: 11 },
  { nama: ['desember', 'des', 'dec'], n: 12 },
];

const dua = (n: number) => String(n).padStart(2, '0');
const RE_ISO = /(\d{4}-\d{2}-\d{2})/g;

/** Nomor bulan dari sepotong teks, atau `null`. */
function nomorBulan(teks: string): number | null {
  // Teks sudah berspasi penjaga, jadi pencocokan kata utuh cukup dengan includes.
  for (const b of BULAN) for (const nama of b.nama) if (teks.includes(` ${nama} `)) return b.n;
  return null;
}

const ada = (t: string, ...kata: string[]) => kata.some((k) => t.includes(` ${k} `));

export function periodeDariTeks(teksNormal: string, hariIni: string): PeriodeTeks {
  const t = teksNormal;
  const tahunIni = hariIni.slice(0, 4);

  // 1. Tanggal eksplisit ISO: satu atau dua.
  const iso = [...t.matchAll(RE_ISO)].map((m) => m[1]);
  if (iso.length >= 2) return { masukan: { from: iso[0], to: iso[1] }, disebut: true };
  if (iso.length === 1) return { masukan: { from: iso[0], to: iso[0] }, disebut: true };

  // 2. Bulan ISO `YYYY-MM`.
  const ym = t.match(/\b(\d{4}-(?:0[1-9]|1[0-2]))\b/);
  if (ym) return { masukan: { preset: ym[1] }, disebut: true };

  // 3. Rentang tanggal dalam satu bulan: "1-5 des", "1 sampai 5 desember".
  const rentang = t.match(/\b(\d{1,2})\s*(?:-|sampai|hingga|s\/d|sd)\s*(\d{1,2})\s+([a-z]+)/);
  if (rentang) {
    const bln = nomorBulan(` ${rentang[3]} `);
    if (bln) {
      const thn = t.match(/\b(20\d{2})\b/)?.[1] ?? tahunIni;
      return {
        masukan: { from: `${thn}-${dua(bln)}-${dua(Number(rentang[1]))}`, to: `${thn}-${dua(bln)}-${dua(Number(rentang[2]))}` },
        disebut: true,
      };
    }
  }

  // 4. Satu tanggal bernama bulan: "3 desember", "3 des 2026".
  const satu = t.match(/\b(\d{1,2})\s+([a-z]+)\b/);
  if (satu) {
    const bln = nomorBulan(` ${satu[2]} `);
    // "7 hari" juga cocok pola ini, jadi nama bulannya harus benar-benar bulan.
    if (bln) {
      const thn = t.match(/\b(20\d{2})\b/)?.[1] ?? tahunIni;
      const tgl = `${thn}-${dua(bln)}-${dua(Number(satu[1]))}`;
      return { masukan: { from: tgl, to: tgl }, disebut: true };
    }
  }

  // 5. Nama bulan saja: "desember", "november 2026".
  const bln = nomorBulan(t);
  if (bln) {
    const thn = t.match(/\b(20\d{2})\b/)?.[1] ?? tahunIni;
    return { masukan: { preset: `${thn}-${dua(bln)}` }, disebut: true };
  }

  // 6. Ungkapan relatif. Preset dipakai agar labelnya sama dengan chip halaman.
  if (ada(t, 'hari ini', 'today', 'saat ini', 'sekarang')) return { masukan: { preset: 'hari-ini' }, disebut: true };
  if (ada(t, 'kemarin', 'tadi malam')) {
    const y = tambahHari(hariIni, -1);
    return { masukan: { from: y, to: y }, disebut: true };
  }
  if (ada(t, 'bulan lalu', 'bulan kemarin', 'bulan sebelumnya')) return { masukan: { preset: 'bulan-lalu' }, disebut: true };
  if (ada(t, 'bulan ini', 'bulan berjalan')) return { masukan: { preset: 'bulan-ini' }, disebut: true };
  if (ada(t, '7 hari', 'tujuh hari', 'minggu ini', 'seminggu', 'sepekan', 'pekan ini', 'minggu lalu', 'minggu terakhir'))
    return { masukan: { preset: '7-hari' }, disebut: true };
  if (ada(t, '30 hari', 'sebulan terakhir', '30 hari terakhir')) return { masukan: { from: tambahHari(hariIni, -29), to: hariIni }, disebut: true };
  if (ada(t, 'tahun ini')) return { masukan: { from: `${tahunIni}-01-01`, to: hariIni }, disebut: true };

  return { masukan: {}, disebut: false };
}
