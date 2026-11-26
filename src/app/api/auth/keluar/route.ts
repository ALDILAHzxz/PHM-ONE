import { NextResponse } from 'next/server';
import { akhiriSesi } from '@/lib/auth/session';

export async function POST() {
  await akhiriSesi();
  // Lokasi relatif: aman di balik proxy, tidak bergantung pada host internal.
  return new NextResponse(null, { status: 303, headers: { Location: '/masuk' } });
}
