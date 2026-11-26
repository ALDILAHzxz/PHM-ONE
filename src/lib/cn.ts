import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Ukuran huruf khusus harus didaftarkan; tanpa ini tailwind-merge menganggap
// `text-h1` sebagai warna dan membuangnya saat bertemu `text-foreground`.
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['badge', 'th', 'meta', 'formlabel', 'body', 'h3', 'h2', 'h1-hp', 'h1', 'angka'] }],
      rounded: [{ rounded: ['kontrol', 'kartu', 'modal', 'sheet', 'pil'] }],
      shadow: [{ shadow: ['kartu', 'pop', 'modal'] }],
    },
  },
});

export function cn(...nilai: ClassValue[]): string {
  return merge(clsx(nilai));
}
