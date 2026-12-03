import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Huruf drive dinormalkan menjadi besar. Di Windows, Node dan Vite
 * memperlakukan `file:///c:/...` dan `file:///C:/...` sebagai dua URL modul
 * berbeda, sehingga paket `vitest` dimuat dua kali: satu dipakai worker untuk
 * memasang runner, satu diimpor berkas uji, yang lalu melihat state kosong dan
 * gagal dengan "Vitest failed to find the runner". Beberapa shell POSIX di
 * Windows memulai di `c:` huruf kecil, dan di situlah masalahnya muncul.
 */
const akar = path.resolve(import.meta.dirname).replace(/^([a-z]):/, (_, d: string) => `${d.toUpperCase()}:`);

export default defineConfig({
  root: akar,
  resolve: {
    alias: {
      '@': path.join(akar, 'src'),
      'server-only': path.join(akar, 'tests/unit/server-only.ts'),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    /**
     * Uji biasa jalan dalam milidetik, jadi batas bawaan 5 detik sudah cukup.
     * Dengan KV_TEST=1 sebagian uji memukul Upstash lewat jaringan: satu uji
     * bisa 3–4 detik sendiri, dan di suite penuh latensinya melewati 5 detik
     * sehingga hasilnya jadi kadang-kadang gagal. Batas dinaikkan hanya saat
     * pengujian jaringan diminta eksplisit.
     */
    testTimeout: process.env.KV_TEST === '1' ? 30_000 : 5_000,
  },
});
