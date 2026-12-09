import { NextResponse } from 'next/server';
import { check } from '@/lib/auth/permissions';
import { getUser } from '@/lib/auth/session';
import { saringAudit } from '@/lib/data/repositories/audit';
import { hariIni } from '@/lib/data/repositories/reports';
import { bacaPeriode, sp1, spBanyak, type SP } from '@/lib/report/query';
import { buatExcel, namaBerkas } from '@/lib/server/excel';
import { nilaiAudit } from '@/lib/audit-tampil';

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false, error: 'Sesi berakhir.' }, { status: 401 });
  const izin = check(user, 'admin.access');
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.reason }, { status: 403 });
  const sp: SP = Object.fromEntries(new URL(req.url).searchParams);
  const today = hariIni();
  const { dari, sampai } = bacaPeriode(sp, today);
  const rows = saringAudit({ q: sp1(sp, 'q'), aksi: spBanyak(sp, 'aksi'), pelaku: sp1(sp, 'pelaku'), dari, sampai });
  return buatExcel(
    'Audit log',
    [
      { judul: 'Waktu', lebar: 18, format: 'waktu', nilai: (a) => a.createdAt },
      { judul: 'Pelaku', lebar: 24, nilai: (a) => a.actorName },
      { judul: 'Aksi', lebar: 22, nilai: (a) => a.action },
      { judul: 'Entitas', lebar: 18, nilai: (a) => a.entity },
      { judul: 'Nama', lebar: 24, nilai: (a) => a.entityName ?? a.entityId },
      { judul: 'Nilai lama', lebar: 40, nilai: (a) => nilaiAudit(a.oldValue) },
      { judul: 'Nilai baru', lebar: 40, nilai: (a) => nilaiAudit(a.newValue) },
    ],
    rows,
    namaBerkas('Audit', today),
  );
}
