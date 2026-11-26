'use client';

import { Camera, CircleAlert, CircleCheck, FolderOpen, Play, RotateCcw, Trash2, Video, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { kompresFoto, lepasMedia, pengunggah, periksaVideo, urlMedia, type ProgresUnggah } from '@/lib/client/media';
import { MAX_FOTO, MEDIA_LABEL } from '@/lib/constants';
import { fmtUkuran } from '@/lib/format';
import type { MediaInput } from '@/lib/report/validation';
import type { MediaKind } from '@/lib/types';
import { Button, IconButton } from '../ui/Button';
import { Lightbox, type ItemMedia } from './Lightbox';

export interface ItemUnggah extends MediaInput {
  nama: string;
  keadaan: 'menyiapkan' | 'mengunggah' | 'selesai' | 'gagal';
  progres: ProgresUnggah | null;
  galat?: string;
}

type Siap = { blob: Blob; id: string };

/** Mengelola antrean unggah; hidup di form sehingga tidak memblokir kolom lain. */
export function useUnggah(onSelesai?: (m: MediaInput) => Promise<string | null>) {
  const [items, setItems] = useState<ItemUnggah[]>([]);
  const kendali = useRef(new Map<string, AbortController>());
  const berkas = useRef(new Map<string, Siap>());
  const selesaiRef = useRef(onSelesai);
  useEffect(() => {
    selesaiRef.current = onSelesai;
  });

  const ubah = useCallback((id: string, p: Partial<ItemUnggah>) => setItems((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x))), []);

  const hapus = useCallback((id: string) => {
    kendali.current.get(id)?.abort();
    kendali.current.delete(id);
    berkas.current.delete(id);
    lepasMedia(id);
    setItems((a) => a.filter((x) => x.id !== id));
  }, []);

  const kirim = useCallback(
    async (m: MediaInput, blob: Blob) => {
      const c = new AbortController();
      kendali.current.set(m.id, c);
      ubah(m.id, { keadaan: 'mengunggah', galat: undefined });
      try {
        await pengunggah.unggah(blob, { id: m.id, signal: c.signal, onProgres: (progres) => ubah(m.id, { progres }) });
        const galat = selesaiRef.current ? await selesaiRef.current(m) : null;
        if (galat) ubah(m.id, { keadaan: 'gagal', galat });
        else ubah(m.id, { keadaan: 'selesai' });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        ubah(m.id, { keadaan: 'gagal', galat: 'Unggahan gagal setelah 3 kali percobaan. Tekan Coba lagi.' });
      }
    },
    [ubah],
  );

  const tambah = useCallback(
    async (kind: MediaKind, files: File[]) => {
      for (const f of files) {
        const id = crypto.randomUUID();
        const awal: ItemUnggah = { id, kind, nama: f.name, mimeType: f.type, sizeBytes: Math.max(1, f.size), keadaan: 'menyiapkan', progres: null };
        setItems((a) => [...a, awal]);
        try {
          let m: MediaInput;
          let blob: Blob = f;
          if (kind.startsWith('FOTO')) {
            const k = await kompresFoto(f);
            blob = k.blob;
            m = { id, kind, mimeType: 'image/jpeg', sizeBytes: k.blob.size, thumbnailUrl: k.thumbnailUrl };
          } else m = { id, kind, sizeBytes: f.size, ...(await periksaVideo(f)) };
          berkas.current.set(id, { blob, id });
          ubah(id, m);
          void kirim(m, blob);
        } catch (e) {
          ubah(id, { keadaan: 'gagal', galat: e instanceof Error ? e.message : 'Berkas tidak bisa dibaca.' });
        }
      }
    },
    [kirim, ubah],
  );

  const ulang = useCallback(
    (it: ItemUnggah) => {
      const b = berkas.current.get(it.id);
      if (b) void kirim(bersih(it), b.blob);
    },
    [kirim],
  );

  const bisaUlang = useCallback((id: string) => berkas.current.has(id), []);

  useEffect(() => {
    const k = kendali.current;
    return () => k.forEach((c) => c.abort());
  }, []);

  const proses = items.filter((x) => x.keadaan === 'menyiapkan' || x.keadaan === 'mengunggah');
  return {
    items,
    setItems,
    tambah,
    hapus,
    ulang,
    bisaUlang,
    media: items.filter((x) => x.keadaan === 'selesai').map(bersih),
    sibuk: proses.length
      ? { video: proses.some((x) => x.kind.startsWith('VIDEO')), persen: Math.round(proses.reduce((n, x) => n + (x.progres?.persen ?? 0), 0) / proses.length) }
      : null,
  };
}

export type Unggah = ReturnType<typeof useUnggah>;

function bersih({ id, kind, mimeType, sizeBytes, durationSec, thumbnailUrl }: ItemUnggah): MediaInput {
  return { id, kind, mimeType, sizeBytes, ...(durationSec ? { durationSec } : {}), ...(thumbnailUrl ? { thumbnailUrl } : {}) };
}

