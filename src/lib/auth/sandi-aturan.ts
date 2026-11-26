import { z } from 'zod';

/** Aturan kata sandi AUTH-02, dipakai klien dan server. */
export const skemaSandiBaru = z
  .string()
  .min(8, 'Minimal 8 karakter.')
  .max(100, 'Maksimal 100 karakter.')
  .regex(/[A-Za-z]/, 'Harus memuat huruf.')
  .regex(/\d/, 'Harus memuat angka.');

export const skemaGantiSandi = z
  .object({ lama: z.string().min(1, 'Isi kata sandi lama.').max(200), baru: skemaSandiBaru, konfirmasi: z.string() })
  .refine((v) => v.baru === v.konfirmasi, { path: ['konfirmasi'], message: 'Konfirmasi tidak sama dengan kata sandi baru.' });

export function kekuatanSandi(s: string): { skor: 0 | 1 | 2 | 3; label: string } {
  if (!skemaSandiBaru.safeParse(s).success) return { skor: s ? 1 : 0, label: s ? 'Lemah' : '' };
  const ragam = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(s)).length;
  return s.length >= 12 && ragam >= 3 ? { skor: 3, label: 'Kuat' } : { skor: 2, label: 'Cukup' };
}
