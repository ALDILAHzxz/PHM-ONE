import { CircleCheckBig, FileSpreadsheet, Hourglass, Inbox, Info, Lightbulb, ShieldCheck, Timer, Zap } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { KontrolBulan } from '@/components/mpr/KontrolBulan';
import { Podium } from '@/components/mpr/Podium';
import { UnduhGambar } from '@/components/mpr/UnduhGambar';
import { F_JENIS, F_PRIORITY, filterDept } from '@/components/reports/filter-def';
import { PanelLaporan, type DefPanel } from '@/components/reports/PanelLaporan';
import { KartuList } from '@/components/reports/ReportList';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { kelasTombol } from '@/components/ui/Button';
import { BarH } from '@/components/ui/Charts';
import { KpiCard } from '@/components/ui/KpiCard';
import { Card, Catatan, DefinisiAngka, EmptyState, PageHeader } from '@/components/ui/Layout';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { TombolCetak } from '@/components/ui/TombolCetak';
import { can, dalamLingkup } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { belumSelesai } from '@/lib/data/repositories/dashboard';
import { namaDepartemen, opsiKategori } from '@/lib/data/repositories/master';
import { bulanTersedia, cocokMpr, deptMpr, sumberMpr, type FilterMpr } from '@/lib/data/repositories/mpr';
import { hariIni, keBaris, namaUser, urutkan } from '@/lib/data/repositories/reports';
import { fmtAngka, fmtBulan, fmtDurasi, fmtPersen, ym } from '@/lib/format';
import * as M from '@/lib/mpr';
import { bacaFilter, sp1, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'MPR' };

const RE_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;

