/**
 * Konfigurasi ESLint (flat config, ESLint 9).
 *
 * Sebelumnya proyek ini memakai `next lint`, yang sudah deprecated dan berhenti
 * meminta input interaktif karena ESLint belum pernah dikonfigurasi — jadi
 * `npm run lint` tidak pernah benar-benar berjalan.
 *
 * Catatan versi: ESLint dipatok ^9 karena `eslint-config-next@15.1.7` hanya
 * mendukung `^7 || ^8 || ^9`. ESLint 10 akan bentrok peer-dependency.
 * `eslint-config-next` masih bergaya eslintrc, jadi dijembatani `FlatCompat`.
 */
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const konfigurasi = [
  {
    // Arsip dan hasil build tidak dilint. `legacy-laravel/` adalah arsip PHP yang
    // tidak boleh disentuh; `src/legacy/` adalah modul lama di belakang feature
    // flag yang mati, dan melintnya hanya menghasilkan kebisingan.
    ignores: [
      '.next/**',
      // Build sementara untuk verifikasi visual (`.next-rev/`, dst.) — sudah
      // di .gitignore, tapi ESLint tetap memindainya dan menghasilkan ribuan
      // galat dari berkas tipe yang dihasilkan Next.
      '.next-*/**',
      'node_modules/**',
      'legacy-laravel/**',
      'src/legacy/**',
      'src/app/(legacy)/**',
      'out/**',
      'build/**',
      'dist/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'qa-audit-*/**',
      'next-env.d.ts',
      '*.tsbuildinfo',
    ],
  },

  ...compat.extends('next/core-web-vitals', 'next/typescript'),

  {
    rules: {
      // Variabel yang sengaja tidak dipakai ditandai dengan awalan garis bawah,
      // dan sisa destructuring (`const { x, ...sisa } = obj`) memang pola yang
      // dipakai untuk membuang satu field.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true },
      ],
    },
  },

  {
    // Berkas uji dan skrip: `console` memang alat kerjanya.
    files: ['tests/**/*.ts', 'scripts/**/*.mjs', '*.config.{mjs,ts,mts}'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
];

export default konfigurasi;
