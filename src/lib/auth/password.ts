import 'server-only';
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashSandi(sandi: string, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(sandi, salt, 32).toString('hex') };
}

export function cocokSandi(sandi: string, salt: string, hash: string): boolean {
  const a = scryptSync(sandi, salt, 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Kata sandi awal acak untuk pengguna baru (ADM-02). Tanpa huruf yang mirip. */
export function sandiAcak(panjang = 10): string {
  const huruf = 'abcdefghjkmnpqrstuvwxyz';
  const angka = '23456789';
  let s = '';
  for (let i = 0; i < panjang; i++) {
    const set = i % 3 === 2 ? angka : huruf;
    s += set[randomInt(set.length)];
  }
  return s;
}
