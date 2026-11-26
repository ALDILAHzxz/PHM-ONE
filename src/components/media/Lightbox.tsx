'use client';

import { useEffect, useState } from 'react';
import type { MediaKind } from '@/lib/types';
import { Dialog } from '../ui/Dialog';

export interface ItemMedia {
  id: string;
  kind: MediaKind;
  url: string;
  thumbnailUrl?: string;
}

export function Lightbox({ item, src, alt, onClose }: { item: ItemMedia | null; src: string | null; alt: string; onClose: () => void }) {
  const video = item?.kind.startsWith('VIDEO');
  const [gagal, setGagal] = useState(false);
  useEffect(() => setGagal(false), [src]);
  return (
    <Dialog open={item !== null} onClose={onClose} title={alt} lebar="desktop:w-[56rem] desktop:max-w-[92vw]">
      {item && video && src && !gagal && (
        <video onError={() => setGagal(true)} src={src} poster={item.thumbnailUrl} controls autoPlay playsInline className="max-h-[70dvh] w-full rounded-kontrol bg-sidebar" aria-label={alt} />
      )}
      {item && gagal && <p className="mb-3 text-body">Format video ini tidak bisa diputar di browser Anda. Coba buka dari perangkat yang merekam.</p>}
      {item && !(video && src) && (src || item.thumbnailUrl) && (
        // eslint-disable-next-line @next/next/no-img-element -- blob/data URL simulasi, tidak bisa dioptimalkan next/image
        <img src={src ?? item.thumbnailUrl} alt={alt} className="mx-auto max-h-[70dvh] w-auto max-w-full rounded-kontrol" />
      )}
      {item && video && !src && (
        <p className="mt-3 text-meta text-muted-foreground">
          Unggah video di prototipe ini hanya simulasi: videonya bisa diputar di perangkat dan sesi yang mengunggah. Yang tersimpan adalah gambar pratinjau.
        </p>
      )}
    </Dialog>
  );
}
