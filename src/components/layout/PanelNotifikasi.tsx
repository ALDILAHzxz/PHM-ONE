'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, List, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { panggilAksi, type HasilAksi } from '@/lib/client/api';
import { fmtJam, fmtTanggalPendek, selisihHari } from '@/lib/format';
import type { BarisNotif } from '@/lib/data/repositories/notifications';
import { Button, ButtonLink } from '../ui/Button';
import { EmptyState, KartuGalat, SkeletonDaftar } from '../ui/Layout';
import { useToast } from '../ui/Toast';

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

const KUNCI_DIBACA = 'phm_notif_dibaca_v1';

function bacaCacheDibaca(): Record<string, string> {
  try {
    const raw = localStorage.getItem(KUNCI_DIBACA);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function tulisCacheDibaca(entri: [string, string][]) {
  try {
    const gabung = { ...bacaCacheDibaca(), ...Object.fromEntries(entri) };
    const terbatas = Object.fromEntries(Object.entries(gabung).slice(-200));
    localStorage.setItem(KUNCI_DIBACA, JSON.stringify(terbatas));
  } catch {
    /* abaikan bila storage penuh / diblokir */
  }
}

export function DaftarNotifikasi({ items, onPilih, onUbah }: { items: BarisNotif[]; onPilih?: () => void; onUbah?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  // Status baca selalu dari jawaban server (FIX-09), dipertahankan terhadap refresh antar-instance.
  const [daftar, setDaftar] = useState(items);
  const [memproses, setMemproses] = useState<string | null>(null);
  const [kabar, setKabar] = useState('');
  const sedang = useRef(false);
  const terkonfirmasi = useRef(new Map<string, string>());

  useEffect(() => {
    const cache = bacaCacheDibaca();
    setDaftar(
      items.map((n) => {
        const k = `${n.id}|${n.createdAt}`;
        const r = n.readAt ?? terkonfirmasi.current.get(k) ?? cache[k] ?? null;
        return r && !n.readAt ? { ...n, readAt: r } : n;
      }),
    );
  }, [items]);

  const adaBaru = daftar.some((n) => !n.readAt);

  function catatDibaca(dibaca: { id: string; readAt: string }[]) {
    const peta = new Map(dibaca.map((x) => [x.id, x.readAt]));
    const baru: [string, string][] = [];
    setDaftar((d) =>
      d.map((n) => {
        const r = peta.get(n.id);
        if (!r) return n;
        const k = `${n.id}|${n.createdAt}`;
        terkonfirmasi.current.set(k, r);
        baru.push([k, r]);
        return { ...n, readAt: r };
      }),
    );
    if (baru.length) tulisCacheDibaca(baru);
  }

  async function baca(id?: string) {
    // Penjaga sinkron: klik kedua di tick yang sama tidak mengirim permintaan lagi.
    if (sedang.current) return;
    sedang.current = true;
    setMemproses(id ?? 'semua');
    const h: HasilAksi<{ dibaca: { id: string; readAt: string }[]; belumDibaca: number }> =
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? { ok: false, status: 0, error: '' }
        : await panggilAksi('notifikasi.baca', { id });
    sedang.current = false;
    setMemproses(null);

    if (!h.ok) {
      const pesan = 'Gagal menandai dibaca. Periksa koneksi lalu coba lagi.';
      toast(pesan, 'galat', { label: 'Coba lagi', jalankan: () => void baca(id) });
      setKabar(pesan);
      return;
    }
    catatDibaca(h.data.dibaca);
    window.dispatchEvent(new CustomEvent('phm:notif-dibaca', { detail: { notifikasi: h.data.belumDibaca } }));
    if (!id) {
      toast('Semua notifikasi ditandai dibaca');
      setKabar('Semua notifikasi ditandai dibaca');
    }
    onUbah?.();
    if (!onUbah) router.refresh();
  }

  if (daftar.length === 0)
    return <EmptyState icon={Bell} title="Belum ada notifikasi" desc="Anda akan diberi tahu bila ada laporan untuk departemen Anda atau laporan Anda berubah status." />;

  const grup = ['Hari ini', 'Kemarin', 'Lebih lama'].map((g) => [g, daftar.filter((n) => kelompok(n.createdAt) === g)] as const).filter(([, a]) => a.length);

  return (
    <div className="space-y-4">
      <Button
        variant="outline-primary"
        size="sm"
        icon={CheckCheck}
        loading={memproses === 'semua'}
        loadingText="Memproses…"
        disabled={!adaBaru || memproses !== null}
        onClick={() => void baca()}
      >
        {adaBaru ? 'Tandai semua dibaca' : 'Tidak ada notifikasi baru'}
      </Button>
      <p aria-live="polite" className="sr-only">{kabar}</p>
      {grup.map(([g, arr]) => (
        <section key={g} aria-label={g}>
          <h3 className="mb-1 text-meta font-semibold uppercase text-muted-foreground">{g}</h3>
          <ul className="divide-y divide-border overflow-hidden rounded-kartu border border-border bg-card">
            {arr.map((n, idx) => {
              const terbaca = Boolean(n.readAt);
              const isi = (
                <>
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn('text-body transition-colors duration-300 motion-reduce:transition-none', terbaca ? 'font-normal text-muted-foreground' : 'font-bold text-foreground')}>
                      {!terbaca && (
                        <span
                          className="mr-2 inline-block size-2 rounded-pil bg-brand align-middle transition-opacity duration-300 motion-reduce:transition-none"
                          aria-hidden
                        />
                      )}
                      {n.title}
                      {!terbaca && <span className="sr-only"> (belum dibaca)</span>}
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
                <li
                  key={n.id}
                  style={{ transitionDelay: `${Math.min(idx * 40, 240)}ms` }}
                  className={cn(
                    'transition-colors duration-300 motion-reduce:transition-none',
                    !terbaca && 'bg-accent',
                  )}
                >
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="block px-4 py-3 hover:bg-muted"
                      onClick={() => {
                        if (!terbaca) {
                          void panggilAksi<{ dibaca: { id: string; readAt: string }[]; belumDibaca: number }>('notifikasi.baca', { id: n.id }).then((h) => {
                            if (h.ok) catatDibaca(h.data.dibaca);
                          });
                        }
                        onPilih?.();
                      }}
                    >
                      {isi}
                    </Link>
                  ) : (
                    <div className="px-4 py-3">
                      {isi}
                      <span className="mt-1 block text-meta italic text-muted-foreground">Detail hanya bisa dibuka oleh PIC yang ditunjuk.</span>
                      {!terbaca && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={CheckCheck}
                          className="mt-1"
                          loading={memproses === n.id}
                          disabled={memproses !== null}
                          onClick={() => void baca(n.id)}
                        >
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
