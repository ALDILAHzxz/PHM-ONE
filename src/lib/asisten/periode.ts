/**
 * Periode untuk Asisten Analitik. **Pembungkus tipis** atas `PRESET_PERIODE`
 * yang sudah dipakai seluruh aplikasi — sengaja tidak membuat sistem periode
 * kedua, supaya chip asisten dan filter halaman tidak pernah berbeda arti.
 *
 * Yang ditambahkan di sini hanya dua hal yang memang khas asisten:
 *   1. batas 12 bulan (SPEC §A6), karena model bisa meminta rentang apa pun;
 *   2. keluaran `{from, to, label}` yang selalu terisi, karena amplop §A6
 *      mewajibkan periode tercantum di setiap jawaban.
 */
import { BATAS } from './config';
import { fmtBulan, fmtTanggal, tambahBulan, tambahHari, ym, ymd } from '../format';
import { akhirBulan, awalBulan, PRESET_PERIODE } from '../report/query';
import type { Periode } from './amplop';

export type NamaPreset = (typeof PRESET_PERIODE)[number]['value'];

export const PRESET: readonly NamaPreset[] = PRESET_PERIODE.map((p) => p.value);

const RE_TGL = /^\d{4}-\d{2}-\d{2}$/;
const RE_BLN = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isPreset = (v: string): v is NamaPreset => (PRESET as readonly string[]).includes(v);

/** Preset bawaan menurut jenis pertanyaan (§A7.3). */
export const PRESET_BAWAAN = { operasional: 'hari-ini', tren: 'bulan-ini' } as const satisfies Record<string, NamaPreset>;

export interface HasilPeriode {
  periode: Periode;
  /** Terisi bila rentang diminta lebih panjang dari batas lalu dipangkas. */
  dipangkas?: string;
}

/** Nilai preset → rentang, memakai label yang sama dengan `PRESET_PERIODE`. */
function dariPreset(p: NamaPreset, hariIni: string): Periode {
  const bulan = ym(hariIni);
  switch (p) {
    case 'hari-ini':
      return { from: hariIni, to: hariIni, label: 'Hari ini' };
    case '7-hari':
      return { from: tambahHari(hariIni, -6), to: hariIni, label: '7 hari' };
    case 'bulan-ini':
      return { from: awalBulan(bulan), to: akhirBulan(bulan), label: 'Bulan ini' };
    case 'bulan-lalu': {
      const l = tambahBulan(bulan, -1);
      return { from: awalBulan(l), to: akhirBulan(l), label: 'Bulan lalu' };
    }
  }
}

/**
 * Rentang eksplisit, dipangkas ke `BATAS.bulanMaks` bila terlalu panjang.
 * Pemangkasan menggeser `from` maju, bukan `to` mundur: pengguna hampir selalu
 * memaksudkan "sampai sekarang", jadi data terbarunya yang harus dipertahankan.
 */
function dariRentang(dari: string, sampai: string): HasilPeriode {
  const [a, b] = dari <= sampai ? [dari, sampai] : [sampai, dari];
  const batasAwal = tambahHari(awalBulan(tambahBulan(ym(b), -(BATAS.bulanMaks - 1))), 0);
  if (a >= batasAwal) return { periode: { from: a, to: b, label: `${fmtTanggal(a)} – ${fmtTanggal(b)}` } };
  return {
    periode: { from: batasAwal, to: b, label: `${fmtTanggal(batasAwal)} – ${fmtTanggal(b)}` },
    dipangkas: `Rentang dipangkas ke ${BATAS.bulanMaks} bulan terakhir; permintaan dimulai ${fmtTanggal(a)}.`,
  };
}

export interface MasukanPeriode {
  /** Salah satu `PRESET_PERIODE`, satu bulan `YYYY-MM`, atau kosong. */
  preset?: string;
  from?: string;
  to?: string;
}

/**
 * Satu pintu untuk semua penentuan periode. Selalu mengembalikan periode yang
 * terisi — tidak ada "tanpa periode", karena §A8 mewajibkan periode tampil di
 * setiap jawaban.
 */
export function tentukanPeriode(m: MasukanPeriode, bawaan: NamaPreset = 'bulan-ini', hariIni = ymd(new Date())): HasilPeriode {
  const p = (m.preset ?? '').trim();

  if (p && isPreset(p)) return { periode: dariPreset(p, hariIni) };
  if (p && RE_BLN.test(p)) return { periode: { from: awalBulan(p), to: akhirBulan(p), label: fmtBulan(p) } };

  const dari = m.from && RE_TGL.test(m.from) ? m.from : null;
  const sampai = m.to && RE_TGL.test(m.to) ? m.to : null;
  if (dari && sampai) return dariRentang(dari, sampai);
  if (dari) return dariRentang(dari, hariIni);
  if (sampai) return dariRentang(sampai, sampai);

  return { periode: dariPreset(bawaan, hariIni) };
}

/** Bentuk yang diterima `saring()` dan kawan-kawannya. */
export const keFilter = (p: Periode): { dari: string; sampai: string } => ({ dari: p.from, sampai: p.to });

/** Bulan `YYYY-MM` dari sebuah periode; dipakai tool MPR yang bekerja per bulan. */
export const bulanDari = (p: Periode): string => ym(p.to);
