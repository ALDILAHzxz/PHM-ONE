import 'server-only';
import { cocokSandi, hashSandi } from '../auth/password';
import { catatAudit } from '../data/repositories/audit';
import { db } from '../data/store';
import type { User } from '../types';

export const MAKS_GAGAL = 5;
export const KUNCI_MENIT = 15;
export const PESAN_SALAH = 'NIK atau kata sandi salah.';

export type HasilMasuk = { ok: true; user: User } | { ok: false; error: string };

function pesanKunci(sampai: string): string {
  const menit = Math.max(1, Math.ceil((Date.parse(sampai) - Date.now()) / 60_000));
  return `Terlalu banyak percobaan. Akun dikunci sementara, coba lagi dalam ${menit} menit.`;
}

/** AUTH-01: pesan umum, kunci 15 menit setelah 5 kali gagal berturut. */
export function masuk(nikMasukan: string, sandi: string): HasilMasuk {
  const d = db();
  const nik = nikMasukan.trim().toUpperCase();
  const u = d.users.find((x) => x.nik === nik);
  const kred = u && d.credentials.get(u.id);
  // NIK tak dikenal diperlakukan sama agar keberadaannya tidak bocor.
  const catat = kred ?? d.attempts.get(nik) ?? { failedCount: 0, count: 0, lockedUntil: null };
  const now = Date.now();

  if (catat.lockedUntil && Date.parse(catat.lockedUntil) > now) return { ok: false, error: pesanKunci(catat.lockedUntil) };
  if (catat.lockedUntil) {
    catat.lockedUntil = null;
    if (kred) kred.failedCount = 0;
    else if ('count' in catat) catat.count = 0;
    if (u?.status === 'LOCKED') u.status = 'ACTIVE';
  }

  const pelaku = u ?? { id: '-', name: `NIK ${nik.slice(0, 20)}` };
  const sah = kred ? cocokSandi(sandi, kred.salt, kred.hash) : (hashSandi(sandi), false);
  if (u && kred && sah && u.status === 'ACTIVE') {
    kred.failedCount = 0;
    catatAudit(u, 'LOGIN_BERHASIL', 'User', u.id, { entityName: u.nik });
    return { ok: true, user: u };
  }

  let gagal: number;
  if (kred) gagal = ++kred.failedCount;
  else {
    const a = d.attempts.get(nik) ?? { count: 0, lockedUntil: null };
    gagal = ++a.count;
    if (d.attempts.size < 500) d.attempts.set(nik, a);
  }
  catatAudit(pelaku, 'LOGIN_GAGAL', 'User', u?.id ?? '-', { entityName: nik.slice(0, 20) });

  if (gagal >= MAKS_GAGAL) {
    const sampai = new Date(now + KUNCI_MENIT * 60_000).toISOString();
    if (kred && u) {
      kred.lockedUntil = sampai;
      if (u.status === 'ACTIVE') u.status = 'LOCKED';
      catatAudit(u, 'AKUN_TERKUNCI', 'User', u.id, { entityName: u.nik });
    } else d.attempts.get(nik)!.lockedUntil = sampai;
    return { ok: false, error: pesanKunci(sampai) };
  }
  return { ok: false, error: PESAN_SALAH };
}

/** ALR-07: keluar ikut tercatat, supaya rentang sesi bisa ditelusuri utuh. */
export function catatKeluar(u: { id: string; name: string; nik: string }): void {
  catatAudit(u, 'LOGOUT', 'User', u.id, { entityName: u.nik });
}

/** AUTH-02. Mengembalikan pesan galat atau null. */
export function gantiSandi(userId: string, lama: string, baru: string): string | null {
  const d = db();
  const u = d.users.find((x) => x.id === userId);
  const kred = d.credentials.get(userId);
  if (!u || !kred) return 'Pengguna tidak ditemukan.';
  if (!cocokSandi(lama, kred.salt, kred.hash)) return 'Kata sandi lama salah.';
  if (cocokSandi(baru, kred.salt, kred.hash)) return 'Kata sandi baru harus berbeda dari yang lama.';
  Object.assign(kred, hashSandi(baru));
  kred.sessionVersion++;
  u.mustChangePassword = false;
  catatAudit(u, 'GANTI_SANDI', 'User', u.id, { entityName: u.nik });
  return null;
}
