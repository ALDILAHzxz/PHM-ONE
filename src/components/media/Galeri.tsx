'use client';

import { ImageOff, Play, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { urlMedia } from '@/lib/client/media';
import { MEDIA_LABEL } from '@/lib/constants';
import type { MediaKind, ReportMedia } from '@/lib/types';
import { IconButton } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { Lightbox } from './Lightbox';

/** Bukti tersimpan per jenis, dengan lightbox. */
export function Galeri({ media, kind, nomor, bisaHapus, ringkas }: {
  media: ReportMedia[]; kind: MediaKind; nomor: string; bisaHapus?: boolean; ringkas?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const milik = media.filter((m) => m.kind === kind);
  const [lihat, setLihat] = useState<number | null>(null);
  // Blob URL hanya ada di klien; render pertama harus sama dengan server.
  const [klien, setKlien] = useState(false);
  useEffect(() => setKlien(true), []);

  const alt = (i: number) => `${kalimat(MEDIA_LABEL[kind])} ${nomor} #${i + 1}`;
  const video = kind.startsWith('VIDEO');
  const item = lihat === null ? null : (milik[lihat] ?? null);

  async function hapus(m: ReportMedia) {
    const h = await panggilAksi('media.remove', { reportId: m.reportId, mediaId: m.id });
    toast(h.ok ? 'Bukti dihapus' : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok) router.refresh();
  }

  return (
    <div>
      <h3 className="mb-1.5 text-formlabel font-semibold">
        {MEDIA_LABEL[kind]} {milik.length > 0 && <span className="angka-rata font-normal text-muted-foreground">({milik.length})</span>}
      </h3>
      {milik.length === 0 ? (
        <p className="flex min-h-11 items-center gap-2 rounded-kontrol bg-muted px-3 text-meta text-muted-foreground">
          <ImageOff className="size-[18px]" aria-hidden /> Belum ada
        </p>
      ) : (
        <ul className={ringkas ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
          {milik.map((m, i) => {
            const src = m.thumbnailUrl ?? (video ? undefined : ((klien ? urlMedia(m) : m.url.startsWith('sim:') ? null : m.url) ?? undefined));
            return (
              <li key={m.id} className="relative">
                <button type="button" onClick={() => setLihat(i)} className="relative block aspect-[4/3] w-full overflow-hidden rounded-kontrol border border-border bg-muted">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- data/blob URL simulasi
                    <img src={src} alt={alt(i)} className="size-full object-cover" loading="lazy" />
                  ) : (
                    <span className="sr-only">{alt(i)}</span>
                  )}
                  {video && <Play className="absolute inset-0 m-auto size-10 rounded-pil bg-overlay p-2 text-primary-foreground" aria-hidden />}
                </button>
                {bisaHapus && (
                  <IconButton icon={Trash2} label={`Hapus ${alt(i)}`} className="absolute right-1 top-1 bg-card shadow-kartu" onClick={() => void hapus(m)} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Lightbox item={item} src={item ? urlMedia(item) : null} alt={lihat === null ? '' : alt(lihat)} onClose={() => setLihat(null)} />
    </div>
  );
}

const kalimat = (s: string) => s[0] + s.slice(1).toLowerCase();
