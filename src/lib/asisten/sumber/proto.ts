import 'server-only';
/**
 * Adapter data Proto untuk Asisten Analitik.
 *
 * Aturan berkas ini, dan alasannya:
 *
 * - **Tidak ada agregasi baru.** Setiap angka dihitung oleh fungsi yang sama
 *   dengan yang dipakai halaman terkait. SPEC §A9.1 mewajibkan angka asisten
 *   identik dengan layar sumber; cara termurah menjaminnya adalah tidak punya
 *   rumus kedua.
 * - **Selalu membawa `user`.** Otorisasi tingkat baris ikut jalan karena
 *   `saring()`, `sumberMpr()`, dan `daftarJarwo()` menerapkannya di dalam kuerinya.
 * - **Tidak memanggil `db()` untuk data domain.** Di arsitektur tanpa SQL,
 *   `db()` adalah padanan "SQL bebas" yang dilarang §A11: ia memberi seluruh
 *   snapshot tanpa filter. `db()` hanya dipakai untuk master data yang memang
 *   publik bagi semua pengguna (nama departemen, nama mesin).
 *
 * Berkas ini mengembalikan **data mentah terstruktur**, belum beramplop. Amplop
 * `ToolResult` dipasang oleh tool di Fase 2, supaya adapter tetap bisa diuji
 * sebagai fungsi biasa.
 */
import { analisis, pecahKunciBerulang, type HasilAnalysis } from '../../analysis';
import { dalamLingkup, isLintasDepartemen } from '../../auth/permissions';
import { statDashboard, type StatDashboard } from '../../data/repositories/dashboard';
import { daftarJarwo, sebaranJarwo, belumDitangani, type BarisJarwo, type FilterJarwo } from '../../data/repositories/jarwo';
import { namaDepartemen } from '../../data/repositories/master';
import { sumberMpr, type FilterMpr } from '../../data/repositories/mpr';
import { daftarPo, type BarisPo, type FilterPo } from '../../data/repositories/po';
import { cariLaporan, halamankan, hariIni, keBaris, mediaLaporan, riwayat, saring, urutkan, type BarisLaporan } from '../../data/repositories/reports';
import { db } from '../../data/store';
import { kpi, kpiDuaBulan, perKunci, peringkatDept, terbaikUser, tervalidasi, type BarisDept, type BarisUser, type Kpi } from '../../mpr';
import type { FilterLaporan, Urutan } from '../../report/query';
import type { Periode } from '../amplop';
import { batasiLimit } from '../config';
import type { JenisLaporan, Priority, ProblemReport, ReportHistory, ReportMedia, ReportStatus, SessionUser } from '../../types';

// --- Pembantu --------------------------------------------------------------------

/**
 * `FilterLaporan` lengkap dengan nilai bawaan. `arsip: 'semua'` dipilih karena
 * itu yang dipakai Analysis dan MPR untuk agregat — laporan yang diarsipkan
 * tetap dihitung. Tool yang ingin perilaku daftar DPR biasa menimpanya.
 */
export function filterDasar(p?: Partial<FilterLaporan>): FilterLaporan {
  return {
    q: '', dept: '', status: [], overdue: false, priority: [], kategori: [], jenis: '', pic: '',
    dari: null, sampai: null, arsip: 'semua', urut: 'terbaru',
    ...p,
  };
}

/** Lingkup efektif pengguna, untuk `authorized_scope` di amplop §A6. */
export function lingkup(u: SessionUser): { role: string; department?: string; level: 'own' | 'department' | 'all' } {
  if (isLintasDepartemen(u)) return { role: u.role, level: 'all' };
  if (u.role === 'LEADER' || u.role === 'KADEPT')
    return { role: u.role, department: namaDepartemen(u.departmentId), level: 'department' };
  return { role: u.role, department: namaDepartemen(u.departmentId), level: 'own' };
}

/** Departemen yang boleh diminta. Role sempit terkunci ke departemennya sendiri. */
export const deptEfektif = (u: SessionUser, diminta?: string): string =>
  isLintasDepartemen(u) ? (diminta ?? '') : '';

