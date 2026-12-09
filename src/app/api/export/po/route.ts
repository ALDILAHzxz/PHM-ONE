import { NextResponse } from 'next/server';
import { check } from '@/lib/auth/permissions';
import { getUser } from '@/lib/auth/session';
import { PO_STATUS_LABEL, STATUS_LABEL } from '@/lib/constants';
import { daftarPo, type BarisPo } from '@/lib/data/repositories/po';
import { hariIni } from '@/lib/data/repositories/reports';
import { bacaPeriode, sp1, spBanyak, type SP } from '@/lib/report/query';
import { buatExcel, namaBerkas, type Kolom } from '@/lib/server/excel';

/**
 * Nilai PO hanya ada bila harga satuan dicantumkan di item. Item tanpa harga
 * dihitung nol, bukan dilewati, sehingga jumlah baris tetap bisa dibandingkan
 * dengan total qty-nya.
 */
const nilai = (p: BarisPo) => p.items.reduce((n, i) => n + i.qty * (i.price ?? 0), 0);
const adaHarga = (p: BarisPo) => p.items.some((i) => i.price !== undefined);

const KOLOM: Kolom<BarisPo>[] = [
  { judul: 'Nomor PO', lebar: 20, nilai: (p) => p.poNumber },
  { judul: 'Tanggal dibuat', lebar: 16, format: 'waktu', nilai: (p) => p.createdAt },
  { judul: 'Mitra', lebar: 28, nilai: (p) => p.supplierOrCustomer },
  { judul: 'Status', lebar: 16, nilai: (p) => PO_STATUS_LABEL[p.status] },
  { judul: 'Tenggat', lebar: 14, format: 'tanggal', nilai: (p) => p.dueDate },
  { judul: 'Jumlah jenis item', lebar: 14, nilai: (p) => p.items.length },
  { judul: 'Item', lebar: 44, nilai: (p) => p.items.map((i) => `${i.name} (${i.qty} ${i.unit})`).join('; ') },
  { judul: 'Part number', lebar: 22, nilai: (p) => p.items.map((i) => i.partNumber ?? '–').join('; ') },
  { judul: 'Total qty', lebar: 12, nilai: (p) => p.totalQty },
  // Harga opsional: kolom dibiarkan kosong daripada menulis "0" yang terbaca
  // seolah PO-nya memang bernilai nol.
  { judul: 'Nilai (Rp)', lebar: 18, nilai: (p) => (adaHarga(p) ? nilai(p) : '') },
  { judul: 'DPR terkait', lebar: 24, nilai: (p) => p.dpr.map((d) => d.reportNumber).join(', ') },
  { judul: 'Status DPR terkait', lebar: 26, nilai: (p) => p.dpr.map((d) => STATUS_LABEL[d.status]).join(', ') },
  { judul: 'Dibuat oleh', lebar: 22, nilai: (p) => p.createdByName },
  { judul: 'Email sumber', lebar: 30, nilai: (p) => p.sourceEmail?.from ?? '' },
  { judul: 'Subjek email', lebar: 40, nilai: (p) => p.sourceEmail?.subject ?? '' },
  { judul: 'Catatan', lebar: 40, nilai: (p) => p.notes ?? '' },
];

/** Hasil filter daftar PO yang sedang aktif, semua halaman. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: 'Sesi berakhir.' }, { status: 401 });
  const izin = check(user, 'po.view');
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.reason }, { status: 403 });

  const sp: SP = Object.fromEntries(new URL(req.url).searchParams);
  const today = hariIni();
  const { dari, sampai } = bacaPeriode(sp, today);
  const f = { q: sp1(sp, 'q'), status: spBanyak(sp, 'status'), dari, sampai };
  // Ruang lingkup sama dengan halaman daftar PO (`po.view` sudah dicek di atas);
  // paginasinya dilewati supaya berkas memuat seluruh hasil filter, bukan
  // hanya halaman yang sedang dilihat.
  const rows = daftarPo(user, f, 1, Number.MAX_SAFE_INTEGER).items;
  const periode = dari || sampai ? [dari ?? 'awal', sampai ?? today] : ['semua-periode'];
  return buatExcel('Purchase Order', KOLOM, rows, namaBerkas('Purchase-Order', ...periode));
}
