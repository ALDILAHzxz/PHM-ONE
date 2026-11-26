import { NextResponse } from 'next/server';

/** Middleware memperbarui penanda aktivitas sesi; tidak ada isi lain. */
export function POST() {
  return NextResponse.json({ ok: true });
}
