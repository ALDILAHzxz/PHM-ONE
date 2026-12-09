import { CalendarDays, CalendarRange, CircleCheckBig, FileSpreadsheet, Inbox, Layers, Repeat, Timer } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { fDept } from '@/components/reports/filter-def';
import { PanelLaporan, type DefPanel } from '@/components/reports/PanelLaporan';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { ButtonLink, kelasTombol } from '@/components/ui/Button';
import { BarH, Garis } from '@/components/ui/Charts';
import { BarV } from '@/components/ui/BarV';
import { KpiCard } from '@/components/ui/KpiCard';
import { Card, EmptyState, PageHeader } from '@/components/ui/Layout';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { TombolCetak } from '@/components/ui/TombolCetak';
import { analisis, pecahKunciBerulang } from '@/lib/analysis';
import { can, isLintasDepartemen } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { cn } from '@/lib/cn';
import { namaDepartemen, opsiKategori } from '@/lib/data/repositories/master';
import { hariIni, saring } from '@/lib/data/repositories/reports';
import { db } from '@/lib/data/store';
import { fmtAngka, fmtBulan, fmtDurasi, fmtPersen, fmtTanggal, tambahHari, ym, ymd } from '@/lib/format';
import { perKunci, tervalidasi } from '@/lib/mpr';
import { awalBulan, sp1, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Analysis' };

export default async function Analysis({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('analysis.view');
  const sp = await searchParams;
  const today = hariIni();
  const mode = sp1(sp, 'mode') === 'bulanan' ? 'bulanan' : 'mingguan';
  const dari = mode === 'bulanan' ? awalBulan(ym(today)) : tambahHari(today, -6);
  const lintas = isLintasDepartemen(user);
  const dept = lintas ? sp1(sp, 'dept') : '';
  const dasar = { dept, dari, sampai: today, arsip: 'semua' as const };
  const arr = saring(user, dasar);
  const a = analisis(arr, dari, today);
  const mesin = (id: string) => db().machines.find((m) => m.id === id)?.name ?? id;
  const kategori = (id: string) => opsiKategori().find((k) => k.value === id)?.label ?? id;
  const labelMesinKategori = (kunci: string) => {
    const { machineId, categoryId } = pecahKunciBerulang(kunci);
    return categoryId ? `${mesin(machineId)} · ${kategori(categoryId)}` : mesin(machineId);
  };
  const lingkup = lintas ? (dept ? `Departemen ${namaDepartemen(dept)}` : 'Semua Departemen') : `Departemen ${namaDepartemen(user.departmentId)}`;
  const periode = mode === 'bulanan' ? fmtBulan(ym(today)) : `${fmtTanggal(dari)} – ${fmtTanggal(today)}`;
  const href = (p: string) => `/analysis${susunQuery(sp, { panel: p, pp: null })}`;

  const perDept = perKunci(arr, (r) => r.departmentId).map((x) => {
    const milik = arr.filter((r) => r.departmentId === x.key);
    const h = analisis(milik, dari, today);
    return { ...x, rate: h.completionRate, rata: h.rataSelesai, selesai: milik.filter(tervalidasi).length };
  });

  const panel = ((): DefPanel | null => {
    const [j, ...s] = sp1(sp, 'panel').split(':');
    const v = s.join(':');
    switch (j) {
      case 'total': return { judul: 'Total laporan', predikat: () => true };
      case 'selesai': return { judul: 'Selesai tervalidasi', predikat: tervalidasi };
      case 'hari': return { judul: /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtTanggal(v) : v, predikat: (r) => ymd(r.reportedAt) === v };
      case 'kategori': return { judul: `Kategori ${kategori(v)}`, predikat: (r) => r.categoryId === v };
      case 'dept': return { judul: namaDepartemen(v), predikat: (r) => r.departmentId === v };
      case 'mesin-kategori': {
        const { machineId, categoryId } = pecahKunciBerulang(v);
        return {
          judul: `Berulang: ${mesin(machineId)}${categoryId ? ` · ${kategori(categoryId)}` : ''}`,
          predikat: (r) => r.machineId === machineId && (r.categoryId ?? null) === categoryId,
        };
      }
      case 'deskripsi': return { judul: 'Deskripsi berulang', predikat: (r) => r.description.toLowerCase().replace(/\s+/g, ' ').trim() === v };
      default: return null;
    }
  })();

  const th = 'bg-muted px-3 py-2 text-left text-th font-semibold uppercase text-muted-foreground';
  const td = 'angka-rata border-b border-border px-3 py-2 text-meta';

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title={`Analysis · ${lingkup}`}
        desc={`Periode ${periode}.`}
        actions={
          <>
            {/* EXP-01: unduhan mengikuti periode dan departemen yang sedang dilihat. */}
            {can(user, 'report.export') && a.total > 0 && (
              <a href={`/api/export/reports?asal=analysis&periode=rentang&dari=${dari}&sampai=${today}${dept ? `&dept=${dept}` : ''}`} download className={kelasTombol('secondary')}>
                <FileSpreadsheet className="size-[18px]" aria-hidden />
                Export Excel
              </a>
            )}
            <TombolCetak>Export PDF</TombolCetak>
          </>
        }
      />
      <SearchFilterBar
        tanpaCari
        filters={lintas ? [fDept()] : []}
        terkunci={lintas ? [] : [`Department: ${namaDepartemen(user.departmentId)}`]}
        total={a.total}
        satuan="laporan"
        aksiKanan={
          <nav aria-label="Periode analysis" className="inline-flex rounded-kontrol border border-border bg-card p-1">
            {([['mingguan', 'Mingguan (7 hari)', CalendarDays], ['bulanan', 'Bulanan', CalendarRange]] as const).map(([k, l, Ikon]) => (
              <Link
                key={k}
                href={`/analysis${susunQuery(sp, { mode: k === 'mingguan' ? null : k, panel: null })}`}
                scroll={false}
                aria-current={mode === k ? 'true' : undefined}
                className={cn('inline-flex min-h-11 items-center gap-2 rounded-kontrol px-3 text-meta font-semibold', mode === k ? 'bg-accent text-primary' : 'text-muted-foreground')}
              >
                <Ikon className="size-[18px]" aria-hidden /> {l}
              </Link>
            ))}
          </nav>
        }
      />
      {a.total === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Belum ada laporan pada periode ini"
          desc="Pilih periode lain atau ubah departemen."
          action={
            <ButtonLink href="/analysis?mode=bulanan" icon={CalendarRange}>
              Lihat bulanan
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4 desktop:space-y-6" data-daftar>
          <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 desktop:grid-cols-4 desktop:gap-4">
            <KpiCard label="Rata-rata penyelesaian" nilai={fmtDurasi(a.rataSelesai)} ket="dibuat → divalidasi" icon={Timer} nada="waiting" />
            <KpiCard label="Completion rate" nilai={fmtPersen(a.completionRate)} ket="sudah divalidasi" icon={CircleCheckBig} nada="completed" href={href('selesai')} />
            <KpiCard label="Masalah berulang" nilai={a.nBerulang} ket={`laporan, dari ${fmtAngka(a.berulang.length)} kelompok`} icon={Repeat} nada="overdue" />
            <KpiCard label="Total laporan" nilai={a.total} icon={Layers} nada="total" href={href('total')} />
          </section>
          <div className="grid gap-4 desktop:grid-cols-2 desktop:gap-6">
            <Card title="Tren per hari">
              <Garis label="Tren laporan per hari" data={a.harian.map((h) => ({ tanggal: h.tanggal, n: h.total, href: href(`hari:${h.tanggal}`) }))} />
            </Card>
            <Card title="Top kategori">
              <BarV warna={2} data={perKunci(arr, (r) => r.categoryId).slice(0, 7).map((k) => ({ key: k.key, label: kategori(k.key), n: k.n, href: href(`kategori:${k.key}`) }))} />
            </Card>
            <Card title="Ringkasan harian" desc="Corrective = laporan dengan tindakan korektif terisi, Preventive = dengan tindakan preventif terisi. Satu laporan bisa terhitung di keduanya.">
              <ul className="divide-y divide-border lebar:hidden">
                {[...a.harian].reverse().map((h) => (
                  <li key={h.tanggal} className="angka-rata flex flex-wrap justify-between gap-x-3 py-2 text-meta">
                    <span className="font-semibold">{fmtTanggal(h.tanggal)}</span>
                    <span className="text-muted-foreground">
                      Total {h.total} · Corrective {h.corrective} · Preventive {h.preventive}
                    </span>
                  </li>
                ))}
              </ul>
              <table className="hidden w-full border-separate border-spacing-0 lebar:table">
                <thead>
                  <tr>
                    {['Tanggal', 'Total', 'Corrective', 'Preventive'].map((k) => (
                      <th key={k} className={th}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...a.harian].reverse().map((h) => (
                    <tr key={h.tanggal}>
                      <td className={td}>{fmtTanggal(h.tanggal)}</td>
                      <td className={cn(td, 'font-semibold')}>{h.total}</td>
                      <td className={td}>{h.corrective}</td>
                      <td className={td}>{h.preventive}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <div className="space-y-4 desktop:space-y-6">
              <Card title="Dampak di lini produksi" desc="Dijumlahkan dari laporan periode ini yang mengisi kolom akibat. Laporan lama belum punya kolom ini.">
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    { k: 'Part NG', v: `${fmtAngka(a.ngQty)} pcs` },
                    { k: 'Downtime', v: `${fmtAngka(a.downtimeMin)} menit` },
                    { k: 'Lini sempat berhenti', v: `${fmtAngka(a.liniBerhenti)} laporan` },
                    { k: 'Selesai tanpa CAPA', v: `${fmtAngka(a.tanpaCapa)} laporan` },
                  ].map((x) => (
                    <div key={x.k} className="rounded-kontrol bg-muted px-3 py-2">
                      <dt className="text-meta text-muted-foreground">{x.k}</dt>
                      <dd className="angka-rata text-body font-semibold">{x.v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
              <Card title="Masalah berulang" desc="Mesin + kategori yang sama, atau deskripsi yang sama, minimal 2 kali pada periode ini.">
                {a.berulang.length === 0 ? (
                  <p className="text-meta text-muted-foreground">Tidak ada masalah berulang.</p>
                ) : (
                  <BarH
                    warna={1}
                    satuan="kali"
                    data={a.berulang.slice(0, 8).map((b) => ({
                      key: `${b.jenis}-${b.kunci}`,
                      label: b.jenis === 'mesin-kategori' ? labelMesinKategori(b.kunci) : `“${b.kunci}”`,
                      n: b.n,
                      href: href(`${b.jenis}:${b.kunci}`),
                    }))}
                  />
                )}
              </Card>
              <Card title="Performa per departemen">
                <ul className="divide-y divide-border">
                  {perDept.map((d) => (
                    <li key={d.key}>
                      <Link href={href(`dept:${d.key}`)} scroll={false} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 rounded-kontrol px-2 py-1.5 hover:bg-accent">
                        <span className="text-body font-semibold">{namaDepartemen(d.key)}</span>
                        <span className="angka-rata text-meta text-muted-foreground">
                          {d.n} laporan · {d.selesai} selesai ({fmtPersen(d.rate)}) · rata-rata {fmtDurasi(d.rata)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      )}
      {panel && <PanelLaporan user={user} sp={sp} path="/analysis" filter={dasar} def={panel} />}
    </>
  );
}
