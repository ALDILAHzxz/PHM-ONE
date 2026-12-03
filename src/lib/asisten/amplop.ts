/**
 * Amplop hasil tool Asisten Analitik (SPEC §A6). Fungsi murni dan bebas
 * `server-only` supaya bisa dipakai di uji maupun — nanti — di tipe klien.
 *
 * Setiap tool WAJIB mengembalikan `ToolResult`, termasuk saat gagal. Itu yang
 * membuat UI bisa membedakan "tidak ada data pada periode ini" dari "di luar
 * akses Anda" dan dari "definisinya belum terverifikasi", tanpa menebak.
 */
import { TZ } from '../format';

export type StatusHasil = 'ok' | 'empty' | 'forbidden' | 'unavailable' | 'partial' | 'error';

/** Alasan baku. Dipakai UI untuk memilih kalimat, jadi jangan dikarang baru. */
export type AlasanHasil =
  | 'no_source'
  | 'definition_not_verified'
  | 'out_of_scope'
  | 'out_of_range'
  | 'invalid_params'
  | 'rate_limited'
  | 'demo_only'
  | 'not_found'
  | 'internal';

export type ModeData = 'demo' | 'production';

export interface Periode {
  /** ISO `YYYY-MM-DD`, zona WIB. */
  from: string;
  to: string;
  label: string;
}

export interface LingkupBerwenang {
  role: string;
  department?: string;
  level: 'own' | 'department' | 'all';
}

export interface Metrik {
  name: string;
  version: string;
  formula: string;
  unit: string;
  numerator?: number;
  denominator?: number;
  denominator_label?: string;
  /** Tahap pengukuran, mis. `qc_proses`. Penting untuk PPM (§A2.4). */
  stage?: string;
}

export interface TautanRecord {
  id: string;
  url: string;
}

export interface ToolResult<T> {
  status: StatusHasil;
  reason?: AlasanHasil;
  source: string;
  data_mode: ModeData;
  synthetic?: boolean;
  period: Periode;
  timezone: typeof TZ;
  data_as_of: string;
  filters: Record<string, unknown>;
  authorized_scope: LingkupBerwenang;
  metric?: Metrik;
  data: T;
  record_links?: TautanRecord[];
  warnings?: string[];
}

/** Bagian amplop yang sama untuk semua hasil satu pemanggilan tool. */
export interface Konteks {
  source: string;
  data_mode: ModeData;
  period: Periode;
  authorized_scope: LingkupBerwenang;
  filters?: Record<string, unknown>;
  /** Waktu acuan; disuntikkan agar hasil tool bisa diuji secara deterministik. */
  now?: Date;
  synthetic?: boolean;
}

const dasar = <T>(k: Konteks, data: T): Omit<ToolResult<T>, 'status'> => ({
  source: k.source,
  data_mode: k.data_mode,
  ...(k.synthetic ? { synthetic: true } : {}),
  period: k.period,
  timezone: TZ,
  data_as_of: (k.now ?? new Date()).toISOString(),
  filters: k.filters ?? {},
  authorized_scope: k.authorized_scope,
  data,
});

export interface Tambahan {
  metric?: Metrik;
  record_links?: TautanRecord[];
  warnings?: string[];
}

const lekat = <T>(h: ToolResult<T>, t?: Tambahan): ToolResult<T> => ({
  ...h,
  ...(t?.metric ? { metric: t.metric } : {}),
  ...(t?.record_links?.length ? { record_links: t.record_links } : {}),
  ...(t?.warnings?.length ? { warnings: t.warnings } : {}),
});

/** Berhasil dan ada isinya. */
export const ok = <T>(k: Konteks, data: T, t?: Tambahan): ToolResult<T> => lekat({ status: 'ok', ...dasar(k, data) }, t);

/**
 * Berhasil tetapi tidak ada data pada periode/filter itu. Dibedakan dari `ok`
 * supaya UI bisa menulis "tidak ada data pada periode ini" alih-alih
 * menampilkan tabel kosong tanpa penjelasan.
 */
export const kosong = <T>(k: Konteks, data: T, t?: Tambahan): ToolResult<T> => lekat({ status: 'empty', ...dasar(k, data) }, t);

/**
 * Di luar wewenang pengguna. Tidak pernah memuat angka yang diminta — §A5
 * melarang membocorkannya lewat pesan galat.
 */
export const terlarang = <T>(k: Konteks, kosongData: T, pesan?: string): ToolResult<T> =>
  lekat({ status: 'forbidden', reason: 'out_of_scope', ...dasar(k, kosongData) }, pesan ? { warnings: [pesan] } : undefined);

/** Domain memang belum ada sumbernya atau definisinya belum disepakati. */
export const takTersedia = <T>(k: Konteks, kosongData: T, reason: AlasanHasil, pesan?: string): ToolResult<T> =>
  lekat({ status: 'unavailable', reason, ...dasar(k, kosongData) }, pesan ? { warnings: [pesan] } : undefined);

/** Sebagian data saja, mis. periode dipangkas ke batas maksimum. */
export const sebagian = <T>(k: Konteks, data: T, pesan: string, t?: Tambahan): ToolResult<T> =>
  lekat({ status: 'partial', ...dasar(k, data) }, { ...t, warnings: [pesan, ...(t?.warnings ?? [])] });

/** Gagal di luar dugaan. Pesannya tidak boleh memuat isi data. */
export const galat = <T>(k: Konteks, kosongData: T, reason: AlasanHasil = 'internal', pesan?: string): ToolResult<T> =>
  lekat({ status: 'error', reason, ...dasar(k, kosongData) }, pesan ? { warnings: [pesan] } : undefined);

/** `ok` bila ada isinya, `empty` bila tidak. Dipakai tool yang mengembalikan daftar. */
export const okAtauKosong = <T>(k: Konteks, data: T, adaIsi: boolean, t?: Tambahan): ToolResult<T> =>
  adaIsi ? ok(k, data, t) : kosong(k, data, t);

/** Status yang boleh dirangkum model. Selain ini, UI memakai teks bakunya sendiri. */
export const bolehDirangkum = (h: ToolResult<unknown>): boolean => h.status === 'ok' || h.status === 'partial';