const tautan = (arr: Pick<ProblemReport, 'id' | 'reportNumber'>[]) =>
  arr.map((r) => ({ id: r.reportNumber, url: `/reports/${r.id}` }));

/**
 * Batas aman saat satu halaman besar dipakai hanya untuk MENGHITUNG sebaran.
 * Inbox Jarwo dan PO di prototipe berjumlah puluhan, jadi satu lintasan cukup;
 * `limit` yang dikembalikan ke pemanggil tetap dibatasi `batasiLimit()`.
 */
const BATAS_HITUNG = 500;

// --- DPR: ringkasan --------------------------------------------------------------

export type KelompokProblem = 'status' | 'priority' | 'category' | 'department';

export interface RingkasanProblem {
  total: number;
  status: Record<ReportStatus, number>;
  /** Dimensi TERPISAH dari status; jangan dijumlahkan ke dalamnya. */
  overdue: number;
  perPriority: { key: Priority; n: number }[];
  perKategori: { id: string; name: string; n: number }[];
  perDept: { id: string; name: string; n: number }[];
  tren: { tanggal: string; n: number }[];
  kelompok: KelompokProblem;
}

export interface OpsiRingkasan {
  periode: Periode;
  department?: string;
  groupBy?: KelompokProblem;
}

export function ringkasanProblem(u: SessionUser, o: OpsiRingkasan): RingkasanProblem {
  const f = filterDasar({ dept: deptEfektif(u, o.department), dari: o.periode.from, sampai: o.periode.to });
  const s: StatDashboard = statDashboard(u, f);
  const arr = saring(u, f);
  return {
    total: s.total,
    status: s.status,
    overdue: s.overdue,
    perPriority: perKunci(arr, (r) => r.priority).map((x) => ({ key: x.key as Priority, n: x.n })),
    perKategori: s.perKategori,
    perDept: s.perDept,
    tren: s.tren,
    kelompok: o.groupBy ?? 'status',
  };
}

// --- DPR: daftar dan detail ------------------------------------------------------

export interface OpsiDaftar {
  periode: Periode;
  department?: string;
  status?: ReportStatus[];
  priority?: Priority[];
  jenis?: JenisLaporan | '';
  overdue?: boolean;
  urut?: Urutan;
  limit?: number;
}

export interface HasilDaftar {
  total: number;
  items: BarisLaporan[];
  links: { id: string; url: string }[];
}

export function daftarProblem(u: SessionUser, o: OpsiDaftar): HasilDaftar {
  const limit = batasiLimit(o.limit);
  const f = filterDasar({
    dept: deptEfektif(u, o.department),
    dari: o.periode.from,
    sampai: o.periode.to,
    status: o.status ?? [],
    priority: o.priority ?? [],
    jenis: o.jenis ?? '',
    overdue: Boolean(o.overdue),
    urut: o.urut ?? 'terbaru',
    // Daftar record mengikuti perilaku halaman DPR: arsip tidak ikut.
    arsip: false,
  });
  const arr = urutkan(saring(u, f), f.urut);
  const h = halamankan(arr, 1, limit);
  const today = hariIni();
  const items = h.items.map((r) => keBaris(r, today));
  return { total: h.total, items, links: tautan(items) };
}

export interface DetailProblem {
  laporan: BarisLaporan;
  riwayat: ReportHistory[];
  media: ReportMedia[];
}

/** `null` bila tidak ada **atau** di luar ruang lingkup — keduanya tidak dibedakan ke luar. */
export function detailProblem(u: SessionUser, idAtauNomor: string): DetailProblem | null {
  const r = cariLaporan(idAtauNomor);
  if (!r || !dalamLingkup(u, r)) return null;
  return { laporan: keBaris(r, hariIni()), riwayat: riwayat(r.id), media: mediaLaporan(r.id) };
}

// --- Analysis --------------------------------------------------------------------

export interface OpsiBerulang {
  periode: Periode;
  by?: 'equipment' | 'category';
  minCount?: number;
  department?: string;
}

export interface HasilBerulang {
  by: 'equipment' | 'category';
  minCount: number;
  items: { kunci: string; nama: string; n: number }[];
  nBerulang: number;
  total: number;
}

