'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, List, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { panggilAksi } from '@/lib/client/api';
import { fmtJam, fmtTanggalPendek, selisihHari } from '@/lib/format';
import type { BarisNotif } from '@/lib/data/repositories/notifications';
import { Button, ButtonLink } from '../ui/Button';
import { EmptyState, KartuGalat, SkeletonDaftar } from '../ui/Layout';

export function PanelNotifikasi({ onPilih }: { onPilih: () => void }) {
  const [items, setItems] = useState<BarisNotif[] | null>(null);
  const [galat, setGalat] = useState(false);

  const muat = useCallback(async () => {
    setGalat(false);
    try {
      const r = await fetch('/api/notifikasi', { cache: 'no-store' });
      if (!r.ok) throw new Error();
      setItems(((await r.json()) as { items: BarisNotif[] }).items);
    } catch {
      setGalat(true);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  if (galat)
    return <KartuGalat title="Notifikasi gagal dimuat" desc="Periksa sambungan Anda." action={<Button variant="secondary" icon={RotateCcw} onClick={muat}>Coba lagi</Button>} />;
  if (!items) return <SkeletonDaftar baris={4} />;

  return (
    <div className="space-y-3">
      <ButtonLink href="/notifikasi" variant="secondary" size="sm" icon={List} onClick={onPilih}>
        Semua notifikasi & preferensi
      </ButtonLink>
      <DaftarNotifikasi items={items} onPilih={onPilih} onUbah={muat} />
    </div>
  );
}

function kelompok(iso: string): string {
  const s = selisihHari(iso, new Date());
  return s <= 0 ? 'Hari ini' : s === 1 ? 'Kemarin' : 'Lebih lama';
}

export function DaftarNotifikasi({ items, onPilih, onUbah }: { items: BarisNotif[]; onPilih?: () => void; onUbah?: () => void }) {
  const router = useRouter();
  const adaBaru = items.some((n) => !n.readAt);

  async function baca(id?: string) {
    await panggilAksi('notifikasi.baca', { id });
    onUbah?.();
    if (!onUbah) router.refresh();
  }

  if (items.length === 0)
    return <EmptyState icon={Bell} title="Belum ada notifikasi" desc="Anda akan diberi tahu bila ada laporan untuk departemen Anda atau laporan Anda berubah status." />;

  const grup = ['Hari ini', 'Kemarin', 'Lebih lama'].map((g) => [g, items.filter((n) => kelompok(n.createdAt) === g)] as const).filter(([, a]) => a.length);

  return (
    <div className="space-y-4">
      {adaBaru && (
        <Button variant="outline-primary" size="sm" icon={CheckCheck} onClick={() => baca()}>
          Tandai semua dibaca
        </Button>
      )}
      {grup.map(([g, arr]) => (
        <section key={g} aria-label={g}>
          <h3 className="mb-1 text-meta font-semibold uppercase text-muted-foreground">{g}</h3>
          <ul className="divide-y divide-border overflow-hidden rounded-kartu border border-border bg-card">
            {arr.map((n) => {
              const isi = (
                <>
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn('text-body', n.readAt ? 'font-medium' : 'font-bold')}>
                      {!n.readAt && <span className="mr-2 inline-block size-2 rounded-pil bg-brand align-middle" aria-hidden />}
                      {n.title}
                      {!n.readAt && <span className="sr-only"> (belum dibaca)</span>}
                    </span>
                    <span className="angka-rata shrink-0 text-meta text-muted-foreground">
                      {g === 'Lebih lama' ? fmtTanggalPendek(n.createdAt) : fmtJam(n.createdAt)}
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-meta text-foreground">{n.body}</span>
                  <span className="mt-1 block text-meta text-muted-foreground">{n.reason}</span>
                </>
              );
              return (
                <li key={n.id} className={cn(!n.readAt && 'bg-accent')}>
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="block px-4 py-3 hover:bg-muted"
                      onClick={() => {
                        if (!n.readAt) void panggilAksi('notifikasi.baca', { id: n.id });
                        onPilih?.();
                      }}
                    >
                      {isi}
                    </Link>
                  ) : (
                    <div className="px-4 py-3">
                      {isi}
                      <span className="mt-1 block text-meta italic text-muted-foreground">Detail hanya bisa dibuka oleh PIC yang ditunjuk.</span>
                      {!n.readAt && (
                        <Button variant="ghost" size="sm" icon={CheckCheck} className="mt-1" onClick={() => baca(n.id)}>
                          Tandai dibaca
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
