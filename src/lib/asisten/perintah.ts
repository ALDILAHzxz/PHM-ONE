/**
 * Daftar perintah garis miring untuk menu composer. Dipakai klien, jadi murni.
 *
 * `domain` dipakai untuk menyembunyikan perintah yang memang tidak boleh
 * dijalankan pengguna ini — chip dan menu mengikuti kapabilitas server, bukan
 * sebaliknya. Uji `bheesa-niat.test.ts` memastikan setiap perintah di sini
 * benar-benar dikenali `parse()`.
 */
import type { Domain } from './kebijakan';

export interface Perintah {
  cmd: string;
  label: string;
  ket: string;
  /** `null` berarti selalu tampil (bantuan, definisi). */
  domain: Domain | null;
}

export const PERINTAH: readonly Perintah[] = [
  { cmd: '/bantuan', label: 'Bantuan', ket: 'Apa saja yang bisa ditanyakan', domain: null },
  { cmd: '/definisi', label: 'Definisi metrik', ket: 'Rumus dan sumber setiap angka', domain: null },
  { cmd: '/hariini', label: 'Hari ini', ket: 'Ringkasan DPR hari ini', domain: 'dpr' },
  { cmd: '/dpr', label: 'Problem Report', ket: 'Ringkasan DPR pada periode aktif', domain: 'dpr' },
  { cmd: '/terlambat', label: 'Lewat target', ket: 'DPR yang sudah overdue', domain: 'dpr' },
  { cmd: '/validasi', label: 'Menunggu validasi', ket: 'DPR yang menunggu keputusan Kadept', domain: 'dpr' },
  { cmd: '/analysis', label: 'Analysis', ket: 'Masalah berulang per equipment', domain: 'analysis' },
  { cmd: '/mpr', label: 'MPR', ket: 'Rekap bulanan dan median', domain: 'mpr' },
  { cmd: '/jarwo', label: 'Laporan Jarwo', ket: 'Inbox Jarwo di Proto', domain: 'jarwo' },
  { cmd: '/po', label: 'Purchase Order', ket: 'PO per status dan vendor', domain: 'po' },
];

export const perintahUntuk = (tersedia: readonly Domain[]): Perintah[] =>
  PERINTAH.filter((p) => p.domain === null || tersedia.includes(p.domain));
