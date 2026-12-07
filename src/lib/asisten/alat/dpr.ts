import 'server-only';
/**
 * Tool domain DPR. Angkanya datang dari `sumber/proto.ts`, yang memanggil
 * fungsi repository yang sama dengan halaman `/reports` dan `/dashboard` —
 * tidak ada rumus kedua di sini.
 */
import type { ReportStatus } from '../../types';
import { okAtauKosong, ok, kosong, type ToolResult } from '../amplop';
import { batasiLimit, SUMBER } from '../config';
import { daftarProblem, detailProblem, ringkasanProblem } from '../sumber/proto';
import { amplop, dprAman, ringkasTeks, type BarisDprAman, type KonteksAlat } from './dasar';

export interface DataRingkasanDpr {
  alat: 'ringkasan_dpr';
  total: number;
  status: Record<ReportStatus, number>;
  /** Dimensi terpisah dari status; jangan dijumlahkan ke dalamnya. */
  overdue: number;
  perPriority: { key: string; n: number }[];
  perKategori: { id: string; name: string; n: number }[];
  perDept: { id: string; name: string; n: number }[];
  tren: { tanggal: string; n: number }[];
}

export function ringkasanDpr(k: KonteksAlat): ToolResult<DataRingkasanDpr> {
  const f = k.niat.filter;
  const r = ringkasanProblem(k.user, { periode: k.periode, department: f.dept ?? undefined });
  const a = amplop(k, SUMBER.dpr, { departemen: f.dept ?? 'semua' });
  const data: DataRingkasanDpr = { alat: 'ringkasan_dpr', ...r };
  return okAtauKosong(a, data, r.total > 0);
}

export interface DataDaftarDpr {
  alat: 'daftar_dpr';
  total: number;
  items: BarisDprAman[];
  /** Filter yang benar-benar diterapkan, untuk lencana dan tautan. */
  terapan: { status: ReportStatus[]; priority: string[]; overdue: boolean; jenis: string };
}

export function daftarDpr(k: KonteksAlat): ToolResult<DataDaftarDpr> {
  const f = k.niat.filter;
  const h = daftarProblem(k.user, {
    periode: k.periode,
    department: f.dept ?? undefined,
    status: f.status,
    priority: f.priority,
    jenis: f.jenis,
    overdue: f.overdue,
    urut: f.overdue ? 'target' : 'terbaru',
    limit: batasiLimit(10),
  });
  const a = amplop(k, SUMBER.dpr, {
    departemen: f.dept ?? 'semua',
    status: f.status.length ? f.status : 'semua',
    priority: f.priority.length ? f.priority : 'semua',
    overdue: f.overdue,
    arsip: false,
  });
  const data: DataDaftarDpr = {
    alat: 'daftar_dpr',
    total: h.total,
    items: h.items.map(dprAman),
    terapan: { status: f.status, priority: f.priority, overdue: f.overdue, jenis: f.jenis },
  };
  return okAtauKosong(a, data, h.total > 0, { record_links: h.links });
}

export interface DataDetailDpr {
  alat: 'detail_dpr';
  ada: boolean;
  nomor: string;
  baris: BarisDprAman | null;
  rincian: { label: string; nilai: string }[];
  riwayat: { aksi: string; pada: string; oleh: string }[];
  jumlahMedia: number;
}

/**
 * Tidak membedakan "tidak ada" dari "di luar lingkup": keduanya menjawab sama,
 * supaya keberadaan record di departemen lain tidak bisa diraba lewat Bheesa.
 */
export function detailDpr(k: KonteksAlat): ToolResult<DataDetailDpr> {
  const nomor = k.niat.nomor ?? '';
  const a = amplop(k, SUMBER.dpr, { nomor });
  const d = nomor ? detailProblem(k.user, nomor) : null;
  if (!d)
    return kosong(a, { alat: 'detail_dpr', ada: false, nomor, baris: null, rincian: [], riwayat: [], jumlahMedia: 0 });

  const r = d.laporan;
  const baris = dprAman(r);
  const rincian = [
    { label: 'Status', nilai: r.status },
    { label: 'Priority', nilai: r.priority },
    { label: 'Jenis', nilai: r.jenis },
    { label: 'Departemen pelapor', nilai: r.departmentName },
    { label: 'Line / area', nilai: r.locationName ?? '–' },
    { label: 'Equipment', nilai: r.machineName },
    { label: 'Kategori', nilai: r.categoryName ?? '–' },
    { label: 'Dampak', nilai: r.dampak.join(', ') || '–' },
    { label: 'Dilaporkan', nilai: baris.tanggal },
    { label: 'Target selesai', nilai: baris.tenggat ?? '–' },
    { label: 'Aging', nilai: `${r.aging} hari` },
    { label: 'PIC', nilai: baris.pic },
    { label: 'Deskripsi', nilai: ringkasTeks(r.description, 400) },
  ];
  return ok(
    a,
    {
      alat: 'detail_dpr',
      ada: true,
      nomor: r.reportNumber,
      baris,
      rincian,
      riwayat: d.riwayat.slice(-8).map((h) => ({ aksi: h.action, pada: h.createdAt, oleh: h.actorName })),
      jumlahMedia: d.media.length,
    },
    { record_links: [{ id: r.reportNumber, url: `/reports/${r.id}` }] },
  );
}
