import { NextResponse } from 'next/server';
import { z } from 'zod';
import { pathAman } from '@/lib/auth/routes';
import { mulaiSesi, wajibGantiSandi } from '@/lib/auth/session';
import { tulisDb } from '@/lib/data/store';
import { masuk } from '@/lib/services/auth';

const skema = z.object({
  nik: z.string().trim().min(1).max(40),
  sandi: z.string().min(1).max(200),
  ingat: z.boolean().default(false),
  next: z.string().max(2000).nullish(),
});

export async function POST(req: Request) {
  const asal = req.headers.get('origin');
  if (asal && new URL(asal).host !== req.headers.get('host'))
    return NextResponse.json({ ok: false, error: 'Asal permintaan tidak dikenal.' }, { status: 403 });

  const isi = skema.safeParse(await req.json().catch(() => null));
  if (!isi.success) return NextResponse.json({ ok: false, error: 'Isi NIK dan kata sandi.' }, { status: 422 });

  const hasil = await tulisDb(() => masuk(isi.data.nik, isi.data.sandi));
  if (!hasil.ok) return NextResponse.json(hasil, { status: 401 });

  await mulaiSesi(hasil.user, isi.data.ingat);
  const tujuan = wajibGantiSandi(hasil.user)
    ? '/ganti-sandi'
    : hasil.user.onboardingCompletedAt === null
      ? '/dashboard'
      : pathAman(isi.data.next, '/dashboard');
  return NextResponse.json({ ok: true, tujuan });
}
