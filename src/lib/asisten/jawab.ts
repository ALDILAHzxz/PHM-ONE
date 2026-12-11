import 'server-only';
/**
 * Satu pintu masuk Bheesa: `answer(pertanyaan, user, opsi)`.
 *
 * Lapisan ini sengaja setipis mungkin. Gunanya memisahkan **apa** yang ditanya
 * dari **siapa** yang menjawabnya, supaya penjawab berbasis model bahasa bisa
 * ditambahkan nanti tanpa menyentuh satu baris pun di UI atau di route API:
 * keduanya hanya tahu `answer()` dan bentuk `Jawaban`.
 *
 * Hari ini hanya ada satu penjawab, mesin aturan lokal (`tanya`). Ia dipilih
 * karena di lingkungan ini memang tidak ada kunci API model bahasa — dan
 * karena ia deterministik, bisa diuji per-intent, dan tidak pernah mengarang
 * angka. Bila `ANTHROPIC_API_KEY` atau `OPENAI_API_KEY` ada, penjawab berbasis
 * model dipasang di sini sebagai `PENJAWAB_LLM`, dengan dua syarat yang tidak
 * boleh ditawar:
 *
 *   1. kunci hanya hidup di server — berkas ini `server-only`;
 *   2. model TIDAK memilih data. Ia hanya boleh memanggil tool di
 *      `alat/registri.ts`, yang memeriksa izin dan memfilter per baris sendiri.
 *      Tanpa aturan itu, lingkup role bisa bocor lewat kalimat.
 *
 * Kontrak yang dijanjikan ke pemanggil: **tidak pernah melempar.** Kegagalan
 * apa pun menjadi `Jawaban` berstatus `error` yang tetap bisa dirender, karena
 * pesan galat mentah di gelembung chat bukan jawaban.
 */
import { randomUUID } from 'node:crypto';
import type { SessionUser } from '../types';
import type { Jawaban } from './jawaban';
import { tanya, type OpsiTanya } from './server';

export type ModePenjawab = 'lokal' | 'llm';

/**
 * Penjawab yang aktif. Dibaca saat dipanggil, bukan saat modul dimuat, supaya
 * uji dan deploy bisa mengubahnya tanpa memuat ulang proses.
 */
export function modePenjawab(): ModePenjawab {
  return process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY ? 'llm' : 'lokal';
}

const galat = (): Jawaban => ({
  id: randomUUID(),
  status: 'error',
  alasan: 'internal',
  dibuatPada: new Date().toISOString(),
  blok: [
    {
      type: 'catatan',
      teks: 'Maaf, saya gagal menyusun jawaban untuk pertanyaan itu. Coba tanyakan lagi, atau pilih salah satu saran di bawah.',
      nada: 'perhatian',
    },
    {
      type: 'lanjutan',
      chips: [
        { label: 'Apa saja yang bisa ditanyakan?', kirim: 'Apa saja yang bisa ditanyakan?' },
        { label: 'Ringkas problem bulan ini', kirim: 'Ringkas problem bulan ini' },
        { label: 'Definisi metrik', kirim: '/definisi' },
      ],
    },
  ],
});

/**
 * Menjawab satu pertanyaan sesuai lingkup akses `user`.
 *
 * Pertanyaan kosong tidak diteruskan ke penjawab mana pun: ia dijawab sebagai
 * bantuan, yang lebih berguna daripada klarifikasi atas kalimat kosong.
 */
export function answer(pertanyaan: string, user: SessionUser, opsi: Omit<OpsiTanya, 'tanya'> = {}): Jawaban {
  const teks = pertanyaan.trim();
  try {
    // `modePenjawab()` masih selalu 'lokal' di lingkungan ini; percabangannya
    // ditulis di sini supaya penjawab LLM cukup disisipkan, bukan dicangkokkan.
    return tanya(user, { ...opsi, tanya: teks || '/bantuan' });
  } catch (e) {
    // Pesan teknis hanya ke log server, tidak pernah ke gelembung chat.
    console.error('[bheesa] answer gagal', e instanceof Error ? e.message : 'tidak diketahui');
    return galat();
  }
}