export default async function Mpr({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = hariIni();
  const bulanIni = ym(today);
  const bulan = RE_BULAN.test(sp1(sp, 'bulan')) && sp1(sp, 'bulan') <= bulanIni ? sp1(sp, 'bulan') : bulanIni;
  const fl = bacaFilter(sp, today);
  const f: FilterMpr = { dept: fl.dept, jenis: fl.jenis, priority: fl.priority };
  const s = sumberMpr(user, f);
  const dept = deptMpr(user, f.dept);

  // MPR-05: bulan yang masih berjalan dibandingkan dengan tanggal yang sama di
  // bulan lalu. Tanpa ini, "1–7 Desember" vs "November penuh" selalu terbaca
  // seolah laporan turun drastis.
  const berjalan = bulan === bulanIni;
  const hingga = berjalan ? Number(today.slice(8, 10)) : undefined;
  const { kini, lalu } = M.kpiDuaBulan(s, bulan, hingga);
  const bandingKet = berjalan ? `Sampai tanggal ${hingga} bulan lalu` : 'Bulan lalu';
  const masuk = M.masukBulan(s.reports, bulan);
  const terbaikU = M.terbaikUser(s, bulan);
  const terbaikD = M.terbaikDept(s, bulan);
  const penyelesai = M.penyelesai(s, bulan).slice(0, 5);
  const responsif = M.palingResponsif(s, bulan);
  const peringkat = M.peringkatDept(s, bulan);
  // FRM-06: akibat di lini sepanjang bulan, dari laporan yang mengisi kolomnya.
  const dampakLini = masuk.reduce(
    (a, r) => ({ ng: a.ng + (r.ngQty ?? 0), down: a.down + (r.downtimeMin ?? 0), stop: a.stop + (r.lineStopped ? 1 : 0), ada: a.ada || r.ngQty !== undefined || r.downtimeMin !== undefined || Boolean(r.lineStopped) }),
    { ng: 0, down: 0, stop: 0, ada: false },
  );
  const improvement = urutkan(masuk.filter((r) => r.jenis === 'IMPROVEMENT'), 'terbaru').slice(0, 5);
  const kategori = (id: string) => opsiKategori().find((k) => k.value === id)?.label ?? id;
  const deptUser = (id: string) => namaDepartemen(s.deptUser(id) ?? '');

  const panelHref = (nilai: string) => `/mpr${susunQuery(sp, { panel: nilai, pp: null })}`;
  const { filters, terkunci } = filterDept(user);
  const panel = tafsir(sp1(sp, 'panel'));

  function tafsir(nilai: string): DefPanel | null {
    if (!nilai) return null;
    const [jenis, ...sisa] = nilai.split(':');
    const v = sisa.join(':');
    const dasar = cocokMpr(user, f);
    const m = (p: DefPanel['predikat']): DefPanel['predikat'] => (r) => dasar(r) && p(r);
    const masukP = (r: Parameters<DefPanel['predikat']>[0]) => ym(r.reportedAt) === bulan;
    const doneP = (r: Parameters<DefPanel['predikat']>[0]) => M.tervalidasi(r) && ym(r.verifiedAt!) === bulan;
    const catatan = user.role === 'KARYAWAN' ? 'Hanya laporan dalam ruang lingkup Anda yang ditampilkan.' : undefined;
    const b = fmtBulan(bulan);
    switch (jenis) {
      case 'masuk': return { judul: `Problem masuk · ${b}`, predikat: m(masukP), catatan };
      case 'selesai': return { judul: `Selesai tervalidasi · ${b}`, predikat: m(doneP), catatan };
      case 'terbuka': return { judul: `Masih terbuka · ${b}`, predikat: m((r) => masukP(r) && belumSelesai(r)), catatan };
      case 'dept': return { judul: `${namaDepartemen(v)} · ${b}`, predikat: m((r) => masukP(r) && r.departmentId === v), catatan };
      case 'kategori': return { judul: `Kategori ${kategori(v)} · ${b}`, predikat: m((r) => masukP(r) && r.categoryId === v), catatan };
      case 'user': return { judul: `Diselesaikan ${namaUser(v) ?? ''} · ${b}`, predikat: m((r) => doneP(r) && r.submittedForValidationById === v), catatan };
      case 'timdept':
        return { judul: `Diselesaikan tim ${namaDepartemen(v)} · ${b}`, predikat: m((r) => doneP(r) && s.deptUser(r.submittedForValidationById ?? '') === v), catatan };
      case 'tanggap':
        return { judul: `Ditanggapi ${namaUser(v) ?? ''} · ${b}`, predikat: m((r) => masukP(r) && M.tanggap(r, s.history(r.id))?.oleh === v), catatan };
      default: return null;
    }
  }

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title={`MPR ${fmtBulan(bulan)}${berjalan ? ' · bulan berjalan' : ''}`}
        desc={`${dept ? `Monthly Problem Report Departemen ${namaDepartemen(dept)}.` : 'Monthly Problem Report semua departemen.'}${
          berjalan ? ` Bulan ini belum selesai: angka di bawah dihitung sampai tanggal ${hingga}, dan pembandingnya juga sampai tanggal ${hingga} bulan lalu.` : ''
        }`}
        actions={
          <>
            {can(user, 'report.export') && (
              <a href={`/api/export/mpr${susunQuery(sp, { panel: null, pp: null })}`} download className={kelasTombol('secondary')}>
                <FileSpreadsheet className="size-[18px]" aria-hidden />
                Export Excel
              </a>
            )}
            <TombolCetak />
          </>
        }
      />
      <SearchFilterBar
        tanpaCari
        filters={[...filters, F_JENIS, F_PRIORITY]}
        terkunci={terkunci}
        total={masuk.length}
        satuan="problem masuk"
        aksiKanan={<KontrolBulan bulan={bulan} maks={bulanIni} pilihan={bulanTersedia()} />}
      />

      {masuk.length === 0 && kini.selesai === 0 ? (
        <EmptyState icon={Inbox} title={`Belum ada problem pada ${fmtBulan(bulan)}`} desc="Pilih bulan lain atau ubah filter." />
      ) : (
        <div className="space-y-4 desktop:space-y-6">
          <Card title="The Best Performance" desc="Hanya menghitung laporan yang divalidasi Kadept."
            id="terbaik"
            actions={
              <UnduhGambar
                judul={`The Best Performance · ${fmtBulan(bulan)}`}
                sub={dept ? `Departemen ${namaDepartemen(dept)}` : 'PT Putra Hatim Mandiri'}
                namaFile={`best-performance-${bulan}.png`}
                pengguna={terbaikU.map((x) => ({ nama: namaUser(x.userId) ?? '–', ket: `${deptUser(x.userId)} · ${x.n} problem · ${fmtDurasi(x.medianJam)}` }))}
                departemen={terbaikD.map((x) => ({ nama: namaDepartemen(x.departmentId), ket: `${x.n} problem · ${fmtDurasi(x.medianJam)}` }))}
              />
            }
          >
            <div className="grid gap-5 desktop:grid-cols-2" data-tour="terbaik">
              <Podium
                judul="Per pengguna"
                data={terbaikU.map((x) => ({ ...x, key: x.userId, nama: namaUser(x.userId) ?? '–', sub: deptUser(x.userId), href: panelHref(`user:${x.userId}`) }))}
              />
              <Podium
                judul="Per departemen penyelesai"
                data={terbaikD.map((x) => ({ ...x, key: x.departmentId, nama: namaDepartemen(x.departmentId), href: panelHref(`timdept:${x.departmentId}`) }))}
              />
            </div>
            <p className="mt-3 text-meta text-muted-foreground">
              Minimal {M.MIN_PROBLEM} problem tervalidasi pada bulan ini. Urutan: jumlah terbanyak, lalu median waktu selesai tercepat.
            </p>
          </Card>

          <section aria-label="KPI bulanan" className="grid grid-cols-2 gap-3 desktop:grid-cols-3 desktop:gap-4 lebar:grid-cols-6">
            <KpiCard label="Dibuat bulan ini" nilai={kini.masuk} ket={banding(kini.masuk, lalu.masuk, bandingKet)} icon={Inbox} nada="bulanini" href={panelHref('masuk')} info={DEF.masuk} />
            <KpiCard
              label="Diselesaikan bulan ini"
              nilai={kini.selesai}
              ket={banding(kini.selesai, lalu.selesai, bandingKet)}
              icon={CircleCheckBig}
              nada="completed"
              href={panelHref('selesai')}
              info={DEF.selesai}
            />
            <KpiCard label="Masih terbuka" nilai={kini.terbuka} ket={banding(kini.terbuka, lalu.terbuka, bandingKet)} icon={Hourglass} nada="open" href={panelHref('terbuka')} info={DEF.terbuka} />
            <KpiCard label="Median tanggap" nilai={fmtDurasi(kini.medianTanggap)} ket={`${bandingKet} ${fmtDurasi(lalu.medianTanggap)}`} icon={Zap} nada="hariini" info={DEF.tanggap} />
            <KpiCard label="Median selesai" nilai={fmtDurasi(kini.medianSelesai)} ket={`${bandingKet} ${fmtDurasi(lalu.medianSelesai)}`} icon={Timer} nada="progress" info={DEF.selesaiMedian} />
            <KpiCard label="Median tunggu validasi" nilai={fmtDurasi(kini.medianValidasi)} ket={`${bandingKet} ${fmtDurasi(lalu.medianValidasi)}`} icon={ShieldCheck} nada="pending" info={DEF.validasi} />
          </section>
          <DefinisiAngka
            items={[
              { k: 'Dibuat bulan ini', v: DEF.masuk },
              { k: 'Diselesaikan bulan ini', v: DEF.selesai },
              { k: 'Masih terbuka', v: DEF.terbuka },
              { k: 'Median tanggap', v: DEF.tanggap },
              { k: 'Median selesai', v: DEF.selesaiMedian },
              { k: 'Median tunggu validasi', v: DEF.validasi },
              { k: 'Peringkat department', v: DEF.peringkat },
            ]}
          />

          {dampakLini.ada && (
            <Card title="Akibat di lini produksi" desc="Dijumlahkan dari laporan bulan ini yang mengisi kolom akibat. Laporan lama belum punya kolom ini.">
              <dl className="grid gap-4 sm:grid-cols-3">
                <Angka label="Part NG (pcs)" n={dampakLini.ng} tanda="dampak" />
                <Angka label="Downtime (menit)" n={dampakLini.down} tanda="dampak" />
                <Angka label="Laporan dengan lini berhenti" n={dampakLini.stop} tanda="dampak" />
              </dl>
            </Card>
          )}

          <Card title="Transparansi penutupan" actions={<ShieldCheck className="size-5 text-status-completed-strong" aria-hidden />}>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Angka label="Tertutup sendiri" n={M.tertutupSendiri(masuk).length} />
              <Angka label="Diselesaikan sendiri (per orang)" n={new Set(M.diselesaikanSendiri(masuk).map((r) => r.createdById)).size} />
              <Angka label="Diselesaikan sendiri (per department)" n={new Set(M.diselesaikanSendiri(masuk).map((r) => r.departmentId)).size} />
            </dl>
            <div className="mt-3">
              <Catatan icon={Info}>Tidak dimungkinkan: setiap penyelesaian wajib divalidasi Kadept.</Catatan>
            </div>
          </Card>

          <div className="grid gap-4 desktop:grid-cols-2 desktop:gap-6">
            <Card title="Problem per Department" desc="Laporan masuk bulan ini.">
              <BarH data={M.perKunci(masuk, (r) => r.departmentId).map((x) => ({ key: x.key, label: namaDepartemen(x.key), n: x.n, href: panelHref(`dept:${x.key}`) }))} />
            </Card>
            <Card title="Problem per penyebab / kategori" desc="Laporan masuk bulan ini.">
              <BarH warna={3} data={M.perKunci(masuk, (r) => r.categoryId).map((x) => ({ key: x.key, label: kategori(x.key), n: x.n, href: panelHref(`kategori:${x.key}`) }))} />
            </Card>
          </div>

          <Card title="Peringkat department pelapor" desc={DEF.peringkat}>
            <TabelPeringkat kolom={KOLOM_PERINGKAT} baris={peringkat.filter((p) => p.cukup).map(barisPeringkat)} />
            {peringkat.some((p) => !p.cukup) && (
              <div className="mt-4 border-t border-border pt-3">
                <p className="mb-2 text-meta font-semibold text-muted-foreground">
                  Data belum cukup untuk diberi peringkat (di bawah {M.MIN_PROBLEM} laporan)
                </p>
                <TabelPeringkat kolom={KOLOM_PERINGKAT} baris={peringkat.filter((p) => !p.cukup).map((p) => barisPeringkat(p, -1))} />
              </div>
            )}
          </Card>

          <div className="grid gap-4 desktop:grid-cols-2 desktop:gap-6">
            <Card title="Paling responsif" desc="Median waktu tanggap tercepat, minimal 3 laporan.">
              <TabelPeringkat
                kolom={['#', 'Nama', 'Department', 'Laporan', 'Median tanggap']}
                baris={responsif.map((p, i) => ({
                  key: p.userId, href: panelHref(`tanggap:${p.userId}`), sel: [String(i + 1), namaUser(p.userId) ?? '–', deptUser(p.userId), fmtAngka(p.n), fmtDurasi(p.medianJam)],
                }))}
              />
            </Card>
            <Card title="Paling banyak menyelesaikan" desc="Hanya laporan yang divalidasi orang lain.">
              <TabelPeringkat
                kolom={['#', 'Nama', 'Department', 'Selesai', 'Median selesai']}
                baris={penyelesai.map((p, i) => ({
                  key: p.userId, href: panelHref(`user:${p.userId}`), sel: [String(i + 1), namaUser(p.userId) ?? '–', deptUser(p.userId), fmtAngka(p.n), fmtDurasi(p.medianJam)],
                }))}
              />
            </Card>
          </div>

          <section aria-labelledby="improvement">
            <h2 id="improvement" className="mb-3 text-h2 font-semibold">
              Improvement bulan ini
            </h2>
            {improvement.length === 0 ? (
              <EmptyState icon={Lightbulb} title="Belum ada improvement" desc="Laporan berjenis Improvement bulan ini akan tampil di sini." />
            ) : (
              <KartuImprovement />
            )}
          </section>
        </div>
      )}

      {panel && <PanelLaporan user={user} sp={sp} path="/mpr" filter={{ arsip: 'semua' }} def={panel} />}
    </>
  );

  function barisPeringkat(p: M.BarisDept, i: number) {
    return {
      key: p.departmentId,
      href: panelHref(`dept:${p.departmentId}`),
      sel: [
        i >= 0 ? String(i + 1) : '–',
        namaDepartemen(p.departmentId),
        fmtAngka(p.masuk),
        fmtAngka(p.selesai),
        fmtAngka(p.terbuka),
        fmtPersen(p.rasio),
        fmtDurasi(p.medianJam),
      ] as ReactNode[],
    };
  }

  function KartuImprovement() {
    const dari = `/mpr${susunQuery(sp)}`;
    // Agregat departemen bisa memuat laporan di luar ruang lingkup Karyawan: tampil tanpa tautan.
    const boleh = improvement.filter((r) => dalamLingkup(user, r));
    const tidak = improvement.filter((r) => !dalamLingkup(user, r));
    return (
      <div className="space-y-3">
        {boleh.length > 0 && <KartuList rows={boleh.map((r) => keBaris(r, today))} dari={dari} label="Improvement bulan ini" />}
        {tidak.map((r) => (
          <div key={r.id} className="kartu">
            <p className="text-body">{r.description}</p>
            <p className="mt-1 text-meta text-muted-foreground">
              {namaDepartemen(r.departmentId)} · {namaUser(r.createdById)}
            </p>
          </div>
        ))}
      </div>
    );
  }
}

