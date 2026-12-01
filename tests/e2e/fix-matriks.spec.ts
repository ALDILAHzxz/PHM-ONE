import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { masuk } from './bantu';

/**
 * FIX-14: setiap akun demo × setiap rute PRD §6.1, dibuka langsung dari URL.
 * Harapan ditulis ulang dari PRD §4.2/§6.1 (bukan diambil dari kode aplikasi).
 */
type Role = 'KARYAWAN' | 'LEADER' | 'KADEPT' | 'PIMPINAN' | 'ADMIN';
interface Akun {
  nik: string;
  role: Role;
  po: boolean;
}
const AKUN: Akun[] = [
  { nik: 'PHM-KRY-001', role: 'KARYAWAN', po: false },
  { nik: 'PHM-LDR-001', role: 'LEADER', po: false },
  { nik: 'PHM-KDP-001', role: 'KADEPT', po: false },
  { nik: 'PHM-LDR-002', role: 'LEADER', po: false },
  { nik: 'PHM-KDP-002', role: 'KADEPT', po: false },
  { nik: 'PHM-LDR-003', role: 'LEADER', po: true },
  { nik: 'PHM-KDP-003', role: 'KADEPT', po: false },
  { nik: 'PHM-LDR-005', role: 'LEADER', po: false },
  { nik: 'PHM-PMP-001', role: 'PIMPINAN', po: false },
  { nik: 'PHM-ADM-001', role: 'ADMIN', po: false },
];

const semua = () => true;
const roles = (...r: Role[]) => (a: Akun) => r.includes(a.role);
// Laporan uji r-uji-validasi-1: pelapor PHM-KRY-001 (Produksi), PIC Engineering + Citra.
const DETAIL_BOLEH = ['PHM-KRY-001', 'PHM-LDR-001', 'PHM-KDP-001', 'PHM-KDP-003', 'PHM-LDR-005', 'PHM-PMP-001', 'PHM-ADM-001'];

const RUTE: [string, (a: Akun) => boolean | 404][] = [
  ['/dashboard', semua],
  ['/mpr', semua],
  ['/reports', semua],
  ['/reports/new', roles('KARYAWAN', 'LEADER', 'KADEPT', 'ADMIN')],
  ['/reports/r-uji-validasi-1', (a) => DETAIL_BOLEH.includes(a.nik)],
  // Laporan ON PROGRESS: tidak bisa diubah siapa pun (DPR-FORM-05, hanya saat OPEN).
  ['/reports/r-uji-tangani-1/edit', () => false],
  ['/validasi', roles('KADEPT', 'PIMPINAN')],
  ['/jarwo', semua],
  ['/my-problem', roles('KARYAWAN', 'LEADER', 'KADEPT')],
  ['/analysis', roles('LEADER', 'KADEPT', 'PIMPINAN', 'ADMIN')],
  ['/purchasing/po', (a) => a.po || a.role === 'PIMPINAN' || a.role === 'ADMIN'],
  ['/purchasing/po/new', (a) => (a.po && a.role !== 'PIMPINAN') || a.role === 'ADMIN'],
  ['/purchasing/po/po-1', (a) => a.po || a.role === 'PIMPINAN' || a.role === 'ADMIN'],
  ['/admin/master', roles('ADMIN')],
  ['/admin/pengguna', roles('ADMIN')],
  ['/admin/audit', roles('ADMIN')],
  ['/admin/pengaturan', roles('ADMIN')],
  ['/bantuan', semua],
  ['/notifikasi', semua],
  ['/ganti-sandi', semua],
  ['/pesanan', () => 404],
  ['/sistem/status', () => 404],
];

const hasil: Record<string, Record<string, string>> = {};

for (const a of AKUN)
  test(`FIX-14: ${a.nik} (${a.role}) × ${RUTE.length} rute`, async ({ page }) => {
    await masuk(page, a.nik);
    const salah: string[] = [];
    hasil[a.nik] = {};
    for (const [url, harap] of RUTE) {
      const r = await page.request.get(url, { maxRedirects: 0 });
      const lok = r.headers()['location'] ?? '';
      const nyata = r.status() === 200 ? 'boleh' : r.status() === 404 ? '404' : /tidak-berwenang/.test(lok) ? 'ditolak' : `${r.status()} ${lok}`;
      const h = harap(a);
      const ingin = h === 404 ? '404' : h ? 'boleh' : 'ditolak';
      hasil[a.nik][url] = nyata === ingin ? (nyata === 'boleh' ? '✅' : nyata === 'ditolak' ? '⛔' : '404') : `❌ ${nyata}`;
      if (nyata !== ingin) salah.push(`${url}: ingin ${ingin}, nyata ${nyata}`);
    }
    expect(salah, salah.join('\n')).toEqual([]);
  });

test.afterAll(() => {
  const kepala = `| Rute | ${AKUN.map((a) => `${a.nik}<br>${a.role}`).join(' | ')} |\n|---|${AKUN.map(() => ':-:').join('|')}|\n`;
  const baris = RUTE.map(([u]) => `| \`${u}\` | ${AKUN.map((a) => hasil[a.nik]?.[u] ?? '–').join(' | ')} |`).join('\n');
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/matriks-akses.md', kepala + baris + '\n');
});
