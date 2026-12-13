'use client';

import { CalendarDays, Check, CircleAlert, ListFilter, RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useQuery } from '@/lib/client/url';
import { fmtAngka, fmtBulan, fmtTanggal } from '@/lib/format';
import { galatRentang, PRESET_PERIODE } from '@/lib/report/query';
import { ChipTerkunci } from './Badge';
import { Button, IconButton } from './Button';
import { Combobox, type OpsiCombo } from './Combobox';
import { Dialog } from './Dialog';
import { isPriority, TandaPrioritas } from './PriorityBadge';

export interface FilterDef {
  key: string;
  label: string;
  options: OpsiCombo[];
  multi?: boolean;
  /** Pilihan panjang memakai combobox, sisanya tombol pil. */
  panjang?: boolean;
}

interface Props {
  placeholder?: string;
  /** Sembunyikan kolom cari (mis. MPR). */
  tanpaCari?: boolean;
  filters?: FilterDef[];
  terkunci?: string[];
  total?: number;
  satuan?: string;
  periode?: boolean;
  urut?: readonly OpsiCombo[];
  anak?: ReactNode;
  /**
   * REV-D2 & REV-E1: kontrol yang harus SEJAJAR dengan tombol Filter, bukan
   * di baris baru di bawahnya (pemilih bulan di MPR, toggle Mingguan/Bulanan
   * di Analysis). Ditempatkan rata kanan pada baris yang sama.
   */
  aksiKanan?: ReactNode;
  /**
   * Revisi tahap 2 (7): bila pilihan sebuah filter TEPAT sama dengan `nilai`,
   * tampilkan satu chip `teks` (dihapus sekaligus), bukan satu chip per nilai.
   */
  chipGabung?: { key: string; nilai: readonly string[]; teks: string }[];
}

const KUNCI_PERIODE = ['periode', 'dari', 'sampai'];

function labelPeriode(p: string, dari: string, sampai: string): string | null {
  const preset = PRESET_PERIODE.find((x) => x.value === p);
  if (preset) return preset.label;
  if (/^\d{4}-\d{2}$/.test(p)) return fmtBulan(p);
  if (p === 'rentang') return dari || sampai ? `${dari ? fmtTanggal(dari) : 'Awal'} – ${sampai ? fmtTanggal(sampai) : 'sekarang'}` : 'Rentang khusus';
  return null;
}

