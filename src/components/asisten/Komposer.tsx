'use client';

/**
 * Composer Bheesa: textarea yang tumbuh sendiri, menu perintah `/`, dan satu
 * tombol yang berganti antara "Tanya" dan "Berhenti".
 *
 * Enter mengirim, Shift+Enter membuat baris baru, dan selagi IME aktif
 * (`isComposing`) Enter tidak mengirim — tanpa penjaga itu, mengetik dengan
 * papan ketik prediktif di ponsel akan mengirim pertanyaan setengah jadi.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Square } from 'lucide-react';
import { cn } from '@/lib/cn';
import { perintahUntuk } from '@/lib/asisten/perintah';
import type { Domain } from '@/lib/asisten/kebijakan';

export function Komposer({
  onKirim,
  onBatal,
  sibuk,
  luring,
  tersedia,
  autoFocus,
}: {
  onKirim: (teks: string) => void;
  onBatal: () => void;
  sibuk: boolean;
  luring: boolean;
  tersedia: readonly Domain[];
  autoFocus?: boolean;
}) {
  const [teks, setTeks] = useState('');
  const [aktif, setAktif] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);

  const semua = useMemo(() => perintahUntuk(tersedia), [tersedia]);
  const menu = useMemo(() => {
    const m = teks.match(/^(\/[a-z]*)$/i);
    if (!m) return [];
    const q = m[1].toLowerCase();
    return semua.filter((p) => p.cmd.startsWith(q));
  }, [teks, semua]);

  useEffect(() => setAktif(0), [menu.length]);

  // Tinggi mengikuti isi, maksimal enam baris.
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 9 * 16)}px`;
  }, [teks]);

  const kosong = teks.trim().length === 0;

  const kirim = (isi = teks) => {
    const bersih = isi.trim();
    if (!bersih || sibuk || luring) return;
    onKirim(bersih);
    setTeks('');
  };

  const pilih = (cmd: string) => {
    setTeks('');
    kirim(cmd);
  };

  return (
    <div className="relative">
      {menu.length > 0 && (
        <ul
          role="listbox"
          aria-label="Perintah Bheesa"
          className="absolute bottom-full left-0 right-0 z-10 mb-2 max-h-[46vh] overflow-y-auto rounded-kartu border border-border bg-card py-1 shadow-pop"
        >
          {menu.map((p, i) => (
            <li key={p.cmd}>
              <button
                type="button"
                role="option"
                aria-selected={i === aktif}
                onMouseEnter={() => setAktif(i)}
                onClick={() => pilih(p.cmd)}
                className={cn('flex w-full min-h-11 flex-col items-start px-3 py-1.5 text-left', i === aktif && 'bg-accent')}
              >
                <span className="text-formlabel font-semibold text-primary">
                  {p.cmd} <span className="font-normal text-foreground">· {p.label}</span>
                </span>
                <span className="text-th text-muted-foreground">{p.ket}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2 rounded-kartu border-[1.5px] border-border-kuat bg-card p-2 shadow-kartu focus-within:border-primary">
        <label className="sr-only" htmlFor="bheesa-tanya">
          Pertanyaan untuk Bheesa
        </label>
        <textarea
          id="bheesa-tanya"
          ref={ta}
          rows={1}
          autoFocus={autoFocus}
          disabled={luring}
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          placeholder={luring ? 'Anda sedang offline' : 'Tanyakan di sini…'}
          aria-describedby="bheesa-bantu-ketik"
          className="max-h-36 min-h-11 w-full resize-none bg-transparent px-1 py-2 text-body text-foreground outline-none placeholder:text-muted-foreground disabled:text-muted-foreground"
          onKeyDown={(e) => {
            if (menu.length > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault();
              setAktif((a) => Math.max(0, Math.min(menu.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))));
              return;
            }
            if (menu.length > 0 && (e.key === 'Tab' || e.key === 'Enter') && !e.shiftKey) {
              e.preventDefault();
              pilih(menu[aktif].cmd);
              return;
            }
            if (menu.length > 0 && e.key === 'Escape') {
              e.preventDefault();
              // Tanpa stopPropagation, Esc ikut naik ke panel dan menutupnya —
              // padahal yang diminta pengguna hanya menutup menu perintah.
              e.stopPropagation();
              setTeks('');
              return;
            }
            // nativeEvent.isComposing: papan ketik IME/prediktif belum selesai.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              kirim();
            }
          }}
        />
        {sibuk ? (
          <button
            type="button"
            onClick={onBatal}
            title="Berhenti"
            aria-label="Berhenti menunggu jawaban"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol border border-border bg-card text-foreground hover:bg-muted"
          >
            <Square className="size-4" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => kirim()}
            disabled={kosong || luring}
            title="Tanya (Enter)"
            aria-label="Tanya Bheesa"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol bg-primary-solid text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="size-[18px]" aria-hidden />
          </button>
        )}
      </div>
      <p id="bheesa-bantu-ketik" className="mt-1 px-1 text-th text-muted-foreground">
        Enter mengirim · Shift+Enter baris baru · ketik <span className="font-semibold">/</span> untuk perintah
      </p>
    </div>
  );
}
