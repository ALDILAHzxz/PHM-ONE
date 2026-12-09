import { NextResponse } from 'next/server';
import { getUserBaca } from '@/lib/auth/session';
import { cekBatas } from '@/lib/asisten/batas';
import { Permintaan } from '@/lib/asisten/jawaban';
import { answer } from '@/lib/asisten/jawab';

/**
 * Satu-satunya endpoint Bheesa. POST dipakai karena pertanyaannya ada di badan
 * permintaan, bukan karena ada yang ditulis: jalur ini **baca-saja** dan
 * memakai `getUserBaca()` yang tidak punya efek tulis sama sekali.
 *
 * Klien tidak pernah memilih tabel, kolom, atau filter: ia hanya mengirim teks
 * pertanyaan dan konteks halaman, dan keduanya divalidasi ulang di sini.
 */
export const dynamic = 'force-dynamic';

/** Jawaban milik satu pengguna; tidak boleh masuk cache bersama. */
const PRIBADI = { 'cache-control': 'no-store, private' } as const;

export async function POST(req: Request) {
  const u = await getUserBaca();
  if (!u) return NextResponse.json({ ok: false, error: 'Sesi Anda sudah berakhir. Masuk ulang untuk melanjutkan.' }, { status: 401, headers: PRIBADI });

  const b = cekBatas(u.id);
  if (!b.boleh)
    return NextResponse.json(
      { ok: false, error: `Terlalu banyak pertanyaan. Coba lagi dalam ${b.tungguDetik} detik.`, tungguDetik: b.tungguDetik },
      { status: 429, headers: PRIBADI },
    );

  const isi = await req.json().catch(() => null);
  const p = Permintaan.safeParse(isi);
  if (!p.success)
    return NextResponse.json(
      { ok: false, error: p.error.issues[0]?.message ?? 'Pertanyaan tidak sah.' },
      { status: 422, headers: PRIBADI },
    );

  try {
    // `answer()` sudah menangkap kegagalan penjawab dan mengubahnya menjadi
    // jawaban yang bisa dirender; try/catch di sini hanya jaring terakhir.
    const jawaban = answer(p.data.tanya, u, {
      ...(p.data.konteks?.rute ? { rute: p.data.konteks.rute } : {}),
      ...(p.data.konteks?.periode ? { periodeHalaman: p.data.konteks.periode } : {}),
      ...(p.data.konteks?.lanjutan ? { lanjutan: p.data.konteks.lanjutan } : {}),
    });
    // Log teknis tanpa isi pertanyaan dan tanpa identitas lengkap (SPEC §6).
    console.info(`[bheesa] ${jawaban.status} alat=${jawaban.alat ?? '-'} role=${u.role}`);
    return NextResponse.json({ ok: true, jawaban }, { headers: PRIBADI });
  } catch (e) {
    console.error('[bheesa] gagal', e instanceof Error ? e.message : 'tidak diketahui');
    return NextResponse.json({ ok: false, error: 'Bheesa gagal menjawab. Coba lagi sebentar.' }, { status: 500, headers: PRIBADI });
  }
}