export function UnggahMedia({ kind, unggah, wajib, sudahAda = 0, sembunyikanSelesai }: {
  kind: MediaKind;
  unggah: Unggah;
  wajib?: boolean;
  /** Jumlah yang sudah tersimpan di server. */
  sudahAda?: number;
  sembunyikanSelesai?: boolean;
}) {
  const foto = kind.startsWith('FOTO');
  const idKamera = useId();
  const idGaleri = useId();
  const milik = unggah.items.filter((x) => x.kind === kind);
  const tampil = sembunyikanSelesai ? milik.filter((x) => x.keadaan !== 'selesai') : milik;
  const terpakai = sudahAda + (sembunyikanSelesai ? tampil : milik).filter((x) => x.keadaan !== 'gagal').length;
  const sisa = (foto ? MAX_FOTO : 1) - terpakai;
  const [lihat, setLihat] = useState<ItemMedia | null>(null);
  const kamera = useRef<HTMLInputElement>(null);
  const galeri = useRef<HTMLInputElement>(null);

  const pilih = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = [...(e.target.files ?? [])].slice(0, Math.max(0, sisa));
    e.target.value = '';
    if (f.length) void unggah.tambah(kind, f);
  };

  return (
    <fieldset className="min-w-0" id={`f-${kind}`}>
      <legend className="mb-1 text-formlabel font-semibold">
        {MEDIA_LABEL[kind]} {wajib && <span className="text-brand-strong">(wajib)</span>}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline-primary" size="lg" icon={foto ? Camera : Video} disabled={sisa <= 0} onClick={() => kamera.current?.click()}>
          {foto ? 'Ambil Foto' : 'Rekam Video'}
        </Button>
        <Button variant="secondary" size="lg" icon={FolderOpen} disabled={sisa <= 0} onClick={() => galeri.current?.click()}>
          {foto ? 'Galeri' : 'Pilih dari Galeri'}
        </Button>
      </div>
      <input ref={kamera} id={idKamera} data-testid={`${kind}-kamera`} type="file" hidden accept={foto ? 'image/*' : 'video/*'} capture="environment" onChange={pilih} />
      <input ref={galeri} id={idGaleri} data-testid={`${kind}-galeri`} type="file" hidden accept={foto ? 'image/*' : 'video/mp4,video/quicktime,video/webm,.mov'} multiple={foto} onChange={pilih} />
      <p className="mt-1.5 text-meta text-muted-foreground">
        {foto ? `JPEG/PNG/WebP · maks ${MAX_FOTO} foto · dikompres otomatis ke 1 MB` : 'MP4/MOV/WebM · maks 100 MB · maks 60 detik'}
        {sisa <= 0 && ' · batas jumlah tercapai, hapus dulu untuk mengganti'}
      </p>

      {tampil.length > 0 && (
        <ul className="mt-2 space-y-2" aria-label={`Daftar ${MEDIA_LABEL[kind]}`}>
          {tampil.map((it) => (
            <li key={it.id} className="rounded-kontrol border border-border bg-card p-2.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={it.keadaan !== 'selesai'}
                  onClick={() => setLihat({ id: it.id, kind, url: `sim:${it.id}`, thumbnailUrl: it.thumbnailUrl })}
                  aria-label={`Lihat ${it.nama}`}
                  className="relative size-14 shrink-0 overflow-hidden rounded-kontrol bg-muted"
                >
                  {it.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- data URL lokal
                    <img src={it.thumbnailUrl} alt="" className="size-full object-cover" />
                  )}
                  {!foto && <Play className="absolute inset-0 m-auto size-6 rounded-pil bg-overlay p-1 text-primary-foreground" aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-meta font-semibold">{it.nama}</p>
                  <p className="angka-rata text-meta text-muted-foreground">
                    {fmtUkuran(it.sizeBytes)}
                    {it.durationSec ? ` · ${Math.round(it.durationSec)} detik` : ''}
                    {it.keadaan === 'menyiapkan' && ' · Menyiapkan…'}
                    {it.keadaan === 'mengunggah' && it.progres && keteranganProgres(it.progres)}
                  </p>
                </div>
                {it.keadaan === 'selesai' && <CircleCheck className="size-5 shrink-0 text-status-completed-strong" aria-label="Selesai diunggah" />}
                {it.keadaan === 'mengunggah' || it.keadaan === 'menyiapkan' ? (
                  <Button variant="secondary" size="sm" icon={X} onClick={() => unggah.hapus(it.id)}>
                    Batal
                  </Button>
                ) : (
                  <IconButton icon={Trash2} label={`Hapus ${it.nama}`} onClick={() => unggah.hapus(it.id)} />
                )}
              </div>
              {it.keadaan === 'mengunggah' && (
                <div
                  role="progressbar"
                  aria-label={`Mengunggah ${it.nama}`}
                  aria-valuenow={it.progres?.persen ?? 0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-2 overflow-hidden rounded-pil bg-muted"
                >
                  <div className="h-full bg-primary-solid transition-[width]" style={{ width: `${it.progres?.persen ?? 0}%` }} />
                </div>
              )}
              {it.keadaan === 'gagal' && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p role="alert" className="flex items-start gap-1.5 text-meta font-medium text-status-overdue-strong">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {it.galat}
                  </p>
                  {unggah.bisaUlang(it.id) && (
                    <Button variant="outline-primary" size="sm" icon={RotateCcw} onClick={() => unggah.ulang(it)}>
                      Coba lagi
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Lightbox item={lihat} src={lihat ? urlMedia(lihat) : null} alt={MEDIA_LABEL[kind]} onClose={() => setLihat(null)} />
    </fieldset>
  );
}

function keteranganProgres(p: ProgresUnggah): string {
  if (p.keadaan === 'menunggu-jaringan') return ` · ${p.persen}% · Menunggu jaringan, lanjut otomatis saat tersambung`;
  if (p.keadaan === 'mengulang') return ` · ${p.persen}% · Mencoba lagi (${p.percobaan}/3)…`;
  return ` · Mengunggah… ${p.persen}%${p.sisaDetik ? ` · sisa ± ${p.sisaDetik} detik` : ''}`;
}
