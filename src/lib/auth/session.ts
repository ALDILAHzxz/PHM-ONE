import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cekOverdueHarian } from '../data/repositories/notifications';
import { db, pastikanDb } from '../data/store';
import { isDemoMode } from '../env';
import type { SessionUser, User } from '../types';
import { check, type Aksi, type Sumber } from './permissions';
import { bolehRute, aturanUntuk } from './routes';
import { COOKIE_SESI, opsiCookie, tandaTangani, UMUR_INGAT_SEC, UMUR_SESI_SEC, verifikasi, type Klaim } from './token';

/**
 * Verifikasi sesi terhadap data terbaru.
 *
 * `harian` memisahkan dua hal yang dulu menyatu: memeriksa identitas (baca)
 * dan menjalankan pemeriksaan overdue harian (TULIS — ia membuat notifikasi).
 * Jalur baca-saja diperlukan supaya membuka panel Bheesa atau mengirim
 * pertanyaan tidak pernah menulis apa pun; lihat `docs/discovery/AUDIT.md`
 * tentang efek tulis saat memeriksa sesi. Perilaku rute lama tidak berubah:
 * halaman dan aksi tetap memakai `getUser()`, yang tetap menjalankannya.
 */
async function bacaSesi(harian: boolean): Promise<SessionUser | null> {
  const klaim = await verifikasi((await cookies()).get(COOKIE_SESI)?.value);
  if (!klaim) return null;
  await pastikanDb();
  if (harian) await cekOverdueHarian();
  const u = db().users.find((x) => x.id === klaim.uid);
  const kred = db().credentials.get(klaim.uid);
  if (!u || !kred || u.status === 'INACTIVE' || kred.sessionVersion !== klaim.ver) return null;
  return {
    id: u.id, nik: u.nik, name: u.name, role: u.role, departmentId: u.departmentId, section: u.section,
    canManagePo: u.canManagePo, mustChangePassword: u.mustChangePassword,
    // `?? null`: pengguna yang tersimpan sebelum field ini ada tidak punya nilainya.
    onboardingShownAt: u.onboardingShownAt ?? null, onboardingCompletedAt: u.onboardingCompletedAt ?? null,
  };
}

/** Pengguna dari sesi, diverifikasi ulang terhadap data terbaru. */
export const getUser = cache(async (): Promise<SessionUser | null> => bacaSesi(true));

/** Sama, tetapi tanpa satu pun efek tulis. Dipakai jalur baca-saja Bheesa. */
export const getUserBaca = cache(async (): Promise<SessionUser | null> => bacaSesi(false));

export function wajibGantiSandi(u: Pick<User, 'mustChangePassword'>): boolean {
  return u.mustChangePassword && !isDemoMode();
}

/**
 * Dipakai setiap halaman. Memeriksa sesi + penjaga rute dengan role terbaru
 * (middleware memakai role di token), lalu izin tambahan bila diberikan.
 */
export async function requireUser(aksi?: Aksi, sumber?: Sumber): Promise<SessionUser> {
  const u = await getUser();
  const path = (await headers()).get('x-path') ?? '/dashboard';
  if (!u) redirect((await klaimSesi()) ? '/masuk?alasan=sesi' : `/masuk?next=${encodeURIComponent(path)}`);
  if (!bolehRute(path, u)) tolak(aturanUntuk(path)?.khusus);
  if (aksi) {
    const h = check(u, aksi, sumber);
    if (!h.ok) tolak(undefined, h.reason);
  }
  return u;
}

export function tolak(khusus?: string, alasan?: string): never {
  const p = new URLSearchParams();
  if (khusus) p.set('khusus', khusus);
  if (alasan) p.set('alasan', alasan);
  redirect(`/tidak-berwenang?${p}`);
}

export async function mulaiSesi(u: User, ingat: boolean): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const klaim: Klaim = {
    uid: u.id,
    role: u.role,
    canManagePo: u.canManagePo,
    mcp: wajibGantiSandi(u),
    ver: db().credentials.get(u.id)!.sessionVersion,
    ingat,
    exp: now + (ingat ? UMUR_INGAT_SEC : UMUR_SESI_SEC),
    seen: now,
  };
  (await cookies()).set(COOKIE_SESI, await tandaTangani(klaim), opsiCookie(klaim));
}

export async function klaimSesi(): Promise<Klaim | null> {
  return verifikasi((await cookies()).get(COOKIE_SESI)?.value);
}

export async function akhiriSesi(): Promise<void> {
  (await cookies()).delete(COOKIE_SESI);
}
