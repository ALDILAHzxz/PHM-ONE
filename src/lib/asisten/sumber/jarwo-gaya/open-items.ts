/**
 * Fixture item terbuka (SPEC §A3, §A4). Bagian B §3.4 mencatat sekitar 320 item
 * dengan sebaran PPIC 141, Produksi 57, QC 110, Purchasing 12, serta delapan
 * saringan: Open, Critical, Warning, Overdue, Escalated, Due today, Past due,
 * Abnormality 4M.
 *
 * Yang **tercatat** hanyalah total per departemen. Pembagian ke tiap saringan
 * tidak tercatat, jadi angka per saringan diturunkan secara deterministik dan
 * ditandai `synthetic`.
 */
import { bagi, BIBIT, persen } from './dasar';

export const SARINGAN = [
  'open',
  'critical',
  'warning',
  'overdue',
  'escalated',
  'due_today',
  'past_due',
  'abnormality_4m',
] as const;
export type Saringan = (typeof SARINGAN)[number];

export const LABEL_SARINGAN: Record<Saringan, string> = {
  open: 'Open',
  critical: 'Critical',
  warning: 'Warning',
  overdue: 'Overdue',
  escalated: 'Escalated',
  due_today: 'Due today',
  past_due: 'Past due',
  abnormality_4m: 'Abnormality 4M',
};

/** Tercatat di Bagian B §3.4. Jumlahnya 320, dijaga tes. */
const PER_DEPT: readonly (readonly [string, string, number])[] = [
  ['ppic', 'PPIC', 141],
  ['qc-proses', 'QC Proses', 110],
  ['produksi', 'Produksi', 57],
  ['purchasing', 'Purchasing', 12],
];

export const TOTAL_ITEM = 320;

/**
 * Porsi tiap saringan dari total. `open` adalah keseluruhan yang masih terbuka,
 * jadi bukan irisan yang saling lepas — saringan di sumber aslinya memang bisa
 * bertumpang (satu item bisa Critical **dan** Overdue sekaligus).
 */
const PORSI: Record<Saringan, number> = {
  open: 1,
  critical: 0.14,
  warning: 0.27,
  overdue: 0.19,
  escalated: 0.06,
  due_today: 0.08,
  past_due: 0.19,
  abnormality_4m: 0.31,
};

export const PERINGATAN_TUMPANG =
  'Saringan di bawah dapat bertumpang: satu item bisa masuk Critical dan Overdue sekaligus, jadi angkanya tidak boleh dijumlahkan.';

export interface BarisDeptItem {
  departmentId: string;
  departmentName: string;
  n: number;
  porsi: number;
  synthetic: boolean;
}

export interface RingkasanOpenItems {
  saringan: Saringan;
  label: string;
  total: number;
  /** `true` bila angka ini diturunkan, bukan tercatat di observasi sumber. */
  synthetic: boolean;
  perDept: BarisDeptItem[];
}

function totalSaringan(s: Saringan): number {
  return s === 'open' ? TOTAL_ITEM : Math.round(TOTAL_ITEM * PORSI[s]);
}

export function ringkasanOpenItems(saringan: Saringan = 'open', departmentId?: string): RingkasanOpenItems {
  const total = totalSaringan(saringan);
  const tercatat = saringan === 'open';

  // Untuk `open` angkanya tercatat; untuk saringan lain dibagi proporsional.
  const nilai = tercatat
    ? PER_DEPT.map(([, , n]) => n)
    : bagi(total, PER_DEPT.length, BIBIT.openItems + SARINGAN.indexOf(saringan), 1);

  let perDept: BarisDeptItem[] = PER_DEPT.map(([id, name], i) => ({
    departmentId: id,
    departmentName: name,
    n: nilai[i],
    porsi: persen(nilai[i], total),
    synthetic: !tercatat,
  })).sort((a, b) => b.n - a.n);

  if (departmentId) perDept = perDept.filter((x) => x.departmentId === departmentId);

  return {
    saringan,
    label: LABEL_SARINGAN[saringan],
    total: departmentId ? perDept.reduce((a, b) => a + b.n, 0) : total,
    synthetic: !tercatat,
    perDept,
  };
}

export const departemenOpenItems = (): string[] => PER_DEPT.map(([id]) => id);
