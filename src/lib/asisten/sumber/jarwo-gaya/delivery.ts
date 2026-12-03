/**
 * Fixture pengiriman (SPEC §A3, §A4). Angka tercatat di Bagian B §3.3:
 * plan 74.656, terkirim 7.536, dengan lima pelanggan yang totalnya pas.
 *
 * Catatan yang wajib ikut ke jawaban: di sumber aslinya, kiriman lampau bisa
 * memenuhi kewajiban hari ini, sehingga persen pencapaian bukan sekadar
 * terkirim/plan. Aturan itu **belum dikonfirmasi**, jadi di sini persennya
 * dihitung lurus dan perbedaan itu disebut sebagai peringatan.
 */
import { persen, RENTANG_ACUAN, TANGGAL_ACUAN } from './dasar';

export interface BarisDelivery {
  customer: string;
  plan: number;
  terkirim: number;
  sisa: number;
  pencapaian: number;
}

export interface RingkasanDelivery {
  tanggal: string;
  plan: number;
  terkirim: number;
  sisa: number;
  pencapaian: number;
  /** Jumlah part yang dipantau dan yang sudah ditandai close/kritis. */
  part: { total: number; ditandai: number };
  perCustomer: BarisDelivery[];
}

/** Tercatat di Bagian B §3.3. Jumlahnya dijaga tes. */
const CUSTOMER: readonly (readonly [string, number, number])[] = [
  ['Trimitra', 30_575, 0],
  ['Sakura Java', 22_407, 4_794],
  ['Setia Guna Sejati', 8_000, 0],
  ['Chandra', 7_200, 1_900],
  ['Smap', 6_474, 842],
];

export const TOTAL_PLAN = 74_656;
export const TOTAL_TERKIRIM = 7_536;

/** Tercatat di Bagian B panel 3: 21 dari 102 part ditandai. */
const PART = { total: 102, ditandai: 21 } as const;

const baris = ([customer, plan, terkirim]: readonly [string, number, number]): BarisDelivery => ({
  customer,
  plan,
  terkirim,
  sisa: plan - terkirim,
  pencapaian: persen(terkirim, plan),
});

export const PERINGATAN_DELIVERY =
  'Pencapaian dihitung lurus dari terkirim dibagi plan. Di sumber aslinya kiriman lampau dapat memenuhi kewajiban hari ini, dan aturan itu belum dikonfirmasi PHM.';

export function ringkasanDelivery(customer?: string): RingkasanDelivery {
  const dipilih = customer
    ? CUSTOMER.filter(([nama]) => nama.toLowerCase().includes(customer.toLowerCase()))
    : CUSTOMER;
  const perCustomer = dipilih.map(baris).sort((a, b) => b.plan - a.plan);
  const plan = perCustomer.reduce((a, b) => a + b.plan, 0);
  const terkirim = perCustomer.reduce((a, b) => a + b.terkirim, 0);
  return {
    tanggal: TANGGAL_ACUAN,
    plan,
    terkirim,
    sisa: plan - terkirim,
    pencapaian: persen(terkirim, plan),
    // Hitungan part hanya berlaku untuk keseluruhan, bukan per pelanggan.
    part: customer ? { total: 0, ditandai: 0 } : PART,
    perCustomer,
  };
}

export const PERIODE_DELIVERY = { ...RENTANG_ACUAN, label: '3 Desember 2026' } as const;

export const daftarCustomer = (): string[] => CUSTOMER.map(([nama]) => nama);