/** Bilah cari & filter (design.md §4.2). Semua nilai hidup di URL. */
export function SearchFilterBar({ placeholder, tanpaCari, filters = [], terkunci = [], total, satuan = 'hasil', periode, urut, anak, aksiKanan, chipGabung = [] }: Props) {
  const { params, ubah, memuat } = useQuery();
  const [buka, setBuka] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const idCari = useId();
  const idPanel = useId();

  const nilai = (k: string) => params.get(k) ?? '';
  const pilihan = (k: string) => nilai(k).split(',').filter(Boolean);
  const lp = labelPeriode(nilai('periode'), nilai('dari'), nilai('sampai'));

  const chips: { key: string; teks: string; hapus: () => void }[] = [];
  const sama = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((x) => b.some((y) => y.toLowerCase() === x.toLowerCase()));
  for (const f of filters) {
    const gabung = chipGabung.find((g) => g.key === f.key && sama(g.nilai, pilihan(f.key)));
    if (gabung) {
      chips.push({ key: `${f.key}-gabung`, teks: gabung.teks, hapus: () => ubah({ [f.key]: null }) });
      continue;
    }
    for (const v of pilihan(f.key)) {
      const o = f.options.find((x) => x.value.toLowerCase() === v.toLowerCase());
      if (!o) continue;
      chips.push({
        key: `${f.key}-${v}`,
        teks: `${f.label}: ${o.label}`,
        hapus: () => ubah({ [f.key]: pilihan(f.key).filter((x) => x !== v).join(',') || null }),
      });
    }
  }
  const jumlahFilter = chips.length;
  if (lp && periode) chips.unshift({ key: 'periode', teks: `Periode: ${lp}`, hapus: () => ubah({ periode: null, dari: null, sampai: null }) });

  const adaAktif = chips.length > 0 || Boolean(nilai('q'));
  const reset = () => ubah({ q: null, ...Object.fromEntries([...filters.map((f) => f.key), ...KUNCI_PERIODE].map((k) => [k, null])) });

  useEffect(() => {
    if (!buka) return;
    const luar = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!popRef.current?.contains(t) && !t.closest?.('dialog')) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setBuka(false);
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', luar);
      document.removeEventListener('keydown', esc);
    };
  }, [buka]);

  const isiFilter = (
    <div className="grid gap-4 desktop:grid-cols-2">
      {filters.map((f) => (
        <BidangFilter key={f.key} f={f} pilihan={pilihan(f.key)} ubah={(v) => ubah({ [f.key]: v.join(',') || null })} />
      ))}
    </div>
  );

  const ringkasTotal = total === undefined ? null : `${fmtAngka(total)} ${satuan}`;

  return (
    <section aria-label="Cari dan filter" className="tanpa-cetak kartu mb-4 space-y-3 p-3 desktop:p-4" data-tour="cari-filter">
      <div className="flex flex-wrap items-center gap-2">
        {!tanpaCari && <KolomCari id={idCari} nilai={nilai('q')} placeholder={placeholder ?? 'Cari…'} onCari={(q) => ubah({ q: q || null })} />}
        {filters.length > 0 && (
          <div ref={popRef} className={cn('relative', tanpaCari && !aksiKanan && 'flex-1 desktop:flex-none')}>
            <Button
              variant="outline-primary"
              icon={ListFilter}
              className="min-h-12 px-3 sm:px-4"
              full={tanpaCari && !aksiKanan}
              aria-expanded={buka}
              aria-controls={idPanel}
              onClick={() => setBuka((b) => !b)}
            >
              Filter{jumlahFilter > 0 ? ` (${jumlahFilter})` : ''}
            </Button>
            <div
              id={idPanel}
              role="group"
              aria-label="Filter"
              className={cn(
                'absolute right-0 top-full z-nav mt-2 hidden w-[46rem] max-w-[85vw] rounded-kartu border border-border bg-card p-5 shadow-pop',
                tanpaCari && 'desktop:left-0 desktop:right-auto',
                buka && 'desktop:block',
              )}
            >
              {buka && isiFilter}
              <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
                <Button variant="secondary" size="sm" icon={RotateCcw} onClick={reset} disabled={!adaAktif}>
                  Reset
                </Button>
                <Button size="sm" icon={Check} onClick={() => setBuka(false)}>
                  Terapkan{ringkasTotal ? ` (${ringkasTotal})` : ''}
                </Button>
              </div>
            </div>
          </div>
        )}
        {aksiKanan && <div className="ms-auto flex flex-wrap items-center gap-2">{aksiKanan}</div>}
      </div>

      <SheetFilter open={buka} onClose={() => setBuka(false)} total={ringkasTotal} reset={reset} memuat={memuat}>
        {isiFilter}
      </SheetFilter>

      {(periode || urut) && (
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          {periode && <KontrolPeriode nilai={nilai} ubah={ubah} />}
          {urut && (
            <label className="flex items-center gap-2 text-meta font-semibold text-muted-foreground">
              Urutkan
              <select
                className="kontrol min-h-11 w-auto py-1.5 pr-8 text-meta font-semibold"
                value={nilai('urut') || urut[0].value}
                onChange={(e) => ubah({ urut: e.target.value === urut[0].value ? null : e.target.value })}
              >
                {urut.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {anak}

      {(adaAktif || terkunci.length > 0) && (
        <div className="tanpa-gulir -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-0.5 desktop:flex-wrap desktop:overflow-visible">
          {terkunci.map((t) => (
            <ChipTerkunci key={t}>{t}</ChipTerkunci>
          ))}
          {chips.map((c) => (
            <span key={c.key} className="inline-flex shrink-0 items-center whitespace-nowrap rounded-pil bg-accent pl-3 text-meta font-semibold text-foreground">
              {c.teks}
              <button
                type="button"
                aria-label={`Hapus filter ${c.teks}`}
                onClick={c.hapus}
                className="inline-flex size-11 items-center justify-center rounded-pil hover:text-brand-strong desktop:size-9"
              >
                <X className="size-4" aria-hidden />
              </button>
            </span>
          ))}
          {adaAktif && (
            <Button variant="ghost" size="sm" icon={RotateCcw} className="shrink-0 whitespace-nowrap" onClick={reset}>
              Reset semua
            </Button>
          )}
        </div>
      )}

      <p aria-live="polite" className={cn('text-meta text-muted-foreground', ringkasTotal === null && 'sr-only')}>
        {memuat ? 'Memuat…' : ringkasTotal ? `${ringkasTotal} ditemukan` : ''}
      </p>
    </section>
  );
}

function KolomCari({ id, nilai, placeholder, onCari }: { id: string; nilai: string; placeholder: string; onCari: (q: string) => void }) {
  const [teks, setTeks] = useState(nilai);
  const terkirim = useRef(nilai);
  const cari = useRef(onCari);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    cari.current = onCari;
  });

  // URL berubah dari luar (Reset, tombol back): ikuti.
  useEffect(() => {
    if (nilai !== terkirim.current) {
      terkirim.current = nilai;
      setTeks(nilai);
    }
  }, [nilai]);

  useEffect(() => {
    const t = teks.trim();
    if (t === terkirim.current) return;
    const h = setTimeout(() => {
      terkirim.current = t;
      cari.current(t);
    }, 300);
    return () => clearTimeout(h);
  }, [teks]);

  /**
   * Tanpa menunggu debounce. Dipakai tombol kosongkan, tombol "cari" di papan
   * tombol HP, dan Escape: ketiganya tindakan yang disengaja, jadi menunggu
   * 300 ms hanya membuat layar terasa tidak menanggapi.
   */
  const kirimSekarang = (q: string) => {
    setTeks(q);
    terkirim.current = q;
    cari.current(q);
  };

  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        ref={input}
        id={id}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        className="kontrol h-12 text-ellipsis pl-11 pr-12"
        placeholder={placeholder}
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            kirimSekarang(teks.trim());
          } else if (e.key === 'Escape' && teks) {
            // Jangan sampai ikut menutup popover filter: ini membersihkan kolom.
            e.preventDefault();
            e.stopPropagation();
            kirimSekarang('');
          }
        }}
      />
      {teks && (
        <IconButton
          icon={X}
          label="Kosongkan pencarian"
          className="absolute right-0.5 top-1/2 -translate-y-1/2"
          // Tombolnya hilang setelah ditekan; tanpa ini fokus jatuh ke <body>
          // dan pengguna papan tombol kehilangan tempatnya.
          onClick={() => {
            kirimSekarang('');
            input.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function BidangFilter({ f, pilihan, ubah }: { f: FilterDef; pilihan: string[]; ubah: (v: string[]) => void }) {
  const id = useId();
  if (f.panjang)
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-formlabel font-semibold">
          {f.label}
        </label>
        {f.multi ? (
          <Combobox id={id} multi options={f.options} value={pilihan} onChange={ubah} placeholder={`Cari ${f.label.toLowerCase()}…`} />
        ) : (
          <Combobox id={id} options={f.options} value={pilihan[0] ?? ''} onChange={(v) => ubah(v ? [v] : [])} placeholder={`Cari ${f.label.toLowerCase()}…`} />
        )}
      </div>
    );
  return (
    <fieldset>
      <legend className="mb-1.5 text-formlabel font-semibold">{f.label}</legend>
      <div className="flex flex-wrap gap-2">
        {f.options.map((o) => {
          const on = pilihan.some((p) => p.toLowerCase() === o.value.toLowerCase());
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() =>
                ubah(
                  on
                    ? pilihan.filter((p) => p.toLowerCase() !== o.value.toLowerCase())
                    : f.multi
                      ? [...pilihan, o.value]
                      : [o.value],
                )
              }
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-pil border px-3 text-meta font-semibold',
                on ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              {on && <Check className="size-4" aria-hidden />}
              {/* Prioritas terbaca juga dari ikonnya, sama dengan badge di daftar. */}
              {f.key === 'priority' && isPriority(o.value) && <TandaPrioritas priority={o.value} />}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Bottom sheet filter; hanya dibuka di bawah 1024px. */
function SheetFilter({ open, onClose, total, reset, memuat, children }: {
  open: boolean; onClose: () => void; total: string | null; reset: () => void; memuat: boolean; children: ReactNode;
}) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(max-width: 1023px)');
    const set = () => setMobile(m.matches);
    set();
    m.addEventListener('change', set);
    return () => m.removeEventListener('change', set);
  }, []);
  return (
    <Dialog
      open={open && mobile}
      onClose={onClose}
      title="Filter"
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button variant="secondary" size="lg" icon={RotateCcw} onClick={reset}>
            Reset
          </Button>
          <Button size="lg" icon={Check} onClick={onClose} loading={memuat} loadingText="Menghitung…">
            Terapkan{total ? ` (${total})` : ''}
          </Button>
        </div>
      }
    >
      <div className="min-h-[50dvh] pb-48">{children}</div>
    </Dialog>
  );
}

/** SATU-SATUNYA kontrol tanggal pada halaman (DASH-04). */
function KontrolPeriode({ nilai, ubah }: { nilai: (k: string) => string; ubah: (p: Record<string, string | null>) => void }) {
  const p = nilai('periode');
  const [rentang, setRentang] = useState(p === 'rentang');
  // Revisi tahap 2 (10): isian disimpan dulu di sini dan baru diterapkan ke URL
  // bila sah. Rentang terbalik menampilkan galat dan TIDAK mengubah filter.
  const urlDari = nilai('dari');
  const urlSampai = nilai('sampai');
  const [dari, setDari] = useState(urlDari);
  const [sampai, setSampai] = useState(urlSampai);
  useEffect(() => {
    setDari(urlDari);
    setSampai(urlSampai);
  }, [urlDari, urlSampai]);
  const galat = galatRentang(dari, sampai);
  const idGalat = useId();
  function isi(d: string, s: string) {
    setDari(d);
    setSampai(s);
    if (galatRentang(d, s)) return;
    ubah({ periode: 'rentang', dari: d || null, sampai: s || null });
  }
  const pil = (aktif: boolean) =>
    cn(
      'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pil border px-3 text-meta font-semibold desktop:min-h-9',
      aktif ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-foreground hover:bg-muted',
    );
  return (
    <div className="min-w-0 max-w-full" role="group" aria-label="Periode">
      <div className="tanpa-gulir flex items-center gap-2 overflow-x-auto py-0.5">
        <span className="shrink-0 text-meta font-semibold text-muted-foreground">Periode</span>
        <button type="button" aria-pressed={!p && !rentang} className={pil(!p && !rentang)} onClick={() => { setRentang(false); ubah({ periode: null, dari: null, sampai: null }); }}>
          Semua
        </button>
        {PRESET_PERIODE.map((x) => (
          <button
            key={x.value}
            type="button"
            aria-pressed={p === x.value}
            className={pil(p === x.value)}
            onClick={() => {
              setRentang(false);
              ubah({ periode: x.value, dari: null, sampai: null });
            }}
          >
            {x.label}
          </button>
        ))}
        <button type="button" aria-expanded={rentang} aria-pressed={p === 'rentang'} className={pil(p === 'rentang' || rentang)} onClick={() => setRentang((r) => !r)}>
          <CalendarDays className="size-4" aria-hidden />
          Pilih rentang
        </button>
      </div>
      {rentang && (
        <div className="mt-2 max-w-md">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-meta font-semibold text-muted-foreground">
              Dari
              <input
                type="date"
                className={cn('kontrol mt-1', galat && 'border-status-overdue-strong')}
                value={dari}
                max={sampai || undefined}
                aria-invalid={galat ? true : undefined}
                aria-describedby={galat ? idGalat : undefined}
                onChange={(e) => isi(e.target.value, sampai)}
              />
            </label>
            <label className="text-meta font-semibold text-muted-foreground">
              Sampai
              <input
                type="date"
                className={cn('kontrol mt-1', galat && 'border-status-overdue-strong')}
                value={sampai}
                min={dari || undefined}
                aria-invalid={galat ? true : undefined}
                aria-describedby={galat ? idGalat : undefined}
                onChange={(e) => isi(dari, e.target.value)}
              />
            </label>
          </div>
          {galat && (
            <p id={idGalat} role="alert" className="mt-1.5 flex items-start gap-1.5 text-meta font-medium text-status-overdue-strong">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {galat}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
