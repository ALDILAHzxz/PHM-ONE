import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth/session';
import { daftarNotifikasi } from '@/lib/data/repositories/notifications';
import { jumlahAntrean } from '@/lib/data/repositories/reports';

export async function GET() {
  const u = await getUser();
  if (!u) return NextResponse.json({ ok: false }, { status: 401 });
  const n = daftarNotifikasi(u, 1, 5);
  return NextResponse.json({
    notifikasi: n.belumDibaca,
    validasi: jumlahAntrean(u),
    terbaru: n.items.filter((x) => !x.readAt).map(({ id, title, reason }) => ({ id, title, reason })),
  });
}
