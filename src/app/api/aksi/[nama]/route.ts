import { NextResponse } from 'next/server';
import { ForbiddenError } from '@/lib/auth/permissions';
import { getUser, wajibGantiSandi } from '@/lib/auth/session';
import { tulisDb } from '@/lib/data/store';
import { GalatLayanan } from '@/lib/server/galat';
import type { NamaAksi } from '@/lib/server/nama-aksi';
import { REGISTRI } from '@/lib/server/registri';

const gagal = (status: number, error: string, fields?: Record<string, string>) =>
  NextResponse.json({ ok: false, error, fields }, { status });

/** Pintu tunggal semua aksi tulis: sesi → asal → skema zod → layanan (assertCan). */
export async function POST(req: Request, ctx: { params: Promise<{ nama: string }> }) {
  const { nama } = await ctx.params;
  const user = await getUser();
  if (!user) return gagal(401, 'Sesi tidak valid, silakan masuk lagi.');

  const asal = req.headers.get('origin');
  if (asal && new URL(asal).host !== req.headers.get('host')) return gagal(403, 'Asal permintaan tidak dikenal.');
  if (!req.headers.get('content-type')?.startsWith('application/json')) return gagal(415, 'Format permintaan tidak didukung.');
  if (wajibGantiSandi(user) && nama !== 'sandi.ganti') return gagal(403, 'Ganti kata sandi Anda terlebih dahulu.');

  const def = Object.hasOwn(REGISTRI, nama) ? REGISTRI[nama as NamaAksi] : undefined;
  if (!def) return gagal(404, 'Aksi tidak dikenal.');

  const isi: unknown = await req.json().catch(() => null);
  const hasil = def.skema.safeParse(isi);

  try {
    if (!hasil.success) {
      const fields: Record<string, string> = {};
      for (const i of hasil.error.issues) fields[i.path.join('.')] ??= i.message;
      return gagal(422, hasil.error.issues[0]?.message ?? 'Isian belum benar.', fields);
    }
    // Sinkron → jalankan → simpan ke DataStore sebelum menjawab (FIX-01, FIX-02).
    const data = await tulisDb(() => def.jalan(user, hasil.data));
    return NextResponse.json({ ok: true, data: data ?? null });
  } catch (e) {
    if (e instanceof ForbiddenError) return gagal(403, e.message);
    if (e instanceof GalatLayanan) return gagal(e.status, e.message, e.fields);
    console.error(`[aksi ${nama}]`, e);
    return gagal(500, 'Terjadi kesalahan di server. Coba lagi.');
  }
}
