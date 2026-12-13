import Link from 'next/link';
import { ArrowRight, CalendarClock, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { PriorityBadge, StatusLengkap } from '../ui/Badge';
import { RelativeTime } from '../ui/RelativeTime';
import { cn } from '@/lib/cn';
import type { BarisLaporan } from '@/lib/data/repositories/reports';
import { fmtTanggal, fmtTanggalPendek, fmtJam } from '@/lib/format';

/** Tautan detail yang membawa URL daftar asal (NAV-01). */
export function hrefDetail(id: string, dari: string): string {
  return `/reports/${id}?from=${encodeURIComponent(dari)}`;
}

export function ringkasPic(r: Pick<BarisLaporan, 'picDepartments' | 'picUsers'>): { teks: string; lengkap: string } {
  const semua = [...r.picDepartments, ...r.picUsers.map((u) => u.name)];
  return {
    teks: semua.length > 1 ? `${semua[0]} +${semua.length - 1}` : (semua[0] ?? '–'),
    lengkap: semua.join(', '),
  };
}

/** Kolom yang pindah ke baris kedua bila layar tidak cukup lebar (design.md §4.5). */
const SEMPIT = 'hidden lebar:table-cell';

/** Tabel desktop ↔ kartu mobile (DPR-LIST-04, design.md §4.5). */
export function ReportList({ rows, dari, label = 'Daftar problem report' }: { rows: BarisLaporan[]; dari: string; label?: string }) {
  const th = 'sticky top-0 z-10 bg-muted px-3 py-2.5 text-left text-th font-semibold uppercase text-muted-foreground first:rounded-tl-kartu last:rounded-tr-kartu';
  return (
    <div data-daftar className="scroll-mt-20">
      {/* Desktop */}
      <div className="hidden rounded-kartu border border-border bg-card shadow-kartu desktop:block">
        <table className="w-full border-separate border-spacing-0" aria-label={label}>
          <thead>
            <tr>
              <th className={th}>No. Report</th>
              <th className={cn(th, SEMPIT)}>Tanggal</th>
              <th className={cn(th, SEMPIT)}>Department</th>
              <th className={cn(th, 'lebar:w-[26%]')}>Deskripsi</th>
              <th className={cn(th, SEMPIT)}>Priority</th>
              <th className={cn(th, SEMPIT)}>PIC</th>
              <th className={th}>Target</th>
              <th className={cn(th, SEMPIT)}>Aging</th>
              <th className={th}>Status</th>
              <th className={cn(th, SEMPIT)}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const pic = ringkasPic(r);
              const td = 'border-t border-border px-3 py-2.5 align-middle text-meta group-hover:bg-accent';
              return (
                <tr key={r.id} id={`baris-${r.id}`} data-baris={r.reportNumber} className="group relative h-14">
                  <td className={td}>
                    <Link
                      href={hrefDetail(r.id, dari)}
                      data-detail
                      prefetch={false}
                      className="whitespace-nowrap rounded font-mono text-meta font-semibold text-primary after:absolute after:inset-0 hover:underline"
                    >
                      {r.reportNumber}
                    </Link>
                    <span className="angka-rata mt-0.5 block text-muted-foreground lebar:hidden">
                      {fmtTanggalPendek(r.reportedAt)}, {fmtJam(r.reportedAt)}
                    </span>
                  </td>
                  <td className={cn(td, SEMPIT, 'angka-rata whitespace-nowrap')}>
                    {fmtTanggalPendek(r.reportedAt)}
                    <span className="block text-muted-foreground">{fmtJam(r.reportedAt)}</span>
                  </td>
                  <td className={cn(td, SEMPIT)}>{r.departmentName}</td>
                  <td className={td}>
                    <span className="line-clamp-2" title={r.description}>
                      {r.description}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground lebar:hidden">
                      <PriorityBadge priority={r.priority} />
                      <span title={pic.lengkap}>
                        {r.departmentName} · PIC {pic.teks}
                      </span>
                    </span>
                  </td>
                  <td className={cn(td, SEMPIT)}>
                    <PriorityBadge priority={r.priority} />
                  </td>
                  <td className={cn(td, SEMPIT)}>
                    <span className="relative z-[1] whitespace-nowrap" title={pic.lengkap}>
                      {pic.teks}
                      <span className="sr-only"> ({pic.lengkap})</span>
                    </span>
                  </td>
                  <td className={cn(td, 'angka-rata whitespace-nowrap')}>
                    {r.dueDate ? fmtTanggalPendek(r.dueDate) : '–'}
                    {r.lewatTarget > 0 && <span className="block font-semibold text-status-overdue-strong">Lewat {r.lewatTarget} hari</span>}
                    <RelativeTime iso={r.createdAt} className="block lebar:hidden" />
                  </td>
                  <td className={cn(td, SEMPIT, 'angka-rata whitespace-nowrap')}>
                    <RelativeTime iso={r.reportedAt} nada="isi">{r.aging} hari</RelativeTime>
                  </td>
                  <td className={td}>
                    <StatusLengkap status={r.status} overdue={r.overdue} ditolak={r.ditolak} className="flex-col items-start" />
                  </td>
                  <td className={cn(td, SEMPIT)}>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-primary" aria-hidden>
                      Buka <ArrowRight className="size-4" />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Mobile & tablet */}
      <div className="desktop:hidden">
        <KartuList rows={rows} dari={dari} label={label} />
      </div>
    </div>
  );
}

export function KartuList({ rows, dari, label, kanan }: { rows: BarisLaporan[]; dari: string; label?: string; kanan?: (r: BarisLaporan) => ReactNode }) {
  return (
    <ul className="space-y-3" aria-label={label}>
      {rows.map((r) => {
        const pic = ringkasPic(r);
        return (
          <li key={r.id} id={`kartu-${r.id}`} data-kartu={r.reportNumber}>
            <Link href={hrefDetail(r.id, dari)} data-detail prefetch={false} className="kartu block space-y-2 hover:border-primary">
              <span className="flex flex-wrap items-start justify-between gap-2">
                <span className="font-mono text-meta font-semibold text-primary">{r.reportNumber}</span>
                <StatusLengkap status={r.status} overdue={r.overdue} ditolak={r.ditolak} className="justify-end" />
              </span>
              <span className="line-clamp-2 block text-body">{r.description}</span>
              <span className="flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
                <PriorityBadge priority={r.priority} />
                {r.departmentName} · {fmtTanggal(r.reportedAt)}
              </span>
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-muted-foreground">
                <span className="inline-flex items-center gap-1" title={pic.lengkap}>
                  <Users className="size-4" aria-hidden /> PIC {pic.teks}
                </span>
                {/* Revisi tahap 2 (1a): "Target … · Disubmit …" — umur lama diganti hari sejak laporan dibuat. */}
                <span className="angka-rata inline-flex flex-wrap items-center gap-1">
                  <CalendarClock className={cn('size-4', r.lewatTarget > 0 && 'text-status-overdue-strong')} aria-hidden />
                  {r.dueDate && (
                    <>
                      {/* DSH-03: selisihnya disebutkan, bukan hanya tanggal targetnya. */}
                      <span className={cn(r.lewatTarget > 0 && 'font-semibold text-status-overdue-strong')}>
                        {r.lewatTarget > 0 ? `Lewat target ${r.lewatTarget} hari` : `Target ${fmtTanggalPendek(r.dueDate)}`}
                      </span>
                      <span aria-hidden>·</span>
                    </>
                  )}
                  <RelativeTime iso={r.createdAt} />
                </span>
                {kanan?.(r)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
