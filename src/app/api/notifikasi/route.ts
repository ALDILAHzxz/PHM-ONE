import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth/session';
import { daftarNotifikasi } from '@/lib/data/repositories/notifications';

export async function GET() {
  const u = await getUser();
  if (!u) return NextResponse.json({ ok: false }, { status: 401 });
  return NextResponse.json(daftarNotifikasi(u, 1, 30));
}
