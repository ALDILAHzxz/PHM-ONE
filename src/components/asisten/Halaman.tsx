'use client';

/**
 * Halaman penuh Bheesa. Tiga kolom di desktop — riwayat, percakapan, konteks
 * jawaban — dan satu kolom di ponsel dengan riwayat serta konteks sebagai
 * lembar yang bisa dibuka (pola `Dialog` Proto, supaya perilakunya sama dengan
 * panel lain di aplikasi).
 *
 * Panel konteks tidak memanggil data sendiri: isinya diambil dari jawaban
 * terakhir. Dengan begitu tidak mungkin ada angka di panel yang berbeda dari
 * angka di jawaban.
 */
import { useEffect, useRef, useState } from 'react';
import { Clock, Info, PanelLeftClose, PanelRightClose } from 'lucide-react';
import { cn } from '@/lib/cn';
import { domainTersedia } from '@/lib/asisten/kebijakan';
import type { SessionUser } from '@/lib/types';
import { Dialog } from '../ui/Dialog';
import { Komposer } from './Komposer';
import { Percakapan } from './Percakapan';
import { Riwayat } from './Riwayat';
import { PanelKonteks } from './PanelKonteks';
import { useBheesa } from './konteks';

export function HalamanBheesa({ user, demo }: { user: SessionUser; demo: boolean }) {
  const b = useBheesa();
  const [kiri, setKiri] = useState(true);
  const [kanan, setKanan] = useState(true);
  const [sheet, setSheet] = useState<'riwayat' | 'konteks' | null>(null);
  const gulir = useRef<HTMLDivElement>(null);

  // Jawaban terbaru selalu terlihat tanpa pengguna menggulir sendiri.
  useEffect(() => {
    const el = gulir.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [b.utas, b.sibuk]);

  const terakhir = [...b.utas].reverse().find((p) => p.jawaban)?.jawaban ?? null;

  const panelRiwayat = (
    <Riwayat
      riwayat={b.riwayat}
      idAktif={b.idAktif}
      onPilih={(id) => {
        b.muatPercakapan(id);
        setSheet(null);
      }}
      onBaru={() => {
        b.baru();
        setSheet(null);
      }}
      onHapus={b.hapusRiwayat}
    />
  );
  const panelKonteks = <PanelKonteks blok={terakhir?.blok ?? []} demo={demo} />;

  return (
    <div className="flex min-h-0 gap-4">
      {/* Riwayat: kolom di desktop, lembar di ponsel. */}
      {kiri && (
        <aside className="hidden w-72 shrink-0 desktop:block" aria-label="Riwayat percakapan">
          <div className="sticky top-6 max-h-[calc(100dvh-8rem)]">{panelRiwayat}</div>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setKiri((x) => !x)}
            aria-expanded={kiri}
            className="hidden min-h-9 items-center gap-1.5 rounded-kontrol border border-border bg-card px-2.5 text-th font-semibold hover:bg-muted desktop:inline-flex"
          >
            <PanelLeftClose className={cn('size-4', !kiri && 'rotate-180')} aria-hidden />
            {kiri ? 'Tutup riwayat' : 'Buka riwayat'}
          </button>
          <button
            type="button"
            onClick={() => setSheet('riwayat')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-kontrol border border-border bg-card px-3 text-meta font-semibold hover:bg-muted desktop:hidden"
          >
            <Clock className="size-4" aria-hidden />
            Riwayat
          </button>
          <button
            type="button"
            onClick={() => setSheet('konteks')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-kontrol border border-border bg-card px-3 text-meta font-semibold hover:bg-muted desktop:hidden"
          >
            <Info className="size-4" aria-hidden />
            Konteks jawaban
          </button>
          <button
            type="button"
            onClick={() => setKanan((x) => !x)}
            aria-expanded={kanan}
            className="ml-auto hidden min-h-9 items-center gap-1.5 rounded-kontrol border border-border bg-card px-2.5 text-th font-semibold hover:bg-muted desktop:inline-flex"
          >
            <PanelRightClose className={cn('size-4', !kanan && 'rotate-180')} aria-hidden />
            {kanan ? 'Tutup panel angka' : 'Buka panel angka'}
          </button>
        </div>

        <div className="flex min-h-0 w-full max-w-[52rem] flex-1 flex-col rounded-kartu border border-border bg-card">
          <div
            ref={gulir}
            className="min-h-0 flex-1 overflow-y-auto p-3 desktop:p-4"
            style={{ maxHeight: 'calc(100dvh - 19rem)' }}
          >
            <Percakapan user={user} utas={b.utas} sibuk={b.sibuk} galat={b.galat} luring={b.luring} onChip={b.kirim} onUlangi={b.ulangi} />
          </div>
          <div className="shrink-0 border-t border-border p-3 desktop:p-4">
            <Komposer onKirim={b.kirim} onBatal={b.batal} sibuk={b.sibuk} luring={b.luring} tersedia={domainTersedia(user)} />
          </div>
        </div>
      </div>

      {kanan && (
        <aside className="hidden w-80 shrink-0 desktop:block" aria-label="Konteks jawaban">
          <div className="sticky top-6">{panelKonteks}</div>
        </aside>
      )}

      <Dialog open={sheet === 'riwayat'} onClose={() => setSheet(null)} title="Riwayat percakapan" bentuk="panel">
        {panelRiwayat}
      </Dialog>
      <Dialog open={sheet === 'konteks'} onClose={() => setSheet(null)} title="Konteks jawaban" bentuk="panel">
        {panelKonteks}
      </Dialog>
    </div>
  );
}
