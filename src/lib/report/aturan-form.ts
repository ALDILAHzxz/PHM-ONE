/**
 * Aturan form New Problem / Ubah Laporan yang dipakai bersama oleh tampilan
 * (ringkasan "Periksa & Simpan", peringatan di bawah kolom) DAN pemeriksaan
 * simpan (skema zod + layanan server). Revisi tahap 2, no. 8 dan 9.
 *
 * Satu sumber: bila ambang atau polanya berubah, ringkasan dan simpan ikut
 * berubah bersama, sehingga ringkasan tidak pernah bilang "lengkap" untuk
 * isian yang akan ditolak saat Simpan.
 */
import { tanggalWib } from '../date/days';
import { isoWib } from '../format';

/**
 * Kelonggaran jam kejadian di masa depan. Nilai ini sudah dipakai server sejak
 * sebelum revisi (selisih jam perangkat dan server); sekarang ringkasan ikut
 * memakainya supaya keduanya tidak berbeda pendapat.
 */
export const TOLERANSI_JAM_MS = 5 * 60_000;

export const PESAN_JAM_BELUM_LEWAT = 'Jam kejadian belum lewat';
export const PESAN_CRITICAL_TANPA_FOTO = 'CRITICAL wajib minimal 1 Foto Before';
export const PESAN_DESKRIPSI_KURANG_JELAS = 'Deskripsi kurang jelas. Contoh: Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00.';

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Waktu (ISO) melewati "sekarang" lebih dari kelonggaran. Dipakai server saat simpan. */
export function waktuDiMasaDepan(iso: string, sekarangMs: number): boolean {
  return Date.parse(iso) > sekarangMs + TOLERANSI_JAM_MS;
}

/**
 * Tanggal kejadian = hari ini (WIB) tetapi jamnya belum tiba. Tanggal yang
 * sudah di masa depan ditangani aturan tanggal tersendiri, jadi tidak dobel.
 */
export function jamBelumLewat(tanggal: string, jam: string, sekarangMs: number): boolean {
  if (!POLA_TANGGAL.test(tanggal) || !POLA_JAM.test(jam)) return false;
  return tanggal === tanggalWib(sekarangMs) && waktuDiMasaDepan(isoWib(tanggal, jam), sekarangMs);
}

export function criticalTanpaFoto(priority: string, jumlahFotoBefore: number): boolean {
  return priority === 'CRITICAL' && jumlahFotoBefore < 1;
}

export interface AturanGagal {
  kode: 'JAM_BELUM_LEWAT' | 'CRITICAL_TANPA_FOTO';
  /** Kolom yang ditandai / dituju saat pesan diklik. */
  field: 'jam' | 'media';
  pesan: string;
}

/** Aturan lintas kolom yang dulu baru ketahuan saat Simpan ditekan. */
export function aturanSimpan(
  v: { tanggal: string; jam: string; priority: string; jumlahFotoBefore: number },
  sekarangMs: number,
): AturanGagal[] {
  const gagal: AturanGagal[] = [];
  if (jamBelumLewat(v.tanggal, v.jam, sekarangMs)) gagal.push({ kode: 'JAM_BELUM_LEWAT', field: 'jam', pesan: PESAN_JAM_BELUM_LEWAT });
  if (criticalTanpaFoto(v.priority, v.jumlahFotoBefore)) gagal.push({ kode: 'CRITICAL_TANPA_FOTO', field: 'media', pesan: PESAN_CRITICAL_TANPA_FOTO });
  return gagal;
}

/**
 * Revisi 8: deskripsi asal-asalan. Hanya peringatan, tidak memblokir simpan.
 * (a) huruf sama berulang ≥ 5 kali berturut-turut, atau
 * (b) satu "kata" huruf saja tanpa spasi, panjang ≥ 10.
 * Kode part/mesin mengandung angka, tanda hubung, atau garis miring, jadi
 * tidak cocok dengan (b); angka tidak cocok dengan (a) karena `\p{L}`.
 */
export function deskripsiKurangJelas(teks: string): boolean {
  const t = teks.trim();
  if (!t) return false;
  return /(\p{L})\1{4,}/iu.test(t) || /^\p{L}{10,}$/u.test(t);
}
