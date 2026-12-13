/**
 * Aturan form New Problem / Ubah Laporan yang dipakai bersama oleh tampilan
 * (ringkasan "Periksa & Simpan", peringatan di bawah kolom) DAN pemeriksaan
 * simpan (skema zod + layanan server). Revisi tahap 2, no. 8 dan 9.
 *
 * Satu sumber: bila ambang atau polanya berubah, ringkasan dan simpan ikut
 * berubah bersama, sehingga ringkasan tidak pernah bilang "lengkap" untuk
 * isian yang akan ditolak saat Simpan.
 */

export const PESAN_DESKRIPSI_KURANG_JELAS = 'Deskripsi kurang jelas. Contoh: Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00.';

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
