'use client';

import type { NamaAksi } from '../server/nama-aksi';

export type HasilAksi<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; fields?: Record<string, string> };

/** Kabari kerangka aplikasi agar badge (notifikasi/validasi) dihitung ulang. */
export const PERISTIWA_SEGARKAN = 'phm:segarkan';

export async function panggilAksi<T = unknown>(nama: NamaAksi, isi: unknown = {}): Promise<HasilAksi<T>> {
  try {
    const res = await fetch(`/api/aksi/${nama}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(isi),
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; error?: string; fields?: Record<string, string> } | null;
    if (res.ok && json?.ok) {
      window.dispatchEvent(new Event(PERISTIWA_SEGARKAN));
      return { ok: true, data: json.data as T };
    }
    if (res.status === 401) window.location.assign(`/masuk?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    return { ok: false, status: res.status, error: json?.error ?? 'Terjadi kesalahan. Coba lagi.', fields: json?.fields };
  } catch {
    return { ok: false, status: 0, error: 'Jaringan terputus. Periksa sambungan, lalu coba lagi.' };
  }
}
