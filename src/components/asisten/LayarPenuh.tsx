'use client';

/**
 * Bheesa mode layar penuh (REV-F2, F4, F5).
 *
 * Seluruh layar menjadi Bheesa: tanpa sidebar PHM-ONE dan tanpa header merah.
 * Susunannya mengikuti pola asisten AI pada umumnya — riwayat di kiri (bisa
 * disembunyikan), percakapan di tengah, konteks jawaban di kanan.
 *
 * Bar input dipaku di bawah kolom tengah (REV-F1): area pesan punya gulirannya
 * sendiri, sehingga jawaban tidak pernah terlihat menyelinap di balik bar.
 */
import { useEffect, useRef, useState } from 'react';
import { Clock, Info, PanelLeftOpen, PanelRightOpen, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { domainTersedia } from '@/lib/asisten/kebijakan';
import type { SessionUser } from '@/lib/types';
import { TombolTema } from '../layout/TombolTema';
import { PhmLogo } from '../brand/PhmLogo';
import { Dialog } from '../ui/Dialog';
import { Komposer } from './Komposer';
import { Percakapan } from './Percakapan';
import { Riwayat } from './Riwayat';
import { PanelKonteks } from './PanelKonteks';
import { useBheesa } from './konteks';

export function BheesaLayarPenuh({
  user,
  demo,
  onKeluar,
}: {
  user: SessionUser;
  demo: boolean;
  onKeluar: () => void;
}) {
  const b = useBheesa();
  const [kiri, setKiri] = useState(true);
  const [kanan, setKanan] = useState(true);
  const [sheet, setSheet] = useState<'riwayat' | 'konteks' | null>(null);
  const gulir = useRef<HTMLDivElement>(null);

  const terakhir = [...b.utas].reverse().find((p) => p.jawaban)?.jawaban ?? null;

  // Gulir otomatis diurus <Percakapan> (satu aturan untuk panel, halaman, dan layar penuh).

  // Esc keluar dari mode penuh.
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKeluar();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onKeluar]);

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

  return (
    <div className="fixed inset-0 z-drawer flex flex-col bg-background">
      {/* ---------- Bar atas ---------- */}
      {/*
        Kiri: identitas Bheesa saja. Kanan: [mode terang/gelap] [X]. Tombol X
        menggantikan tautan "Kembali" yang panjang; tombol buka/tutup panel
        tidak lagi di sini, melainkan di dalam panelnya masing-masing.
      */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3">
        {/*
          Logo dan nama duduk di tengah kolom "Riwayat chat" di sebelah kiri,
          bukan menempel di pojok. Kolom itu `w-72` (18rem) dan header ini
          berpadding `px-3`, jadi lebar 16,5rem membuat titik tengah keduanya
          sama-sama jatuh di 9rem. Di ponsel kolomnya tidak ada, jadi tetap kiri.
        */}
        <span className="flex min-w-0 items-center gap-2 desktop:w-[16.5rem] desktop:justify-center">
          <PhmLogo className="size-8" tile />
          <span className="text-h3 font-bold">Bheesa</span>
        </span>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setSheet('riwayat')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-kontrol border border-border px-3 text-meta font-semibold hover:bg-muted desktop:hidden"
          >
            <Clock className="size-4" aria-hidden />
            Riwayat
          </button>
          <button
            type="button"
            onClick={() => setSheet('konteks')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-kontrol border border-border px-3 text-meta font-semibold hover:bg-muted desktop:hidden"
          >
            <Info className="size-4" aria-hidden />
            Konteks
          </button>

          <TombolTema className="text-muted-foreground hover:bg-muted" />
          <button
            type="button"
            onClick={onKeluar}
            title="Kembali ke PHM-ONE"
            aria-label="Kembali ke PHM-ONE"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </header>

      {/* ---------- Tiga kolom ---------- */}
      <div className="flex min-h-0 flex-1">
        {kiri ? (
          <aside
            className="hidden w-72 shrink-0 flex-col overflow-hidden border-r border-border p-3 desktop:flex"
            aria-label="Riwayat percakapan"
          >
            <JudulPanel judul="Riwayat chat" onTutup={() => setKiri(false)} />
            <div className="min-h-0 flex-1 overflow-y-auto">{panelRiwayat}</div>
          </aside>
        ) : (
          <Rel sisi="kiri" label="Tampilkan riwayat chat" icon={PanelLeftOpen} onBuka={() => setKiri(true)} />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Area pesan: satu-satunya yang bergulir. */}
          <div ref={gulir} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            <div className="mx-auto w-full max-w-[52rem]">
              <Percakapan
                user={user}
                utas={b.utas}
                sibuk={b.sibuk}
                galat={b.galat}
                sesiHabis={b.sesiHabis}
                luring={b.luring}
                onChip={b.kirim}
                onUlangi={b.ulangi}
              />
            </div>
          </div>

          {/* Bar input dipaku: tidak mengambang di atas pesan. */}
          <div className="shrink-0 border-t border-border bg-card px-4 py-3 aman-bawah">
            <div className="mx-auto w-full max-w-[52rem]">
              <Komposer
                onKirim={b.kirim}
                onBatal={b.batal}
                sibuk={b.sibuk}
                luring={b.luring}
                tersedia={domainTersedia(user)}
              />
            </div>
          </div>
        </div>

        {kanan ? (
          <aside
            className="hidden w-80 shrink-0 flex-col overflow-hidden border-l border-border p-3 desktop:flex"
            aria-label="Konteks jawaban"
          >
            <JudulPanel judul="Konteks jawaban" onTutup={() => setKanan(false)} />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <PanelKonteks blok={terakhir?.blok ?? []} demo={demo} judulTersembunyi />
            </div>
          </aside>
        ) : (
          <Rel sisi="kanan" label="Tampilkan konteks jawaban" icon={PanelRightOpen} onBuka={() => setKanan(true)} />
        )}
      </div>

      <Dialog open={sheet === 'riwayat'} onClose={() => setSheet(null)} title="Riwayat percakapan" bentuk="panel">
        {panelRiwayat}
      </Dialog>
      <Dialog open={sheet === 'konteks'} onClose={() => setSheet(null)} title="Konteks jawaban" bentuk="panel">
        <PanelKonteks blok={terakhir?.blok ?? []} demo={demo} />
      </Dialog>
    </div>
  );
}

/** Judul panel + tombol tutup kecil di sampingnya (bukan lagi di bar atas). */
function JudulPanel({ judul, onTutup }: { judul: string; onTutup: () => void }) {
  return (
    <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
      <h2 className="text-formlabel font-semibold">{judul}</h2>
      <button
        type="button"
        onClick={onTutup}
        title={`Sembunyikan ${judul.toLowerCase()}`}
        aria-label={`Sembunyikan ${judul.toLowerCase()}`}
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-kontrol text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Rel tipis di tepi layar saat panel tertutup: satu ikon untuk membukanya lagi. */
function Rel({
  sisi,
  label,
  icon: Icon,
  onBuka,
}: {
  sisi: 'kiri' | 'kanan';
  label: string;
  icon: LucideIcon;
  onBuka: () => void;
}) {
  return (
    <div
      className={cn(
        'hidden w-10 shrink-0 justify-center bg-card py-3 desktop:flex',
        sisi === 'kiri' ? 'border-r border-border' : 'border-l border-border',
      )}
    >
      <button
        type="button"
        onClick={onBuka}
        title={label}
        aria-label={label}
        className="inline-flex size-8 items-center justify-center rounded-kontrol text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Icon className="size-[18px]" aria-hidden />
      </button>
    </div>
  );
}
