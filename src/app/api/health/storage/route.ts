import { NextResponse } from 'next/server';
import { klaimSesi } from '@/lib/auth/session';
import { diagnosaPenyimpanan, instans } from '@/lib/data/store';

/** Jawaban tidak boleh di-cache: driver dan kesehatannya dibaca saat diminta. */
export const dynamic = 'force-dynamic';

/**
 * Cek penyimpanan (Fase 4.4). Sengaja **tidak** memuat snapshot database: hanya
 * satu kunci ber-TTL pendek yang langsung dilepas, supaya endpoint ini tetap
 * murah dan tetap berguna justru ketika datanya sendiri bermasalah.
 *
 * Terbuka tanpa sesi, karena dipakai memverifikasi deployment sebelum ada yang
 * bisa masuk. Jawaban untuk tamu hanya `driver` dan `ok`. Rincian konfigurasi
 * (nama env yang terpakai, prefiks key, pesan galat) hanya untuk ADMIN. Tidak
 * pernah ada URL, token, atau isi data di jawaban mana pun.
 */
export async function GET() {
  const admin = (await klaimSesi())?.role === 'ADMIN';
  const sembunyi = (isi: Record<string, unknown>) => (admin ? isi : {});

  let d: ReturnType<typeof diagnosaPenyimpanan>;
  try {
    d = diagnosaPenyimpanan();
  } catch (e) {
    // Production/preview tanpa kredensial KV: pilihStore() melempar di sini.
    const pesan = e instanceof Error ? e.message : 'Penyimpanan tidak bisa disiapkan.';
    return NextResponse.json({ driver: null, ok: false, ...sembunyi({ error: pesan }) }, { status: 503 });
  }

  let ok = false;
  let galat: string | null = null;
  try {
    const store = instans().store;
    const nama = `health:${Date.now().toString(36)}`;
    ok = await store.kunci(nama, 10);
    await store.lepas(nama);
  } catch (e) {
    galat = e instanceof Error ? e.message : 'Penyimpanan tidak menjawab.';
  }

  return NextResponse.json(
    {
      driver: d.driver,
      ok,
      ...sembunyi({ diminta: d.diminta, env: d.env, prefiks: d.prefiks, ...(galat ? { error: galat } : {}) }),
    },
    { status: ok ? 200 : 503 },
  );
}
