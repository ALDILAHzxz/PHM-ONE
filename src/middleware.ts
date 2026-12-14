import { NextResponse, type NextRequest } from 'next/server';
import { aturanUntuk, bolehRute } from '@/lib/auth/routes';
import { COOKIE_SESI, opsiCookie, tandaTangani, verifikasi } from '@/lib/auth/token';

/**
 * Lapis pertama penjagaan akses (AUTH-04). Lapis kedua ada di halaman
 * (`requireUser`) dan lapis ketiga di setiap aksi tulis (`assertCan`).
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const klaim = await verifikasi(req.cookies.get(COOKIE_SESI)?.value);
  const isApi = pathname.startsWith('/api/');

  // Cek penyimpanan: harus bisa diperiksa sebelum ada yang bisa masuk, mis.
  // tepat setelah deploy. Jawabannya untuk tamu hanya driver dan ok.
  if (pathname === '/api/health/storage') return NextResponse.next();

  // Publik: halaman masuk dan API masuk. /masuk memeriksa sesi sendiri.
  if (pathname === '/masuk' || pathname === '/api/auth/masuk') {
    const res = NextResponse.next();
    if (req.nextUrl.searchParams.get('alasan') === 'sesi') res.cookies.delete(COOKIE_SESI);
    return res;
  }

  // Keluar harus selalu berhasil, juga saat sesi sudah habis atau tombol
  // Keluar ditekan dua kali: rutenya sendiri menghapus cookie lalu
  // mengarahkan ke /masuk. Dulu permintaan tanpa sesi berhenti di sini dan
  // peramban menampilkan JSON 401 mentah di /api/auth/keluar.
  if (pathname === '/api/auth/keluar') return NextResponse.next();

  if (!klaim) {
    if (isApi) return NextResponse.json({ ok: false, error: 'Sesi berakhir. Silakan masuk lagi.' }, { status: 401 });
    const url = new URL('/masuk', req.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    const res = NextResponse.redirect(url);
    res.cookies.delete(COOKIE_SESI);
    return res;
  }

  // Wajib ganti sandi juga menahan API (export, notifikasi), bukan hanya halaman.
  if (isApi && klaim.mcp && pathname !== '/api/aksi/sandi.ganti' && !pathname.startsWith('/api/auth/'))
    return NextResponse.json({ ok: false, error: 'Ganti kata sandi Anda terlebih dahulu.' }, { status: 403 });

  if (!isApi) {
    if (klaim.mcp && pathname !== '/ganti-sandi') return NextResponse.redirect(new URL('/ganti-sandi', req.url));
    if (!bolehRute(pathname, klaim)) {
      const url = new URL('/tidak-berwenang', req.url);
      url.searchParams.set('khusus', aturanUntuk(pathname)?.khusus ?? '');
      return NextResponse.redirect(url);
    }
  }

  const headers = new Headers(req.headers);
  headers.set('x-path', pathname);
  const res = NextResponse.next({ request: { headers } });

  // Perpanjang penanda aktivitas, paling sering sekali per menit. Masa berlaku
  // mutlak (8 jam / 7 hari) tidak ikut bergeser.
  const now = Math.floor(Date.now() / 1000);
  const prefetch = req.headers.get('next-router-prefetch') === '1' || req.headers.get('purpose') === 'prefetch';
  if (!prefetch && !pathname.startsWith('/api/ringkasan') && now - klaim.seen > 60) {
    const baru = { ...klaim, seen: now };
    res.cookies.set(COOKIE_SESI, await tandaTangani(baru), opsiCookie(baru));
  }
  return res;
}

/*
 * Aset publik dilewatkan tanpa sesi. `icon.svg` dan `apple-icon.png` adalah
 * ikon App Router: tanpa pengecualian ini peramban yang belum masuk diarahkan
 * ke /masuk saat meminta ikon tab, sehingga halaman masuk tampil tanpa favicon.
 */
export const config = {
  matcher: ['/((?!_next/|favicon.ico|icon\\.svg|apple-icon\\.png|robots.txt|demo/|brand/|logo).*)'],
};
