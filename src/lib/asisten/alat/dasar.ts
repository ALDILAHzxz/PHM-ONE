import 'server-only';
/**
 * Dasar bersama seluruh tool Bheesa.
 *
 * Satu aturan yang menentukan bentuk berkas ini: **objek yang keluar dari tool
 * adalah objek yang dikirim ke klien.** Jadi proyeksi kolom terjadi di sini,
 * bukan di komponen. `BarisPo` memuat `items[].price` dan `sourceEmail.bodyText`,
 * `BarisLaporan` memuat seluruh record; mengirimnya lalu menyembunyikannya di UI
 * berarti kolom sensitif tetap ada di payload (SPEC §6: "UI hiding tidak cukup").
 */
import { fmtTanggal } from '../../format';
import type { BarisLaporan } from '../../data/repositories/reports';
import type { BarisJarwo } from '../../data/repositories/jarwo';
import type { BarisPo } from '../../data/repositories/po';
import type { SessionUser } from '../../types';
import type { Konteks, Periode } from '../amplop';
import { modeData } from '../config';
import type { Niat } from '../niat/parse';
import { lingkup } from '../sumber/proto';

export interface KonteksAlat {
  user: SessionUser;
  niat: Niat;
  periode: Periode;
  /** Peringatan bila periode yang diminta dipangkas ke batas maksimum. */
  dipangkas?: string;
  now: Date;
}

/** Amplop dasar: sumber, mode data, periode, lingkup berwenang, filter efektif. */
export function amplop(k: KonteksAlat, source: string, filters: Record<string, unknown>): Konteks {
  return {
    source,
    data_mode: modeData(),
    period: k.periode,
    authorized_scope: lingkup(k.user),
    filters,
    now: k.now,
  };
}

/** Deskripsi DPR adalah teks dari pengguna: dipotong, dan tidak pernah dieksekusi. */
export const ringkasTeks = (s: string, maks = 140): string =>
  s.length <= maks ? s : `${s.slice(0, maks - 1).trimEnd()}…`;

// --- Proyeksi aman --------------------------------------------------------------

export interface BarisDprAman {
  nomor: string;
  href: string;
  status: string;
  prioritas: string;
  departemen: string;
  mesin: string;
  deskripsi: string;
  tanggal: string;
  tenggat: string | null;
  aging: number;
  overdue: boolean;
  pic: string;
}

export const dprAman = (r: BarisLaporan): BarisDprAman => ({
  nomor: r.reportNumber,
  href: `/reports/${r.id}`,
  status: r.status,
  prioritas: r.priority,
  departemen: r.departmentName,
  mesin: r.machineName,
  deskripsi: ringkasTeks(r.description),
  tanggal: fmtTanggal(r.reportedAt),
  tenggat: r.dueDate ? fmtTanggal(r.dueDate) : null,
  aging: r.aging,
  overdue: r.overdue,
  pic: r.picUsers.map((p) => p.name).join(', ') || r.picDepartments.join(', ') || '–',
});

export interface BarisJarwoAman {
  nomor: string;
  href: string;
  customer: string;
  part: string;
  penyebab: string;
  severity: string;
  departemen: string;
  diterima: string;
  tenggat: string | null;
  status: string;
  /** Hanya diisi bila DPR tertautnya memang boleh dibuka pengguna ini. */
  dpr: { nomor: string; href: string } | null;
}

export const jarwoAman = (j: BarisJarwo): BarisJarwoAman => ({
  nomor: j.sourceNumber,
  href: `/jarwo?q=${encodeURIComponent(j.sourceNumber)}`,
  customer: j.customer,
  part: j.partNumber ? `${j.partName} · ${j.partNumber}` : j.partName,
  penyebab: ringkasTeks(j.penyebab, 90),
  severity: j.priority,
  departemen: j.departmentName ?? 'Belum dipetakan',
  diterima: fmtTanggal(j.receivedAt),
  tenggat: j.dueDate ? fmtTanggal(j.dueDate) : null,
  status: j.jarwoStatus,
  dpr: j.dpr && j.dpr.boleh ? { nomor: j.dpr.reportNumber, href: `/reports/${j.dpr.id}` } : null,
});

export interface BarisPoAman {
  nomor: string;
  href: string;
  vendor: string;
  status: string;
  jumlahItem: number;
  totalQty: number;
  tenggat: string;
  dibuat: string;
}

/**
 * Tanpa `price`, tanpa `sourceEmail`, tanpa `notes`.
 *
 * Nilai uang tertutup untuk **semua** role di fase ini: §8.8 spesifikasi
 * menandai hak lihatnya sebagai keputusan yang belum dijawab pemilik data, dan
 * bawaan yang aman adalah tertutup. Penegaknya adalah tipe keluaran ini, bukan
 * sebuah flag — tidak ada cabang kode yang bisa menyertakan harga.
 */
export const poAman = (p: BarisPo): BarisPoAman => ({
  nomor: p.poNumber,
  href: `/purchasing/po/${p.id}`,
  vendor: p.supplierOrCustomer,
  status: p.status,
  jumlahItem: p.items.length,
  totalQty: p.totalQty,
  tenggat: fmtTanggal(p.dueDate),
  dibuat: fmtTanggal(p.createdAt),
});
