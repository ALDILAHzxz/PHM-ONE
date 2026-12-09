import { NextResponse } from 'next/server';
import { check, isLintasDepartemen } from '@/lib/auth/permissions';
import { getUser } from '@/lib/auth/session';
import { DAMPAK_LABEL, JENIS_LABEL, SHIFT_LABEL, STATUS_LABEL } from '@/lib/constants';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { hariIni, keBaris, namaUser, saring, urutkan, type BarisLaporan } from '@/lib/data/repositories/reports';
import { ymd } from '@/lib/format';
import { bacaFilter, bacaPeriode, sp1, type SP } from '@/lib/report/query';
import { buatExcel, namaBerkas, type Kolom } from '@/lib/server/excel';

const KOLOM: Kolom<BarisLaporan>[] = [
  { judul: 'No. Report', lebar: 18, nilai: (r) => r.reportNumber },
  { judul: 'Waktu kejadian', lebar: 18, format: 'waktu', nilai: (r) => r.reportedAt },
  { judul: 'Department', nilai: (r) => r.departmentName },
  { judul: 'Section', nilai: (r) => r.section },
  { judul: 'Line / Area', nilai: (r) => r.locationName },
  { judul: 'Mesin', lebar: 22, nilai: (r) => r.machineName },
  { judul: 'Kategori', nilai: (r) => r.categoryName },
  { judul: 'Keterangan kategori', lebar: 30, nilai: (r) => r.categoryNote ?? '' },
  { judul: 'Shift', lebar: 10, nilai: (r) => (r.shift ? SHIFT_LABEL[r.shift] : '') },
  { judul: 'Part number', lebar: 18, nilai: (r) => r.partNumber ?? '' },
  { judul: 'Customer terdampak', lebar: 22, nilai: (r) => r.customerImpact ?? '' },
  { judul: 'Dampak', lebar: 22, nilai: (r) => r.dampak.map((d) => DAMPAK_LABEL[d]).join(', ') },
  { judul: 'Deskripsi', lebar: 50, nilai: (r) => r.description },
  { judul: 'Priority', lebar: 12, nilai: (r) => r.priority },
  { judul: 'Jenis', lebar: 14, nilai: (r) => JENIS_LABEL[r.jenis] },
  { judul: 'PIC Department', lebar: 22, nilai: (r) => r.picDepartments.join(', ') },
  { judul: 'Nama PIC', lebar: 26, nilai: (r) => r.picUsers.map((u) => u.name).join(', ') },
  { judul: 'Target selesai', lebar: 14, format: 'tanggal', nilai: (r) => r.dueDate },
  { judul: 'Aging (hari)', lebar: 12, nilai: (r) => r.aging },
  { judul: 'Lewat target (hari)', lebar: 16, nilai: (r) => r.lewatTarget },
  { judul: 'Part NG (pcs)', lebar: 14, nilai: (r) => r.ngQty ?? '' },
  { judul: 'Downtime (menit)', lebar: 16, nilai: (r) => r.downtimeMin ?? '' },
  { judul: 'Lini berhenti', lebar: 12, nilai: (r) => (r.lineStopped ? 'Ya' : 'Tidak') },
  { judul: 'Status', lebar: 20, nilai: (r) => STATUS_LABEL[r.status] },
  { judul: 'Overdue', lebar: 10, nilai: (r) => (r.overdue ? 'Ya' : 'Tidak') },
  { judul: 'Dibuat oleh', lebar: 20, nilai: (r) => r.createdByName },
  { judul: 'Root cause', lebar: 40, nilai: (r) => r.rootCause },
  { judul: 'Tindakan', lebar: 40, nilai: (r) => r.actionDescription },
  { judul: 'Tindakan korektif', lebar: 40, nilai: (r) => r.correctiveAction ?? '' },
  { judul: 'Tindakan preventif', lebar: 40, nilai: (r) => r.preventiveAction ?? '' },
  { judul: 'Tanggal selesai', lebar: 14, format: 'tanggal', nilai: (r) => r.completionDate },
  { judul: 'Divalidasi oleh', lebar: 20, nilai: (r) => namaUser(r.verifiedById) },
  { judul: 'Waktu validasi', lebar: 18, format: 'waktu', nilai: (r) => r.verifiedAt },
];

/**
 * Tiga halaman memakai ekspor ini (Dashboard, Analysis, Problem Report), jadi
 * nama berkasnya ikut halaman asalnya — kalau tidak, ketiganya mengunduh berkas
 * bernama sama dan tercampur di folder unduhan.
 */
const ASAL: Record<string, string> = { dashboard: 'Dashboard', analysis: 'Analysis', reports: 'Problem-Report' };

/** DPR-LIST-05: hasil filter saat ini, semua halaman, dalam ruang lingkup pengguna. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: 'Sesi berakhir.' }, { status: 401 });
  const izin = check(user, 'report.export');
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.reason }, { status: 403 });

  const sp: SP = Object.fromEntries(new URL(req.url).searchParams);
  const today = hariIni();
  const f = bacaFilter(sp, today);
  // Ruang lingkup sama dengan daftar Problem Report (ALR-01), agar isi berkas
  // persis sama dengan yang terlihat di layar saat filternya sama.
  const rows = urutkan(saring(user, f, undefined, 'baca'), f.urut).map((r) => keBaris(r, today));
  const lingkup = isLintasDepartemen(user) ? (f.dept ? namaDepartemen(f.dept) : 'Semua-Departemen') : namaDepartemen(user.departmentId);
  const { dari, sampai } = bacaPeriode(sp, today);
  const periode = dari || sampai ? [dari ?? 'awal', sampai ?? ymd(today)] : ['semua-periode'];
  return buatExcel('Problem Report', KOLOM, rows, namaBerkas(ASAL[sp1(sp, 'asal')] ?? 'Problem-Report', lingkup, ...periode));
}
