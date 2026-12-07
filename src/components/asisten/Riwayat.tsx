'use client';

/**
 * Riwayat percakapan **dalam tab ini**. Labelnya ditulis apa adanya: Fase 1
 * belum menyimpan riwayat di server, karena retensi dan hak hapusnya belum
 * ditetapkan pemilik data (`docs/discovery/PLAN.md`).
 */
import { useMemo, useState } from 'react';
import { MessageSquarePlus, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtJam, fmtTanggal, ymd } from '@/lib/format';
import type { Percakapan } from './konteks';

const kelompokkan = (arr: Percakapan[], hariIni: string) => {
  const kemarin = ymd(new Date(Date.parse(`${hariIni}T00:00:00Z`) - 86_400_000));
  const grup: { label: string; isi: Percakapan[] }[] = [
    { label: 'Hari ini', isi: [] },
    { label: 'Kemarin', isi: [] },
    { label: 'Lebih lama', isi: [] },
  ];
  for (const c of arr) {
    const t = ymd(c.pada);
    if (t === hariIni) grup[0].isi.push(c);
    else if (t === kemarin) grup[1].isi.push(c);
    else grup[2].isi.push(c);
  }
  return grup.filter((g) => g.isi.length > 0);
};

export function Riwayat({
  riwayat,
  idAktif,
  onPilih,
  onBaru,
  onHapus,
}: {
  riwayat: Percakapan[];
  idAktif: string | null;
  onPilih: (id: string) => void;
  onBaru: () => void;
  onHapus: () => void;
}) {
  const [q, setQ] = useState('');
  const hariIni = ymd(new Date());
  const hasil = useMemo(() => {
    const cari = q.trim().toLowerCase();
    return cari ? riwayat.filter((c) => c.judul.toLowerCase().includes(cari)) : riwayat;
  }, [q, riwayat]);
  const grup = kelompokkan(hasil, hariIni);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <button
        type="button"
        onClick={onBaru}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-kontrol border-[1.5px] border-primary bg-card px-3 text-formlabel font-semibold text-primary hover:bg-accent"
      >
        <MessageSquarePlus className="size-[18px]" aria-hidden />
        Percakapan baru
      </button>

      {riwayat.length > 2 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari riwayat"
            aria-label="Cari riwayat percakapan"
            className="kontrol pl-9"
          />
        </div>
      )}

      <p className="text-th font-semibold uppercase tracking-wide text-muted-foreground">Riwayat tab ini</p>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {grup.length === 0 ? (
          <p className="text-meta text-muted-foreground">
            {riwayat.length === 0
              ? 'Belum ada percakapan. Ketik pertanyaan atau pilih saran di bawah.'
              : 'Tidak ada riwayat yang cocok dengan pencarian itu.'}
          </p>
        ) : (
          grup.map((g) => (
            <section key={g.label} className="mb-2">
              <p className="px-1 py-1 text-th text-muted-foreground">{g.label}</p>
              <ul className="space-y-0.5">
                {g.isi.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onPilih(c.id)}
                      aria-current={c.id === idAktif ? 'true' : undefined}
                      className={cn(
                        'flex w-full min-h-11 flex-col items-start rounded-kontrol px-2 py-1.5 text-left hover:bg-accent',
                        c.id === idAktif && 'bg-accent font-semibold',
                      )}
                    >
                      <span className="line-clamp-2 text-meta">{c.judul}</span>
                      <span className="text-th text-muted-foreground">
                        {fmtTanggal(c.pada)}, {fmtJam(c.pada)} WIB · {c.utas.length} pertanyaan
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      {riwayat.length > 0 && (
        <button
          type="button"
          onClick={onHapus}
          className="inline-flex min-h-11 items-center gap-2 rounded-kontrol px-2 text-meta font-semibold text-brand-strong hover:bg-brand-soft"
        >
          <Trash2 className="size-4" aria-hidden />
          Hapus riwayat tab ini
        </button>
      )}
    </div>
  );
}