export function problemBerulang(u: SessionUser, o: OpsiBerulang): HasilBerulang {
  const by = o.by ?? 'equipment';
  const minCount = Math.max(2, Math.floor(o.minCount ?? 2));
  const f = filterDasar({ dept: deptEfektif(u, o.department), dari: o.periode.from, sampai: o.periode.to });
  const arr = saring(u, f);
  const a = analisis(arr, o.periode.from, o.periode.to);
  const d = db();

  if (by === 'category') {
    const nama = (id: string) => d.categories.find((x) => x.id === id)?.name ?? id;
    const items = perKunci(arr, (r) => r.categoryId)
      .filter((x) => x.n >= minCount)
      .map((x) => ({ kunci: x.key, nama: nama(x.key), n: x.n }));
    return { by, minCount, items, nBerulang: items.reduce((s, x) => s + x.n, 0), total: arr.length };
  }

  // MPR-06: kunci berulang adalah mesin + kategori, jadi namanya juga menyebut keduanya.
  const namaMesin = (id: string) => d.machines.find((m) => m.id === id)?.name ?? id;
  const namaKategori = (id: string) => d.categories.find((x) => x.id === id)?.name ?? id;
  const items = a.berulang
    .filter((b) => b.jenis === 'mesin-kategori' && b.n >= minCount)
    .map((b) => {
      const { machineId, categoryId } = pecahKunciBerulang(b.kunci);
      return { kunci: b.kunci, nama: categoryId ? `${namaMesin(machineId)} · ${namaKategori(categoryId)}` : namaMesin(machineId), n: b.n };
    });
  return { by, minCount, items, nBerulang: a.nBerulang, total: a.total };
}

export interface BarisPerforma {
  departmentId: string;
  departmentName: string;
  n: number;
  selesai: number;
  rate: number;
  rataJam: number | null;
}

export interface HasilPerforma {
  ringkas: HasilAnalysis;
  perDept: BarisPerforma[];
}

/**
 * Menghitung dengan urutan yang **sama persis** dengan halaman Analysis:
 * `perKunci(arr, departmentId)` lalu `analisis(milik, …)` per departemen.
 * Jangan dioptimalkan menjadi satu lintasan — perbedaan kecil pada pembulatan
 * akan membuat angka asisten berbeda dari layar.
 */
export function performaDepartemen(u: SessionUser, o: { periode: Periode; department?: string }): HasilPerforma {
  const f = filterDasar({ dept: deptEfektif(u, o.department), dari: o.periode.from, sampai: o.periode.to });
  const arr = saring(u, f);
  const perDept = perKunci(arr, (r) => r.departmentId).map((x) => {
    const milik = arr.filter((r) => r.departmentId === x.key);
    const h = analisis(milik, o.periode.from, o.periode.to);
    return {
      departmentId: x.key,
      departmentName: namaDepartemen(x.key),
      n: x.n,
      selesai: milik.filter(tervalidasi).length,
      rate: h.completionRate,
      rataJam: h.rataSelesai,
    };
  });
  return { ringkas: analisis(arr, o.periode.from, o.periode.to), perDept };
}

// --- MPR -------------------------------------------------------------------------

const filterMpr = (u: SessionUser, dept?: string): FilterMpr => ({ dept: deptEfektif(u, dept), jenis: '', priority: [] });

export interface HasilBulanan {
  bulan: string;
  kini: Kpi;
  lalu: Kpi;
  perDept: BarisDept[];
}

export function laporanBulanan(u: SessionUser, bulan: string, dept?: string): HasilBulanan {
  const s = sumberMpr(u, filterMpr(u, dept));
  const dua = kpiDuaBulan(s, bulan);
  return { bulan, kini: dua.kini, lalu: dua.lalu, perDept: peringkatDept(s, bulan) };
}

export interface BarisPeringkat extends BarisUser {
  nama: string;
  departmentName: string | null;
}

export interface HasilPeringkat {
  bulan: string;
  /** Minimal problem tervalidasi agar masuk peringkat. */
  minimum: number;
  items: BarisPeringkat[];
}

