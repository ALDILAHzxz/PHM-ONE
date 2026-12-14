import { NextResponse } from 'next/server';
import { akhiriSesi, getUserBaca } from '@/lib/auth/session';
import { tulisDb } from '@/lib/data/store';
import { catatKeluar } from '@/lib/services/auth';

export async function POST() {
  // ALR-07: dicatat selagi sesinya masih bisa dibaca, sebelum cookie dihapus.
  const u = await getUserBaca();
  if (u) await tulisDb(() => catatKeluar(u));
  await akhiriSesi();
  // Lokasi relatif: aman di balik proxy, tidak bergantung pada host internal.
  return new NextResponse(null, { status: 303, headers: { Location: '/masuk' } });
}

/**
 * Membuka /api/auth/keluar langsung (tombol Kembali, muat ulang, tautan
 * tersimpan) tidak boleh menampilkan JSON. GET tidak mengakhiri sesi — keluar
 * tetap hanya lewat POST — melainkan mengarahkan ke /masuk, yang sendiri
 * meneruskan pengguna yang masih punya sesi ke berandanya.
 */
export function GET() {
  return new NextResponse(null, { status: 303, headers: { Location: '/masuk' } });
}