/**
 * MPR-03: label dan definisi KPI dipisahkan dari angkanya, supaya "Selesai"
 * tidak lagi terbaca sebagai "dari yang masuk bulan ini, sekian sudah selesai".
 */
const DEF = {
  masuk: 'Jumlah laporan yang dibuat pada bulan ini.',
  selesai: 'Jumlah laporan yang divalidasi Kadept pada bulan ini — termasuk laporan yang dibuat bulan-bulan sebelumnya. Karena itu angkanya bisa lebih besar dari "Dibuat bulan ini".',
  terbuka: 'Dari laporan yang dibuat bulan ini, yang belum berstatus Selesai atau Dibatalkan. Bukan hasil pengurangan dua angka di sebelah kiri.',
  tanggap: 'Median waktu dari laporan dibuat sampai pertama kali dikerjakan (status Dikerjakan).',
  selesaiMedian: 'Median waktu dari laporan dibuat sampai divalidasi Kadept.',
  validasi: 'Median waktu dari pengajuan selesai sampai divalidasi Kadept. Angka ini menunjukkan berapa lama laporan menunggu di antrean validasi.',
  peringkat: `Persentase laporan bulan ini yang sudah divalidasi, dihitung dari departemen PELAPOR. Minimal ${M.MIN_PROBLEM} laporan untuk ikut diberi peringkat.`,
} as const;

