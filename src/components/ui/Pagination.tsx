'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';
import { useQuery } from '@/lib/client/url';
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from '@/lib/constants';
import { fmtAngka } from '@/lib/format';

function nomorHalaman(page: number, akhir: number): (number | '…')[] {
  const set = new Set([1, akhir, page - 1, page, page + 1].filter((n) => n >= 1 && n <= akhir));
  const urut = [...set].sort((a, b) => a - b);
  const hasil: (number | '…')[] = [];
  urut.forEach((n, i) => {
    if (i > 0 && n - urut[i - 1] > 1) hasil.push('…');
    hasil.push(n);
  });
  return hasil;
}

/** Paginasi (design.md §4.6). `kunci` = nama parameter URL. */
export function Pagination({ total, page, pageSize, kunci = 'page', tanpaUkuran }: {
  total: number; page: number; pageSize: number; kunci?: string; tanpaUkuran?: boolean;
}) {
  const { ubah, memuat } = useQuery();
  const ref = useRef<HTMLElement>(null);
  const idUkuran = useId();
  const akhir = Math.max(1, Math.ceil(total / pageSize));
  const gulir = useRef(false);

  // Pindah halaman menggulir ke atas DAFTAR, bukan ke atas halaman.
  useEffect(() => {
    if (!gulir.current) return;
    gulir.current = false;
    const daftar = ref.current?.parentElement?.querySelector('[data-daftar]') ?? ref.current?.parentElement;
    daftar?.scrollIntoView({ block: 'start' });
  }, [page]);

  if (total === 0) return null;
  const ke = (n: number) => {
    gulir.current = true;
    ubah({ [kunci]: n > 1 ? String(n) : null }, { tetapHalaman: kunci !== 'page' || n > 1, push: true });
  };
  const awal = (page - 1) * pageSize + 1;

  const tombol = 'inline-flex min-h-11 items-center justify-center gap-1 rounded-kontrol border border-border bg-card px-3 text-meta font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <nav ref={ref} aria-label="Paginasi" aria-busy={memuat} className="tanpa-cetak mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="order-last w-full text-center text-meta text-muted-foreground desktop:order-none desktop:w-auto">
        Menampilkan <span className="angka-rata">{fmtAngka(awal)}–{fmtAngka(Math.min(total, awal + pageSize - 1))}</span> dari{' '}
        <span className="angka-rata">{fmtAngka(total)}</span>
      </p>
      <div className="flex w-full items-center justify-between gap-1 desktop:w-auto">
        <button type="button" className={tombol} disabled={page <= 1 || memuat} onClick={() => ke(page - 1)}>
          <ChevronLeft className="size-[18px]" aria-hidden /> Sebelumnya
        </button>
        <span className="angka-rata px-2 text-meta font-semibold desktop:hidden">
          Hal {page} dari {akhir}
        </span>
        <ul className="hidden items-center gap-1 desktop:flex">
          {nomorHalaman(page, akhir).map((n, i) =>
            n === '…' ? (
              <li key={`e${i}`} className="px-1 text-muted-foreground" aria-hidden>
                …
              </li>
            ) : (
              <li key={n}>
                <button
                  type="button"
                  aria-label={`Halaman ${n}`}
                  aria-current={n === page ? 'page' : undefined}
                  disabled={memuat}
                  onClick={() => n !== page && ke(n)}
                  className={cn(
                    'angka-rata inline-flex size-11 items-center justify-center rounded-kontrol text-meta font-semibold',
                    n === page ? 'bg-primary-solid text-primary-foreground' : 'hover:bg-muted',
                  )}
                >
                  {n}
                </button>
              </li>
            ),
          )}
        </ul>
        <button type="button" className={tombol} disabled={page >= akhir || memuat} onClick={() => ke(page + 1)}>
          Berikutnya <ChevronRight className="size-[18px]" aria-hidden />
        </button>
      </div>
      {!tanpaUkuran && (
        <div className="hidden items-center gap-2 text-meta text-muted-foreground desktop:flex">
          <label htmlFor={idUkuran}>Per halaman</label>
          <select
            id={idUkuran}
            className="kontrol min-h-11 w-auto py-1.5 pr-8 text-meta font-semibold"
            value={pageSize}
            onChange={(e) => ubah({ size: Number(e.target.value) === DEFAULT_PAGE_SIZE ? null : e.target.value })}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      )}
    </nav>
  );
}
