'use client';

/**
 * Panel "Konteks jawaban" (REV-F5).
 *
 * Dipisahkan dari Halaman.tsx supaya mode layar penuh dan mode halaman biasa
 * memakai komponen yang sama persis — panel ini tidak memanggil data sendiri,
 * isinya diambil dari jawaban terakhir, sehingga angkanya tidak mungkin
 * berbeda dari angka di percakapan.
 */
import Link from 'next/link';
import { fmtJam, fmtTanggal } from '@/lib/format';
import type { Blok } from '@/lib/asisten/jawaban';
import { Badge } from '../ui/Badge';

/**
 * Ringkasan sumber, periode dan record dari jawaban terakhir.
 *
 * `judulTersembunyi` dipakai di mode layar penuh: panelnya sudah punya judul
 * "Konteks jawaban" sendiri beserta tombol tutupnya, jadi judul di dalam kartu
 * kosong tidak perlu diulang.
 */
export function PanelKonteks({ blok, demo, judulTersembunyi }: { blok: Blok[]; demo: boolean; judulTersembunyi?: boolean }) {
  const sumber = blok.find((b) => b.type === 'sumber');
  const filter = blok.find((b) => b.type === 'filter');
  const kpi = blok.find((b) => b.type === 'kpi');
  const item = blok.find((b) => b.type === 'item');

  if (!sumber)
    return (
      <div className="kartu">
        {!judulTersembunyi && <p className="text-formlabel font-semibold">Konteks jawaban</p>}
        <p className={judulTersembunyi ? 'text-meta text-muted-foreground' : 'mt-1 text-meta text-muted-foreground'}>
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
