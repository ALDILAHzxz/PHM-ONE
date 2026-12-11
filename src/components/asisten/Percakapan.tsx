'use client';

/**
 * Utas percakapan: sambutan, gelembung pertanyaan, jawaban terstruktur, dan
 * kondisi memuat / galat / luring.
 *
 * Jawaban baru diumumkan lewat `aria-live="polite"` supaya pengguna pembaca
 * layar tahu ada isi baru tanpa harus menjelajah ulang.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, RotateCcw, WifiOff } from 'lucide-react';
import { AvatarBheesa } from './AvatarBheesa';
import { fmtJam, namaSapaan } from '@/lib/format';
import { domainTersedia, LABEL_DOMAIN } from '@/lib/asisten/kebijakan';
import type { Putaran } from '@/lib/asisten/jawaban';
import type { SessionUser } from '@/lib/types';
import { chipSambutan } from '@/lib/asisten/chip';
import { Chip, DaftarBlok, SibukChip, type KirimChip } from './Balok';

const TAHAP = ['Memahami pertanyaan…', 'Memeriksa izin akses…', 'Membaca data Proto…', 'Menghitung…', 'Menyusun jawaban…'];

export function Percakapan({
  user,
  utas,
  sibuk,
  galat,
  sesiHabis = false,
  luring,
  onChip,
  onUlangi,
  ringkas,
}: {
  user: SessionUser;
  utas: Putaran[];
  sibuk: boolean;
  galat: string | null;
  sesiHabis?: boolean;
  luring: boolean;
  onChip: KirimChip;
  onUlangi: () => void;
  /** Panel sempit: sambutan ditulis lebih pendek. */
  ringkas?: boolean;
}) {
  const bawah = useRef<HTMLDivElement>(null);
  const putaranAkhir = useRef<HTMLElement>(null);
  const nJawab = utas.filter((p) => p.jawaban).length;
  const lalu = useRef(nJawab);

  /*
   * Gulir otomatis. Saat bertanya atau menunggu: ke dasar, supaya gelembung
   * dan indikator mengetik terlihat. Saat jawaban tiba: ke AWAL putaran itu
   * (pertanyaan + baris pertama jawaban). Dulu selalu ke dasar, sehingga pada
   * jawaban panjang yang terlihat hanya sumber dan chip lanjutan, dan pengguna
   * tidak melihat jawabannya muncul.
   */
  useEffect(() => {
    const jawabanBaru = nJawab > lalu.current && !sibuk && Boolean(utas.at(-1)?.jawaban);
    lalu.current = nJawab;
    if (jawabanBaru) gulirKe(putaranAkhir.current, 'awal');
    else gulirKe(bawah.current, 'akhir');
  }, [utas, nJawab, sibuk, galat]);

  const tersedia = domainTersedia(user);

  return (
    <SibukChip.Provider value={sibuk}>
      <div className="space-y-4">
        {luring && (
          <p className="flex items-center gap-2 rounded-kontrol border border-status-overdue bg-status-overdue-soft px-3 py-2 text-meta font-semibold text-status-overdue-strong">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            Anda sedang offline. Bheesa membaca data dari server, jadi pertanyaan belum bisa dikirim.
          </p>
        )}

        {utas.length === 0 && <Sambutan user={user} tersedia={tersedia} onChip={onChip} ringkas={ringkas} />}

        {utas.map((p, i) => (
          <article key={p.id} ref={i === utas.length - 1 ? putaranAkhir : undefined} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-kartu rounded-br-sm bg-primary-solid px-3 py-2 text-body text-primary-foreground">
              {p.label ?? p.tanya}
            </p>
            {p.jawaban && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-th text-muted-foreground">
                  <AvatarBheesa className="size-5 text-primary" />
                  Bheesa · {fmtJam(p.jawaban.dibuatPada)} WIB
                </p>
                <DaftarBlok blok={p.jawaban.blok} onChip={onChip} />
              </div>
            )}
          </article>
        ))}

        {sibuk && <Memuat />}

        {galat && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 rounded-kontrol border border-status-overdue bg-status-overdue-soft px-3 py-2 text-meta font-semibold text-status-overdue-strong"
          >
            <span className="min-w-0 flex-1">{galat}</span>
            {/* Pertanyaannya dibuang dari utas saat gagal, jadi tanpa tombol ini
                satu-satunya cara mencoba lagi adalah mengetiknya ulang. Sesi
                habis: mencoba lagi pasti gagal, jadi tawarkan masuk ulang. */}
            {sesiHabis ? (
              <Link
                href="/masuk?alasan=sesi"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-kontrol border border-status-overdue bg-card px-3 font-semibold text-status-overdue-strong hover:bg-status-overdue-soft"
              >
                Masuk ulang
              </Link>
            ) : (
              <button
                type="button"
                onClick={onUlangi}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-kontrol border border-status-overdue bg-card px-3 font-semibold text-status-overdue-strong hover:bg-status-overdue-soft"
              >
                <RotateCcw className="size-4" aria-hidden />
                Coba lagi
              </button>
            )}
          </div>
        )}

        <div ref={bawah} aria-hidden />
        <div aria-live="polite" className="sr-only">
          {sibuk ? 'Bheesa sedang menyiapkan jawaban.' : utas.at(-1)?.jawaban ? 'Jawaban Bheesa sudah siap.' : ''}
        </div>
      </div>
    </SibukChip.Provider>
  );
}

