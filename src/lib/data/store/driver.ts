/**
 * Antarmuka penyimpanan (FIX-01). Data disimpan sebagai koleksi → (id → JSON).
 * Setiap entitas punya kuncinya sendiri, sehingga dua penulisan bersamaan pada
 * entitas berbeda tidak saling menimpa.
 */

/** Koleksi yang dimuat ke snapshot. `thumbs` (pratinjau foto) sengaja tidak, karena besar. */
export const KOLEKSI = [
  'departments', 'sections', 'locations', 'machines', 'categories', 'users', 'credentials', 'attempts',
  // Urutan tulis: laporan lebih dulu, notifikasi terakhir (FIX-03).
  'reports', 'history', 'media', 'reactions', 'subscriptions', 'jarwo', 'pos', 'audit', 'notifPrefs', 'meta', 'notifications',
] as const;
export type Koleksi = (typeof KOLEKSI)[number];
export type KoleksiTulis = Koleksi | 'thumbs';

export interface Operasi {
  koleksi: KoleksiTulis;
  id: string;
  /** `null` = hapus. */
  nilai: string | null;
}

export type DataMentah = Record<Koleksi, Record<string, string>>;

export interface DataStore {
  readonly jenis: 'memory' | 'kv';
  /** Nomor revisi; naik setiap kali ada penulisan. 0 bila belum pernah diisi. */
  bacaRev(): Promise<number>;
  bacaSemua(): Promise<{ rev: number; data: DataMentah }>;
  /** Atomik: semua operasi + kenaikan revisi dalam satu transaksi. Mengembalikan revisi baru. */
  tulis(ops: Operasi[]): Promise<number>;
  versiSeed(): Promise<string | null>;
  /** Kosongkan semua koleksi, isi dengan data baru, catat versi seed. */
  isiUlang(data: DataMentah, versi: string): Promise<number>;
  /** Kunci sederhana antar instance (SET NX EX). */
  kunci(nama: string, detik: number): Promise<boolean>;
  lepas(nama: string): Promise<void>;
  bacaThumb(id: string): Promise<string | null>;
}

export const kosong = (): DataMentah => Object.fromEntries(KOLEKSI.map((k) => [k, {}])) as DataMentah;
