import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      'server-only': path.resolve(import.meta.dirname, 'tests/unit/server-only.ts'),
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
