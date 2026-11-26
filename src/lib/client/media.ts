'use client';

import { CHUNK_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SEC, VIDEO_MIME } from '../constants';
import type { MediaInput } from '../report/validation';
import type { MediaKind, ReportMedia } from '../types';

/** MEDIA-02: antarmuka yang nanti bisa diganti penyimpanan sungguhan. */
export interface MediaUploader {
  unggah(
    berkas: Blob,
    opsi: { id: string; signal: AbortSignal; onProgres: (p: ProgresUnggah) => void },
  ): Promise<{ url: string }>;
}

export interface ProgresUnggah {
  persen: number;
  sisaDetik: number | null;
  keadaan: 'mengunggah' | 'menunggu-jaringan' | 'mengulang';
  percobaan: number;
}

/** Blob URL hanya berlaku di dokumen ini; kuncinya id media. */
const blobUrl = new Map<string, string>();

export function urlMedia(m: Pick<ReportMedia, 'id' | 'url' | 'thumbnailUrl'>): string | null {
  if (!m.url.startsWith('sim:')) return m.url;
  return blobUrl.get(m.id) ?? null;
}

export function lepasMedia(id: string): void {
  const u = blobUrl.get(id);
  if (u) URL.revokeObjectURL(u);
  blobUrl.delete(id);
}

const batal = () => new DOMException('Dibatalkan', 'AbortError');

function tunda(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((ya, tidak) => {
    if (signal.aborted) return tidak(batal());
    const t = setTimeout(ya, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); tidak(batal()); }, { once: true });
  });
}

function tungguOnline(signal: AbortSignal): Promise<void> {
  if (navigator.onLine) return Promise.resolve();
  return new Promise((ya, tidak) => {
    window.addEventListener('online', () => ya(), { once: true });
    signal.addEventListener('abort', () => tidak(batal()), { once: true });
  });
}

const KECEPATAN_SIMULASI = 12 * 1024 * 1024; // byte/detik

/**
 * Unggahan SIMULASI: berkas benar-benar dibaca per potongan 5 MB, dengan jeda
 * jaringan buatan. Tidak ada byte yang dikirim ke server.
 */
export class PengunggahSimulasi implements MediaUploader {
  async unggah(berkas: Blob, { id, signal, onProgres }: Parameters<MediaUploader['unggah']>[1]) {
    const mulai = performance.now();
    let selesai = 0;
    const lapor = (keadaan: ProgresUnggah['keadaan'], percobaan = 0) => {
      const dt = (performance.now() - mulai) / 1000;
      onProgres({
        persen: Math.min(100, Math.round((selesai / berkas.size) * 100)),
        sisaDetik: selesai > 0 && dt > 0 ? Math.ceil((berkas.size - selesai) / (selesai / dt)) : null,
        keadaan,
        percobaan,
      });
    };
    lapor('mengunggah');
    while (selesai < berkas.size) {
      const potongan = berkas.slice(selesai, selesai + CHUNK_BYTES);
      for (let percobaan = 0; ; percobaan++) {
        if (signal.aborted) throw batal();
        if (!navigator.onLine) {
          lapor('menunggu-jaringan');
          await tungguOnline(signal);
        }
        try {
          await potongan.arrayBuffer();
          // Dipecah agar progres terlihat halus di dalam satu potongan.
          const langkah = 5;
          const dasar = selesai;
          for (let i = 1; i <= langkah; i++) {
            await tunda((potongan.size / KECEPATAN_SIMULASI / langkah) * 1000 + 30, signal);
            if (!navigator.onLine) throw new TypeError('offline');
            selesai = dasar + Math.round((potongan.size * i) / langkah);
            lapor('mengunggah');
          }
          break;
        } catch (e) {
          if (e instanceof DOMException && e.name === 'AbortError') throw e;
          selesai = Math.floor(selesai / CHUNK_BYTES) * CHUNK_BYTES;
          if (!navigator.onLine) { percobaan--; continue; } // putus jaringan bukan kegagalan: lanjut saat tersambung
          if (percobaan >= 3) throw e;
          lapor('mengulang', percobaan + 1);
          await tunda(1000 * 2 ** percobaan, signal);
        }
      }
    }
    const url = URL.createObjectURL(berkas);
    blobUrl.set(id, url);
    return { url };
  }
}

