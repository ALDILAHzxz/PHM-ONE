/**
 * Token sesi bertanda tangan HMAC-SHA256 (Web Crypto, aman untuk edge).
 * Hanya diimpor oleh middleware dan kode server.
 */
import type { Role } from '../types';

export const COOKIE_SESI = 'phm_sesi';
export const UMUR_SESI_SEC = 8 * 3600;
export const UMUR_INGAT_SEC = 7 * 24 * 3600;
export const BATAS_DIAM_SEC = 30 * 60;

export interface Klaim {
  uid: string;
  role: Role;
  canManagePo: boolean;
  /** Wajib ganti kata sandi; middleware menahan pengguna di /ganti-sandi. */
  mcp: boolean;
  /** Versi sesi; dinaikkan saat role/sandi berubah sehingga token lama gugur. */
  ver: number;
  ingat: boolean;
  /** Kedaluwarsa mutlak (detik). */
  exp: number;
  /** Aktivitas terakhir (detik). */
  seen: number;
}

const enc = new TextEncoder();

function kunci(): Promise<CryptoKey> {
  const rahasia = process.env.SESSION_SECRET;
  if (!rahasia || rahasia.length < 32)
    throw new Error('SESSION_SECRET belum diatur (min. 32 karakter). Jalankan `npm run dev` atau isi .env.local.');
  return crypto.subtle.importKey('raw', enc.encode(rahasia), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function b64(buf: Uint8Array): string {
  let s = '';
  for (const b of buf) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function tandaTangani(k: Klaim): Promise<string> {
  const isi = b64(enc.encode(JSON.stringify(k)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await kunci(), enc.encode(isi)));
  return `${isi}.${b64(sig)}`;
}

export async function verifikasi(token: string | undefined, nowSec = Math.floor(Date.now() / 1000)): Promise<Klaim | null> {
  if (!token) return null;
  const [isi, sig] = token.split('.');
  if (!isi || !sig) return null;
  try {
    const sah = await crypto.subtle.verify('HMAC', await kunci(), unb64(sig), enc.encode(isi));
    if (!sah) return null;
    const k = JSON.parse(new TextDecoder().decode(unb64(isi))) as Klaim;
    if (k.exp <= nowSec) return null;
    if (!k.ingat && nowSec - k.seen > BATAS_DIAM_SEC) return null;
    return k;
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('SESSION_SECRET')) throw e;
    return null;
  }
}

export function opsiCookie(k: Pick<Klaim, 'ingat' | 'exp'>) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: Math.max(0, k.exp - Math.floor(Date.now() / 1000)),
  };
}
