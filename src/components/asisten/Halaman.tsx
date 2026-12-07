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
import { useState } from 'react';
import Link from 'next/link';
import { Clock, Info, PanelLeftClose, PanelRightClose } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtJam, fmtTanggal } from '@/lib/format';
import { domainTersedia } from '@/lib/asisten/kebijakan';
import type { Blok } from '@/lib/asisten/jawaban';
import type { SessionUser } from '@/lib/types';
import { Badge } from '../ui/Badge';
import { Dialog } from '../ui/Dialog';
import { Komposer } from './Komposer';
import { Percakapan } from './Percakapan';
import { Riwayat } from './Riwayat';
import { useBheesa } from './konteks';

export function HalamanBheesa({ user, demo }: { user: SessionUser; demo: boolean }) {
  const b = useBheesa();
  const [kiri, setKiri] = useState(true);
  const [kanan, setKanan] = useState(true);
  const [sheet, setSheet] = useState<'riwayat' | 'konteks' | null>(null);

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
  const panelKonteks = <Konteks blok={terakhir?.blok ?? []} demo={demo} />;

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

        <div className="min-w-0 flex-1 max-w-[52rem]">
          <Percakapan user={user} utas={b.utas} sibuk={b.sibuk} galat={b.galat} luring={b.luring} onChip={b.kirim} />
          <div className="sticky bottom-[calc(var(--h-bottomnav)+1rem+env(safe-area-inset-bottom))] mt-4 bg-background pb-2 desktop:bottom-4">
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

/** Ringkasan sumber, periode dan record dari jawaban terakhir. */
function Konteks({ blok, demo }: { blok: Blok[]; demo: boolean }) {
  const sumber = blok.find((b) => b.type === 'sumber');
  const filter = blok.find((b) => b.type === 'filter');
  const kpi = blok.find((b) => b.type === 'kpi');
  const item = blok.find((b) => b.type === 'item');

  if (!sumber)
    return (
      <div className="kartu">
        <p className="text-formlabel font-semibold">Konteks jawaban</p>
        <p className="mt-1 text-meta text-muted-foreground">
          Belum ada jawaban. Setelah Anda bertanya, di sini akan tampil periode, lingkup, sumber, waktu pengambilan data, dan
          record yang ditautkan.
        </p>
        {demo && (
          <p className="mt-2">
            <Badge nada="progress">DEMO</Badge>
          </p>
        )}
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="kartu">
        <p className="text-formlabel font-semibold">Sumber angka</p>
        <dl className="mt-1.5 space-y-1 text-th">
          <Baris k="Sumber" v={sumber.sumber} />
          <Baris k="Periode" v={`${fmtTanggal(sumber.periode.from)} – ${fmtTanggal(sumber.periode.to)} (${sumber.periode.label})`} />
          <Baris k="Lingkup" v={sumber.lingkup} />
          <Baris k="Diambil" v={`${fmtTanggal(sumber.diambil)}, ${fmtJam(sumber.diambil)} WIB`} />
          <Baris k="Mode data" v={sumber.demo ? 'DEMO — seluruh data fiktif' : 'Produksi'} />
        </dl>
      </div>

      {filter && filter.chips.length > 0 && (
        <div className="kartu">
          <p className="text-formlabel font-semibold">Filter aktif</p>
          <ul className="mt-1.5 space-y-1 text-th">
            {filter.chips.map((c) => (
              <li key={`${c.label}-${c.nilai}`}>
                <span className="font-semibold text-muted-foreground">{c.label}:</span> {c.nilai}
              </li>
            ))}
          </ul>
        </div>
      )}

      {kpi && (
        <div className="kartu">
          <p className="text-formlabel font-semibold">Angka kunci</p>
          <ul className="mt-1.5 space-y-1 text-th">
            {kpi.kartu.map((k) => (
              <li key={k.label} className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">{k.label}</span>
                <span className="angka-rata font-semibold">{k.nilai}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {item && (
        <div className="kartu">
          <p className="text-formlabel font-semibold">Item teratas</p>
          <ul className="mt-1.5 space-y-1 text-th">
            {item.grup
              .flatMap((g) => g.items)
              .slice(0, 6)
              .map((it) => (
                <li key={it.id}>
                  {it.href ? (
                    <Link href={it.href} className="font-semibold text-primary underline underline-offset-2">
                      {it.id}
                    </Link>
                  ) : (
                    <span className="font-semibold">{it.id}</span>
                  )}{' '}
                  <span className="text-muted-foreground">{it.judul}</span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {sumber.metrik.length > 0 && (
        <div className="kartu">
          <p className="text-formlabel font-semibold">Definisi metrik</p>
          {sumber.metrik.map((m) => (
            <p key={m.nama} className="mt-1.5 text-th">
              <span className="font-semibold">{m.nama}</span> <span className="text-muted-foreground">(versi {m.versi})</span>
              <br />
              <span className="text-muted-foreground">{m.rumus}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

const Baris = ({ k, v }: { k: string; v: string }) => (
  <div className="flex gap-2">
    <dt className="w-20 shrink-0 text-muted-foreground">{k}</dt>
    <dd className="min-w-0 flex-1 break-words">{v}</dd>
  </div>
);