/**
 * Gulir hanya wadah gulir terdekat (`overflow-y: auto|scroll`).
 *
 * Bukan `scrollIntoView`: fungsi itu ikut menggulir setiap leluhur, termasuk
 * panel `position: fixed` yang `overflow: hidden`. Di ponsel akibatnya kepala
 * panel (judul dan tombol Tutup) terdorong keluar layar.
 */
function gulirKe(el: HTMLElement | null, posisi: 'awal' | 'akhir') {
  if (!el) return;
  let g = el.parentElement;
  while (g && !/(auto|scroll)/.test(getComputedStyle(g).overflowY)) g = g.parentElement;
  if (!g || g === document.body || g === document.documentElement) {
    el.scrollIntoView({ block: posisi === 'awal' ? 'start' : 'end' });
    return;
  }
  if (posisi === 'akhir') g.scrollTop = g.scrollHeight;
  else g.scrollTop += el.getBoundingClientRect().top - g.getBoundingClientRect().top - 12;
}

function Memuat() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % TAHAP.length), 900);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-meta text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden />
        {TAHAP[i]}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="kerangka h-20" />
        ))}
      </div>
    </div>
  );
}

function Sambutan({
  user,
  tersedia,
  onChip,
  ringkas,
}: {
  user: SessionUser;
  tersedia: ReturnType<typeof domainTersedia>;
  onChip: KirimChip;
  ringkas?: boolean;
}) {
  const nama = namaSapaan(user.name);
  return (
    <div className="rounded-kartu border border-border bg-card p-4 shadow-kartu">
      <p className="flex items-center gap-2 text-h3 font-semibold">
        <span className="inline-flex size-9 items-center justify-center rounded-pil bg-accent text-primary">
          <AvatarBheesa className="size-6" />
        </span>
        Halo, {nama}.
      </p>
      <p className="mt-1.5 text-body">
        Saya Bheesa. Saya bisa merangkum {tersedia.map((d) => LABEL_DOMAIN[d]).join(', ')} sesuai akses Anda. Saya hanya membaca —
        tidak mengubah DPR, tidak memetakan laporan Jarwo, dan tidak mengirim apa pun.
      </p>
      {!ringkas && (
        <p className="mt-1.5 text-meta text-muted-foreground">
          Setiap jawaban menyertakan periode yang dipakai, lingkup data Anda, sumbernya, waktu pengambilan, dan definisi metriknya.
        </p>
      )}
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {chipSambutan(tersedia).map((c) => (
          <li key={c.id}>
            <Chip chip={c} onPilih={onChip} />
          </li>
        ))}
      </ul>
      <p className="mt-3 text-th text-muted-foreground">
        Butuh penjelasan fitur lain?{' '}
        <Link href="/bantuan" className="font-semibold text-primary underline underline-offset-2">
          Bantuan &amp; Tur
        </Link>
      </p>
    </div>
  );
}