const KOLOM_PERINGKAT = ['#', 'Department', 'Masuk', 'Selesai', 'Terbuka', 'Rasio', 'Median selesai'];

function banding(kini: number, lalu: number, awalan = 'Bulan lalu'): string {
  const d = kini - lalu;
  return `${awalan} ${fmtAngka(lalu)} (${d > 0 ? '+' : ''}${fmtAngka(d)})`;
}

/**
 * `tanda` memisahkan penanda uji: angka transparansi penutupan harus tetap 0,
 * sedangkan angka akibat di lini memang berisi. Keduanya dipakai bersama di
 * halaman ini, jadi satu penanda saja membuat uji MPR-01/03 salah sasaran.
 */
function Angka({ label, n, tanda = 'transparansi' }: { label: string; n: number; tanda?: 'transparansi' | 'dampak' }) {
  return (
    <div>
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className="angka-rata text-h1 font-bold" {...{ [`data-${tanda}`]: label }}>
        {n}
      </dd>
    </div>
  );
}

function TabelPeringkat({ kolom, baris }: { kolom: string[]; baris: { key: string; href: string; sel: ReactNode[] }[] }) {
  if (baris.length === 0) return <p className="text-meta text-muted-foreground">Belum ada data yang memenuhi syarat.</p>;
  return (
    <>
      <table className="hidden w-full border-separate border-spacing-0 lebar:table">
        <thead>
          <tr>
            {kolom.map((k) => (
              <th key={k} className="bg-muted px-3 py-2 text-left text-th font-semibold uppercase text-muted-foreground first:rounded-l-kontrol last:rounded-r-kontrol">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.key} className="group relative h-12">
              {b.sel.map((x, i) => (
                <td key={i} className="angka-rata border-b border-border px-3 py-2 text-meta group-hover:bg-accent">
                  {i === 1 ? (
                    <Link href={b.href} scroll={false} className="font-semibold text-primary after:absolute after:inset-0 hover:underline">
                      {x}
                    </Link>
                  ) : (
                    x
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-border lebar:hidden">
        {baris.map((b) => (
          <li key={b.key}>
            <Link href={b.href} scroll={false} className="flex min-h-14 items-center gap-3 py-2">
              <span className="angka-rata inline-flex size-8 shrink-0 items-center justify-center rounded-pil bg-accent text-meta font-bold text-primary">{b.sel[0]}</span>
              <span className="min-w-0">
                <span className="block text-body font-semibold">{b.sel[1]}</span>
                <span className="angka-rata block text-meta text-muted-foreground">
                  {kolom
                    .slice(2)
                    .map((k, i) => `${k} ${String(b.sel[i + 2])}`)
                    .join(' · ')}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
