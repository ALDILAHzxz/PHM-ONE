import { NextResponse } from 'next/server';
import { check } from '@/lib/auth/permissions';
import { getUser } from '@/lib/auth/session';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { deptMpr, sumberMpr } from '@/lib/data/repositories/mpr';
import { hariIni, namaUser } from '@/lib/data/repositories/reports';
import { fmtBulan, fmtDurasi, ym } from '@/lib/format';
import * as M from '@/lib/mpr';
import { bacaFilter, sp1, type SP } from '@/lib/report/query';
import { buatExcel, namaAman } from '@/lib/server/excel';

/** MPR-04: satu lembar berisi KPI dan semua peringkat bulan terpilih. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: 'Sesi berakhir.' }, { status: 401 });
  const izin = check(user, 'report.export');
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.reason }, { status: 403 });
  const sp: SP = Object.fromEntries(new URL(req.url).searchParams);
  const today = hariIni();
  const bulan = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp1(sp, 'bulan')) ? sp1(sp, 'bulan') : ym(today);
  const f = bacaFilter(sp, today);
  const s = sumberMpr(user, f);
  const dept = deptMpr(user, f.dept);
  const { kini, lalu } = M.kpiDuaBulan(s, bulan);
  const jam = (n: number | null) => fmtDurasi(n);
  const deptU = (id: string) => namaDepartemen(s.deptUser(id) ?? '');

  type Baris = [string, string, string | number, string | number, string];
  const rows: Baris[] = [
    ['KPI', 'Problem masuk', kini.masuk, lalu.masuk, ''],
    ['KPI', 'Selesai tervalidasi', kini.selesai, lalu.selesai, ''],
    ['KPI', 'Masih terbuka', kini.terbuka, lalu.terbuka, ''],
    ['KPI', 'Median waktu tanggap', jam(kini.medianTanggap), jam(lalu.medianTanggap), ''],
    ['KPI', 'Median waktu selesai', jam(kini.medianSelesai), jam(lalu.medianSelesai), ''],
    ['KPI', 'Tertutup sendiri', kini.tertutupSendiri, lalu.tertutupSendiri, 'Tidak dimungkinkan: setiap penyelesaian wajib divalidasi Kadept.'],
    ...M.terbaikUser(s, bulan).map((x, i): Baris => [`The Best Performance (pengguna) #${i + 1}`, namaUser(x.userId) ?? '', x.n, jam(x.medianJam), deptU(x.userId)]),
    ...M.terbaikDept(s, bulan).map((x, i): Baris => [`The Best Performance (department) #${i + 1}`, namaDepartemen(x.departmentId), x.n, jam(x.medianJam), '']),
    ...M.peringkatDept(s, bulan).map((x, i): Baris => [`Peringkat department #${i + 1}`, namaDepartemen(x.departmentId), x.selesai, x.masuk, `${Math.round(x.rasio)}% tervalidasi`]),
    ...M.palingResponsif(s, bulan).map((x, i): Baris => [`Paling responsif #${i + 1}`, namaUser(x.userId) ?? '', x.n, jam(x.medianJam), deptU(x.userId)]),
    ...M.penyelesai(s, bulan).slice(0, 10).map((x, i): Baris => [`Paling banyak menyelesaikan #${i + 1}`, namaUser(x.userId) ?? '', x.n, jam(x.medianJam), deptU(x.userId)]),
  ];
  return buatExcel(
    `MPR ${fmtBulan(bulan)}`,
    [
      { judul: 'Bagian', lebar: 36, nilai: (r: Baris) => r[0] },
      { judul: 'Nama', lebar: 28, nilai: (r) => r[1] },
      { judul: 'Nilai', lebar: 16, nilai: (r) => r[2] },
      { judul: 'Pembanding / median', lebar: 22, nilai: (r) => r[3] },
      { judul: 'Keterangan', lebar: 50, nilai: (r) => r[4] },
    ],
    rows,
    `MPR_${dept ? namaAman(namaDepartemen(dept)) : 'Semua-Departemen'}_${bulan}.xlsx`,
  );
}
