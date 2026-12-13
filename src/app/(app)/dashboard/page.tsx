import {
  AlarmClock, CalendarCheck, CalendarRange, CircleCheckBig, CirclePlus, FileSpreadsheet, FolderOpen, Hourglass, Layers, ShieldCheck,
  Sparkles, Wrench,
} from 'lucide-react';
import type { Metadata } from 'next';
import { STATUS_NADA } from '@/components/ui/Badge';
import { ButtonLink, kelasTombol } from '@/components/ui/Button';
import { BarH, Donat, Garis } from '@/components/ui/Charts';
import { BarV } from '@/components/ui/BarV';
import { KpiCard } from '@/components/ui/KpiCard';
import { Card, DefinisiAngka, EmptyState, PageHeader } from '@/components/ui/Layout';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { F_PRIORITY, F_STATUS, fKategori, filterDept, fPic } from '@/components/reports/filter-def';
import { KartuJarwo } from '@/components/dashboard/KartuJarwo';
import { KartuTugas } from '@/components/dashboard/KartuTugas';
import { PanelLaporan } from '@/components/reports/PanelLaporan';
import { KartuList } from '@/components/reports/ReportList';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { can, isLintasDepartemen } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { STATUS_LABEL, STATUSES } from '@/lib/constants';
import { statDashboard } from '@/lib/data/repositories/dashboard';
import { namaDepartemen, opsiKategori } from '@/lib/data/repositories/master';
import { hariIni } from '@/lib/data/repositories/reports';
import { fmtPersen } from '@/lib/format';
import { tafsirPanel } from '@/lib/report/panel';
import { bacaFilter, bacaRentang, sp1, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = hariIni();
  const f = { ...bacaFilter(sp, today), arsip: false as const };
  // Revisi tahap 2 (3): rentang yang sama untuk daftar, deret tren, dan judulnya.
  const rentang = bacaRentang(sp, today);
  const s = statDashboard(user, f, rentang);
  const adaPeriode = rentang.jenis !== 'semua';
  // KPI "Hari ini"/"Bulan ini" dihitung dari laporan terfilter, jadi ikut periode.
  const ketMasuk = adaPeriode ? 'Mengikuti periode terpilih' : 'laporan masuk';
  const lintas = isLintasDepartemen(user);
  const judul =
    user.role === 'KARYAWAN' ? 'Dashboard Saya' : lintas ? 'Dashboard Seluruh Departemen' : `Dashboard Departemen ${namaDepartemen(user.departmentId)}`;
  const desc =
    user.role === 'KARYAWAN'
      ? 'Laporan yang Anda buat, atas nama Anda, atau menugaskan Anda sebagai PIC.'
      : lintas
        ? 'Ringkasan problem report semua departemen.'
        : 'Laporan departemen Anda, sebagai pelapor atau PIC.';

  const panelHref = (nilai: string) => `/dashboard${susunQuery(sp, { panel: nilai, pp: null })}`;
  const persen = (n: number) => `${fmtPersen(s.total ? Math.round((n / s.total) * 100) : 0)} dari total`;
  const namaKategori = (id: string) => opsiKategori().find((k) => k.value === id)?.label ?? id;
  const p = sp1(sp, 'panel') ? tafsirPanel(sp1(sp, 'panel'), today, { dept: namaDepartemen, kategori: namaKategori }) : null;
  const { filters, terkunci } = filterDept(user);

  // Ikon kartu KPI: satu set lucide yang maknanya langsung terbaca, bukan ikon
  // jam/kalender generik. Ikon putih di atas badge bergradasi (KpiCard).
  const kpi = [
    { label: 'Total', nilai: s.total, ket: 'problem report', icon: Layers, nada: 'total' as const, panel: 'kpi:total', info: DEF.total },
    { label: 'OPEN', nilai: s.status.OPEN, ket: persen(s.status.OPEN), icon: FolderOpen, nada: 'open' as const, panel: 'status:OPEN', info: DEF.OPEN },
    { label: 'ON PROGRESS', nilai: s.status.ON_PROGRESS, ket: persen(s.status.ON_PROGRESS), icon: Wrench, nada: 'progress' as const, panel: 'status:ON_PROGRESS', info: DEF.ON_PROGRESS },
    { label: 'WAITING', nilai: s.status.WAITING, ket: persen(s.status.WAITING), icon: Hourglass, nada: 'waiting' as const, panel: 'status:WAITING', info: DEF.WAITING },
    { label: 'MENUNGGU VALIDASI', nilai: s.status.PENDING_VALIDATION, ket: persen(s.status.PENDING_VALIDATION), icon: ShieldCheck, nada: 'pending' as const, panel: 'status:PENDING_VALIDATION', info: DEF.PENDING_VALIDATION },
    { label: 'COMPLETED', nilai: s.status.COMPLETED, ket: persen(s.status.COMPLETED), icon: CircleCheckBig, nada: 'completed' as const, panel: 'status:COMPLETED', info: DEF.COMPLETED },
    { label: 'OVERDUE', nilai: s.overdue, ket: persen(s.overdue), icon: AlarmClock, nada: 'overdue' as const, panel: 'status:OVERDUE', info: DEF.OVERDUE },
    { label: 'Hari ini', nilai: s.hariIni, ket: ketMasuk, icon: CalendarCheck, nada: 'hariini' as const, panel: 'kpi:hari-ini', info: DEF.hariIni },
    { label: 'Bulan ini', nilai: s.bulanIni, ket: ketMasuk, icon: CalendarRange, nada: 'bulanini' as const, panel: 'kpi:bulan-ini', info: DEF.bulanIni },
  ];

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title={judul}
        desc={desc}
        actions={
          <>
            {/* EXP-01: unduhan memakai filter yang sedang aktif, bukan seluruh data. */}
            {can(user, 'report.export') && s.total > 0 && (
              <a href={`/api/export/reports${susunQuery(sp, { panel: null, pp: null, page: null, size: null, asal: 'dashboard' })}`} download className={kelasTombol('secondary')}>
                <FileSpreadsheet className="size-[18px]" aria-hidden />
                Export Excel
              </a>
            )}
            {can(user, 'report.create') && (
              <ButtonLink href="/reports/new" icon={CirclePlus} className="hidden desktop:inline-flex">
                New Problem
              </ButtonLink>
            )}
          </>
        }
      />

      <SearchFilterBar
        placeholder="Cari nomor DPR, deskripsi, mesin, atau nama PIC…"
        filters={[...filters, F_STATUS, F_PRIORITY, fKategori(), fPic()]}
        terkunci={terkunci}
        periode
        total={s.total}
        satuan="laporan"
      />

      <KartuTugas user={user} />

      {s.total === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Belum ada problem pada pilihan ini"
          desc="Coba ubah periode atau filter. Bila menemukan masalah di lapangan, buat laporan baru."
          action={can(user, 'report.create') && <ButtonLink href="/reports/new" icon={CirclePlus}>New Problem</ButtonLink>}
        />
      ) : (
        <div className="space-y-4 desktop:space-y-6">
          {/* 9 kartu: 5 + 4 di desktop, dan di HP kartu terakhir melebar dua kolom
              supaya tidak ada kartu yang tersisa sendirian di baris terakhir. */}
          <section
            aria-label="Ringkasan angka"
            className="grid grid-cols-2 gap-3 [&>*:last-child]:col-span-2 desktop:grid-cols-5 desktop:gap-4 desktop:[&>*:last-child]:col-span-1"
            data-tour="kpi"
          >
            {kpi.map(({ panel, ...k }) => (
              <KpiCard key={k.label} {...k} href={panelHref(panel)} />
            ))}
          </section>
          <DefinisiAngka items={kpi.map((k) => ({ k: k.label, v: k.info }))} />

          <div className="grid gap-4 desktop:grid-cols-2 desktop:gap-6">
            {lintas && (
              <Card title="Problem per Department" desc="Pilih batang untuk melihat laporannya.">
                <BarH data={s.perDept.map((d) => ({ key: d.id, label: d.name, n: d.n, href: panelHref(`dept:${d.id}`) }))} />
              </Card>
            )}
            <Card title="Problem per Status" desc="Pilih status untuk melihat laporannya.">
              <Donat
                tengah="laporan"
                data={STATUSES.map((x) => ({ key: x, label: STATUS_LABEL[x], n: s.status[x], nada: STATUS_NADA[x], href: panelHref(`status:${x}`) }))}
              />
            </Card>
            <Card title={rentang.judulTren} desc="Laporan masuk per hari. Pilih titik untuk melihat laporannya.">
              <Garis
                label={adaPeriode ? `${rentang.judulTren}: laporan masuk per hari` : 'Tren laporan masuk 30 hari terakhir'}
                data={s.tren.map((t) => ({ ...t, href: panelHref(`hari:${t.tanggal}`) }))}
                jarangkanNol
              />
            </Card>
            <Card title="Top kategori" desc="Kategori terbanyak.">
              <BarV warna={2} data={s.perKategori.slice(0, 7).map((k) => ({ key: k.id, label: k.name, n: k.n, href: panelHref(`kategori:${k.id}`) }))} />
            </Card>
          </div>

          <KartuJarwo user={user} dept={f.dept} />

          <section aria-labelledby="perhatian">
            <h2 id="perhatian" className="mb-3 text-h2 font-semibold">
              Perlu perhatian
            </h2>
            {s.perhatian.length ? (
              <KartuList rows={s.perhatian} dari={`/dashboard${susunQuery(sp)}`} label="Laporan overdue dan CRITICAL yang belum selesai" />
            ) : (
              <EmptyState icon={CircleCheckBig} title="Tidak ada yang mendesak" desc="Tidak ada laporan overdue atau CRITICAL yang belum selesai." />
            )}
          </section>
        </div>
      )}

      {p && (
        <PanelLaporan
          user={user}
          sp={sp}
          path="/dashboard"
          filter={f}
          def={{ ...p, hrefDaftar: `/reports${susunQuery(sp, { panel: null, pp: null, page: null, ...p.query })}` }}
        />
      )}
    </>
  );
}

/**
 * DSH-01: definisi tiap KPI. Tanpa ini, "OVERDUE" terbaca sebagai status
 * tersendiri dan ikut dijumlahkan dengan status di sebelahnya.
 */
const DEF = {
  total: 'Semua laporan yang cocok dengan filter yang sedang aktif di atas.',
  OPEN: 'Laporan baru yang belum mulai dikerjakan.',
  ON_PROGRESS: 'Sedang dikerjakan PIC.',
  WAITING: 'Sudah dikerjakan tetapi tertahan — menunggu part, persetujuan, atau jadwal mesin.',
  PENDING_VALIDATION: 'PIC sudah mengajukan selesai; menunggu Kadept memeriksa. Belum boleh dihitung sebagai selesai.',
  COMPLETED: 'Sudah diperiksa dan divalidasi Kadept.',
  OVERDUE: 'Melewati tanggal target dan belum selesai. Angka ini beririsan dengan status di sebelahnya (satu laporan OPEN bisa sekaligus overdue), jadi jangan dijumlahkan dengan mereka.',
  hariIni: 'Laporan yang dibuat hari ini.',
  bulanIni: 'Laporan yang dibuat pada bulan kalender ini.',
} as const;