export function peringkatTerbaik(u: SessionUser, bulan: string, limit?: number, dept?: string): HasilPeringkat {
  const s = sumberMpr(u, filterMpr(u, dept));
  const d = db();
  const nama = (id: string) => d.users.find((x) => x.id === id)?.name ?? id;
  const items = terbaikUser(s, bulan)
    .slice(0, batasiLimit(limit))
    .map((x) => {
      const deptId = s.deptUser(x.userId);
      return { ...x, nama: nama(x.userId), departmentName: deptId ? namaDepartemen(deptId) : null };
    });
  return { bulan, minimum: 3, items };
}

export const kpiBulan = (u: SessionUser, bulan: string, dept?: string): Kpi => kpi(sumberMpr(u, filterMpr(u, dept)), bulan);

// --- Inbox Jarwo -----------------------------------------------------------------

export interface OpsiInbox {
  periode: Periode;
  mapped?: boolean;
  severity?: Priority[];
  limit?: number;
  /** Satu nomor laporan Jarwo. Bila diisi, periode dan filter lain diabaikan. */
  nomor?: string;
}

export interface HasilInbox {
  total: number;
  belumDipetakan: number;
  belumDitangani: number;
  sebaran: { id: string; name: string; n: number }[];
  items: BarisJarwo[];
  links: { id: string; url: string }[];
}

export function ringkasanInboxJarwo(u: SessionUser, o: OpsiInbox): HasilInbox {
  // Nomor laporan tidak dibatasi periode, sama seperti pencarian nomor PO.
  const f: FilterJarwo = o.nomor
    ? { q: o.nomor, dept: '', status: [], priority: [], dari: null, sampai: null, arsip: false }
    : {
        q: '',
        dept: o.mapped === false ? 'belum' : '',
        status: [],
        priority: o.severity ?? [],
        dari: o.periode.from,
        sampai: o.periode.to,
        arsip: false,
      };
  const h = daftarJarwo(u, f, 1, batasiLimit(o.limit));
  // Hitungan harus atas seluruh hasil, bukan hanya halaman pertama.
  const semua = daftarJarwo(u, f, 1, BATAS_HITUNG);
  return {
    total: h.total,
    belumDipetakan: daftarJarwo(u, { ...f, dept: 'belum' }, 1, 1).total,
    belumDitangani: semua.items.filter(belumDitangani).length,
    sebaran: sebaranJarwo({ ...f, dept: '' }),
    items: h.items,
    links: h.items.map((j) => ({ id: j.sourceNumber, url: `/jarwo?q=${encodeURIComponent(j.sourceNumber)}` })),
  };
}

// --- Purchase Order --------------------------------------------------------------

export interface OpsiPo {
  periode: Periode;
  status?: string[];
  vendor?: string;
  limit?: number;
  /** Satu nomor PO. Bila diisi, periode dan filter lain diabaikan. */
  nomor?: string;
}

export interface HasilPo {
  total: number;
  perStatus: { key: string; n: number }[];
  items: BarisPo[];
  links: { id: string; url: string }[];
}

/** Tanpa nilai uang: §A3 melarangnya, jadi field itu tidak pernah dikembalikan. */
export function ringkasanPo(u: SessionUser, o: OpsiPo): HasilPo {
  // Nomor PO tidak dibatasi periode: orang yang menyebut nomornya ingin PO itu,
  // bukan "PO itu kalau kebetulan dibuat dalam periode yang sedang dilihat".
  const f: FilterPo = o.nomor
    ? { q: o.nomor, status: [], dari: null, sampai: null }
    : { q: o.vendor ?? '', status: o.status ?? [], dari: o.periode.from, sampai: o.periode.to };
  const h = daftarPo(u, f, 1, batasiLimit(o.limit));
  const semua = daftarPo(u, f, 1, BATAS_HITUNG);
  const m = new Map<string, number>();
  for (const p of semua.items) m.set(p.status, (m.get(p.status) ?? 0) + 1);
  return {
    total: h.total,
    perStatus: [...m].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)),
    items: h.items,
    links: h.items.map((p) => ({ id: p.poNumber, url: `/purchasing/po/${p.id}` })),
  };
}
