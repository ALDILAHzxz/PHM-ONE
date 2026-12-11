/**
 * Chip saran Bheesa sebagai data, bukan markup (revisi narasumber 2026-12).
 *
 * Setiap chip punya `id` (kunci React yang stabil), `label` (yang terlihat di
 * tombol DAN di gelembung pertanyaan pengguna), dan `prompt` (yang dikirim ke
 * server). Semua chip, baik di sambutan maupun di dalam jawaban, memanggil
 * fungsi kirim yang sama dengan kolom ketik: tidak ada jalur kedua.
 */
import { CONTOH_DOMAIN } from './niat/parse';
import type { Domain } from './kebijakan';

export interface ChipSaran {
  id: string;
  label: string;
  prompt: string;
}

/** Ditanggapi parser sebagai permintaan bantuan (`KATA_BANTUAN`: "apa saja yang bisa"). */
export const CHIP_BANTUAN: ChipSaran = {
  id: 'bantuan',
  label: 'Apa saja yang bisa ditanyakan?',
  prompt: 'Apa saja yang bisa ditanyakan?',
};

/** Chip sambutan: satu contoh per modul yang boleh dibaca pengguna, lalu bantuan. */
export function chipSambutan(tersedia: readonly Domain[]): ChipSaran[] {
  return [...tersedia.map((d) => ({ id: `contoh-${d}`, label: CONTOH_DOMAIN[d], prompt: CONTOH_DOMAIN[d] })), CHIP_BANTUAN];
}

/** Chip dari blok jawaban server (`{ label, kirim }`) ke bentuk yang sama. */
export const chipDariServer = (c: { label: string; kirim: string }, i: number): ChipSaran => ({
  id: `${i}-${c.kirim}`,
  label: c.label,
  prompt: c.kirim,
});
