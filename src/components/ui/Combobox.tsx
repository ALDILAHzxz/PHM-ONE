'use client';

import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

export interface OpsiCombo {
  value: string;
  label: string;
}

interface Umum {
  id: string;
  options: OpsiCombo[];
  placeholder?: string;
  kosong?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

type Props = Umum &
  ({ multi?: false; value: string; onChange: (v: string) => void } | { multi: true; value: string[]; onChange: (v: string[]) => void });

/** Combobox dengan pencarian, tunggal atau multi. Pola ARIA: combobox + listbox. */
export function Combobox(props: Props) {
  const { id, options, placeholder = 'Pilih…', kosong = 'Tidak ada hasil', disabled, invalid, describedBy } = props;
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState('');
  const [aktif, setAktif] = useState(0);
  /** Sorotan dipindah dengan panah sejak daftar dibuka: Enter boleh memilih. */
  const [panah, setPanah] = useState(false);
  const listId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Penutupan tertunda saat fokus keluar; dibatalkan bila fokus cepat kembali. */
  const tundaTutup = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pilihan = useMemo(
    () => (props.multi ? props.value : props.value ? [props.value] : []),
    [props.multi, props.value],
  );
  const kosongkan = !props.multi && Boolean(pilihan[0]) && !disabled;
  const label = (v: string) => options.find((o) => o.value === v)?.label ?? v;

  const tampil = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k ? options.filter((o) => o.label.toLowerCase().includes(k)) : options;
  }, [options, q]);

  useEffect(() => () => clearTimeout(tundaTutup.current), []);

  useEffect(() => {
    if (!buka) return;
    const luar = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener('pointerdown', luar);
    return () => document.removeEventListener('pointerdown', luar);
  }, [buka]);

  /**
   * FRM-04: bar aksi yang menempel di bawah layar HP pernah menutupi daftar
   * pilihan ini. Penanda di <html> memberi tahu bar itu untuk menyingkir
   * selama daftar terbuka; aturannya ada di app.css. Dihitung, bukan
   * disimpan per komponen, supaya beberapa combobox tidak saling menimpa.
   */
  useEffect(() => {
    if (!buka) return;
    const el = document.documentElement;
    const n = Number(el.dataset.komboBuka ?? '0') + 1;
    el.dataset.komboBuka = String(n);
    return () => {
      const sisa = Number(el.dataset.komboBuka ?? '1') - 1;
      if (sisa > 0) el.dataset.komboBuka = String(sisa);
      else delete el.dataset.komboBuka;
    };
  }, [buka]);

  useEffect(() => {
    if (buka) document.getElementById(`${listId}-${aktif}`)?.scrollIntoView({ block: 'nearest' });
  }, [aktif, buka, listId]);

  function pilih(v: string) {
    if (props.multi) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
      setQ('');
      inputRef.current?.focus();
    } else {
      props.onChange(v);
      setBuka(false);
      setQ('');
    }
  }

  /**
   * Enter tanpa kata cari dan tanpa sorotan panah = "sudah selesai di sini":
   * tutup daftar lalu pindah ke kolom isian berikutnya. Dulu Enter memilih
   * opsi teratas, sehingga di kolom multi pilihan malah bertambah atau
   * terhapus tanpa sengaja dan fokus tertahan di kolom yang sama.
   */
  function lanjut() {
    setBuka(false);
    setQ('');
    const semua = Array.from(
      document.querySelectorAll<HTMLElement>('input:not([type=hidden]):not([type=file]), select, textarea'),
    ).filter((el) => !(el as HTMLInputElement).disabled && el.getClientRects().length > 0);
    const i = semua.indexOf(inputRef.current!);
    const berikut = semua.slice(i + 1).find((el) => !ref.current?.contains(el));
    berikut?.focus();
  }

  function bukaTutup() {
    if (buka) {
      setBuka(false);
      setQ('');
    } else {
      setPanah(false);
      setAktif(0);
      setBuka(true);
      inputRef.current?.focus();
    }
  }

  function hapus(v: string) {
    if (props.multi) props.onChange(props.value.filter((x) => x !== v));
    else props.onChange('');
  }

  return (
    <div ref={ref} className="relative">
      {props.multi && pilihan.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Terpilih">
          {pilihan.map((v) => (
            <li key={v} className="inline-flex items-center rounded-pil bg-accent pl-3 text-meta font-semibold text-foreground">
              {label(v)}
              <button
                type="button"
                aria-label={`Hapus ${label(v)}`}
                disabled={disabled}
                onClick={() => hapus(v)}
                className="inline-flex size-9 items-center justify-center rounded-pil hover:text-brand-strong"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={buka}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={buka && tampil[aktif] ? `${listId}-${aktif}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          disabled={disabled}
          className={cn('kontrol min-h-12 pl-10 text-body', kosongkan ? 'pr-20' : 'pr-12')}
          placeholder={!props.multi && pilihan[0] ? label(pilihan[0]) : placeholder}
          value={buka ? q : !props.multi && pilihan[0] ? label(pilihan[0]) : ''}
          onFocus={() => {
            clearTimeout(tundaTutup.current);
            setPanah(false);
            setBuka(true);
          }}
          onClick={() => setBuka(true)}
          onBlur={(e) => {
            if (!ref.current?.contains(e.relatedTarget as Node)) tundaTutup.current = setTimeout(() => setBuka(false), 120);
          }}
          onChange={(e) => {
            setQ(e.target.value);
            setAktif(0);
            setPanah(false);
            setBuka(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setBuka(true);
              setPanah(true);
              setAktif((a) => Math.max(0, Math.min(tampil.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (tampil[aktif] && (q.trim() || (buka && panah))) {
                // Memilih yang dicari/disorot, lalu daftar menutup. Enter
                // sekali lagi (kotak cari kosong) pindah ke kolom berikutnya.
                pilih(tampil[aktif].value);
                setBuka(false);
                setPanah(false);
              } else lanjut();
            } else if (e.key === 'Escape' && buka) {
              e.preventDefault();
              e.stopPropagation();
              setBuka(false);
            } else if (e.key === 'Backspace' && !q && props.multi && pilihan.length) hapus(pilihan[pilihan.length - 1]);
          }}
        />
        {kosongkan && (
          <button
            type="button"
            aria-label="Kosongkan pilihan"
            onClick={() => hapus(pilihan[0])}
            className="absolute right-10 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-kontrol text-muted-foreground"
          >
            <X className="size-[18px]" aria-hidden />
          </button>
        )}
        {/* Panah = tombol buka/tutup. Menghadap ke atas saat daftar terbuka;
            klik lagi untuk menutup setelah selesai memilih. */}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={buka ? 'Tutup daftar pilihan' : 'Buka daftar pilihan'}
          aria-expanded={buka}
          aria-controls={listId}
          onMouseDown={(e) => e.preventDefault()}
          onClick={bukaTutup}
          className="absolute right-0.5 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-kontrol text-muted-foreground hover:text-foreground disabled:pointer-events-none"
        >
          <ChevronDown className={cn('size-[18px] transition-transform duration-200 motion-reduce:transition-none', buka && !disabled && 'rotate-180')} aria-hidden />
        </button>
      </div>
      {buka && !disabled && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable={props.multi || undefined}
          className="absolute z-nav mt-1 max-h-80 w-full min-w-[16rem] overflow-y-auto overscroll-contain rounded-kartu border border-border bg-card py-1.5 shadow-pop"
        >
          {tampil.length === 0 && <li className="px-3.5 py-3 text-body text-muted-foreground">{kosong}</li>}
          {tampil.map((o, i) => {
            const dipilih = pilihan.includes(o.value);
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={dipilih}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pilih(o.value)}
                onMouseEnter={() => setAktif(i)}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-body',
                  i === aktif && 'bg-accent',
                  dipilih && 'font-semibold text-primary',
                )}
              >
                {o.label}
                {dipilih && <Check className="size-[18px] shrink-0" aria-hidden />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