export const pengunggah: MediaUploader = new PengunggahSimulasi();

// --- Foto (MEDIA-01) -----------------------------------------------------------

function keBlob(c: HTMLCanvasElement, q: number): Promise<Blob> {
  return new Promise((ya, tidak) => c.toBlob((b) => (b ? ya(b) : tidak(new Error('Foto gagal diproses.'))), 'image/jpeg', q));
}

function gambar(sumber: CanvasImageSource, w: number, h: number, maks: number): HTMLCanvasElement {
  const s = Math.min(1, maks / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d')!.drawImage(sumber, 0, 0, c.width, c.height);
  return c;
}

/** Sisi panjang ≤ 1600px dan ≤ 1 MB. */
export async function kompresFoto(file: File): Promise<{ blob: Blob; thumbnailUrl: string }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error('Berkas ini bukan foto yang bisa dibaca. Pilih foto JPEG, PNG, atau WebP.');
  }
  let maks = 1600;
  let blob: Blob;
  for (let q = 0.85; ; q -= 0.1) {
    blob = await keBlob(gambar(bmp, bmp.width, bmp.height, maks), q);
    if (blob.size <= 1024 * 1024) break;
    if (q < 0.5) { maks = Math.round(maks * 0.8); q = 0.85; }
  }
  const thumbnailUrl = gambar(bmp, bmp.width, bmp.height, 900).toDataURL('image/jpeg', 0.7);
  bmp.close();
  return { blob, thumbnailUrl };
}

// --- Video (MEDIA-02) ------------------------------------------------------------

const EKSTENSI: Record<string, string> = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
export const SARAN_POTONG = 'Potong video di galeri HP, lalu coba lagi.';

export function jenisVideo(f: File): string | null {
  const dasar = f.type.split(';')[0];
  if (VIDEO_MIME.includes(dasar)) return dasar;
  return EKSTENSI[f.name.split('.').pop()?.toLowerCase() ?? ''] ?? null;
}

export async function periksaVideo(f: File): Promise<{ mimeType: string; durationSec?: number; thumbnailUrl?: string }> {
  const mimeType = jenisVideo(f);
  if (!mimeType) throw new Error('Format video belum didukung. Pilih MP4, MOV, atau WebM.');
  if (f.size > MAX_VIDEO_BYTES) throw new Error(`Video lebih dari 100 MB. ${SARAN_POTONG}`);
  const meta = await bacaVideo(f);
  if (meta.durationSec && meta.durationSec > MAX_VIDEO_SEC + 0.5)
    throw new Error(`Video ${Math.round(meta.durationSec)} detik, batasnya ${MAX_VIDEO_SEC} detik. ${SARAN_POTONG}`);
  return { mimeType, ...meta };
}

/** Durasi dan thumbnail detik ke-1. Kosong bila browser tak bisa membaca kodeknya. */
function bacaVideo(f: File): Promise<{ durationSec?: number; thumbnailUrl?: string }> {
  return new Promise((ya) => {
    const url = URL.createObjectURL(f);
    const v = document.createElement('video');
    let durationSec: number | undefined;
    const tutup = (thumbnailUrl?: string) => {
      clearTimeout(t);
      URL.revokeObjectURL(url);
      ya({ durationSec, thumbnailUrl });
    };
    const t = setTimeout(() => tutup(), 8000);
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.onerror = () => tutup();
    const ambil = () => {
      v.onseeked = () => {
        try {
          tutup(gambar(v, v.videoWidth, v.videoHeight, 900).toDataURL('image/jpeg', 0.7));
        } catch {
          tutup();
        }
      };
      v.currentTime = Math.min(1, Math.max(0, (durationSec ?? 2) / 2));
    };
    v.onloadeddata = () => {
      if (Number.isFinite(v.duration)) {
        durationSec = v.duration;
        ambil();
      } else {
        // Rekaman WebM dari kamera sering tanpa durasi: paksa browser menghitungnya.
        v.ondurationchange = () => {
          if (!Number.isFinite(v.duration)) return;
          v.ondurationchange = null;
          durationSec = v.duration;
          ambil();
        };
        v.currentTime = 1e7;
      }
    };
    v.src = url;
  });
}

export function keInput(id: string, kind: MediaKind, isi: Omit<MediaInput, 'id' | 'kind'>): MediaInput {
  return { id, kind, ...isi };
}
