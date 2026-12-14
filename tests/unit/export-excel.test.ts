/**
 * Ekspor Excel diperiksa dengan membuka berkasnya, bukan dengan memercayai
 * rutenya.
 *
 * `excel.test.ts` menguji pembangun berkasnya sendiri. Berkas ini menguji
 * keempat rute ekspor dari ujung ke ujung: rute dipanggil dengan filter yang
 * sama seperti yang dikirim halamannya, hasilnya dibuka kembali dengan ExcelJS,
 * lalu judul kolom, lebar kolom, sel tanggal, jumlah baris, dan nama berkasnya
 * dibandingkan dengan data yang sama yang dibaca halaman. Berkas yang "ada"
 * tapi berisi tanggal berupa teks atau baris yang tidak cocok dengan filter
 * tetap berkas yang rusak bagi orang yang membukanya di Excel.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Instans, seedDb } from '@/lib/data/store';
import { StoreMemory } from '@/lib/data/store/memory';
import { daftarPo } from '@/lib/data/repositories/po';
import { hariIni, saring } from '@/lib/data/repositories/reports';
import { bacaFilter } from '@/lib/report/query';
import { seriExcel } from '@/lib/server/excel';
import type { SessionUser } from '@/lib/types';

const SEED_HARI = '2026-12-03';

/** Pengguna sesi aktif; diganti tiap kasus uji, dibaca oleh mock di bawah. */
let sesiAktif: SessionUser | null = null;

vi.mock('@/lib/auth/session', () => ({
  getUser: async () => sesiAktif,
  getUserBaca: async () => sesiAktif,
}));

let db!: () => ReturnType<typeof seedDb>;
const sesi = (nik: string): SessionUser => {
  const u = db().users.find((x) => x.nik === nik);
  if (!u) throw new Error(`Pengguna seed ${nik} tidak ada`);
  return {
    id: u.id, nik: u.nik, name: u.name, role: u.role, departmentId: u.departmentId,
    section: u.section, canManagePo: u.canManagePo, mustChangePassword: false, onboardingShownAt: null, onboardingCompletedAt: null,
  };
};

let GET_REPORTS: (r: Request) => Promise<Response>;
let GET_MPR: (r: Request) => Promise<Response>;
let GET_AUDIT: (r: Request) => Promise<Response>;
let GET_PO: (r: Request) => Promise<Response>;

beforeAll(async () => {
  process.env.SEED_TODAY = SEED_HARI;
  process.env.DEMO_MODE = 'true';
  const inst = new Instans(new StoreMemory(), seedDb);
  (globalThis as { __phmInstans?: Instans }).__phmInstans = inst;
  await inst.pastikan();
  db = () => inst.db!;
  // Rute diimpor setelah mock terpasang dan store siap.
  GET_REPORTS = (await import('@/app/api/export/reports/route')).GET;
  GET_MPR = (await import('@/app/api/export/mpr/route')).GET;
  GET_AUDIT = (await import('@/app/api/export/audit/route')).GET;
  GET_PO = (await import('@/app/api/export/po/route')).GET;
});

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Nama berkas dari header `Content-Disposition`. */
function namaBerkasDari(res: Response): string {
  const cd = res.headers.get('Content-Disposition') ?? '';
  return /filename="([^"]+)"/.exec(cd)?.[1] ?? '';
}

interface Dibuka {
  nama: string;
  sheet: string;
  judul: string[];
  lebar: (number | undefined)[];
  /** Baris data saja, tanpa baris judul. */
  baris: ExcelJS.Row[];
  ws: ExcelJS.Worksheet;
}

/** Benar-benar membuka berkasnya kembali; gagal kalau arsipnya tidak sah. */
async function buka(res: Response): Promise<Dibuka> {
  expect(res.status, await teksGalat(res)).toBe(200);
  expect(res.headers.get('Content-Type')).toBe(XLSX);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await res.arrayBuffer()) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  const judul = (ws.getRow(1).values as unknown[]).slice(1).map((v) => String(v ?? ''));
  const baris: ExcelJS.Row[] = [];
  ws.eachRow((row, n) => {
    if (n > 1) baris.push(row);
  });
  return { nama: namaBerkasDari(res), sheet: ws.name, judul, lebar: ws.columns.map((c) => c.width), baris, ws };
}

const teksGalat = async (res: Response) => (res.ok ? '' : `${res.status} ${await res.clone().text()}`);

/** Sel tanggal wajib berupa angka seri + numFmt, bukan teks. */
function cekSelTanggal(d: Dibuka, judul: string, pola: RegExp) {
  const kolom = d.judul.indexOf(judul) + 1;
  expect(kolom, `kolom "${judul}" tidak ada`).toBeGreaterThan(0);
  expect(d.ws.getColumn(kolom).numFmt).toMatch(pola);
  const terisi = d.baris.map((r) => r.getCell(kolom).value).filter((v) => v !== '' && v !== null);
  expect(terisi.length, `kolom "${judul}" seluruhnya kosong, sel tanggalnya tidak teruji`).toBeGreaterThan(0);
  for (const v of terisi) {
    // ExcelJS mengembalikan Date untuk sel bertipe tanggal; yang penting
    // bukan string, karena string tidak bisa diurutkan sebagai tanggal.
    expect(typeof v === 'number' || v instanceof Date, `"${judul}" berisi teks: ${String(v)}`).toBe(true);
  }
}

const url = (jalan: string, q = '') => new Request(`http://localhost:3000${jalan}${q}`);

describe('seriExcel', () => {
  it('hari ke-0 Excel adalah 30 Des 1899', () => {
    expect(seriExcel('1900-01-01')).toBeCloseTo(2.5, 6);
    expect(seriExcel('2026-12-09')).toBeCloseTo(46365.5, 6);
  });

  it('tanggal tanpa jam dibaca tengah hari, tidak pernah tergeser hari', () => {
    // Bagian bulatnya = nomor hari; .5 menandai tengah hari.
    expect(Math.floor(seriExcel('2026-12-09')!)).toBe(46365);
    expect(Math.floor(seriExcel('2026-01-01')!)).toBe(46023);
  });

  it('instan dibaca sebagai jam dinding WIB', () => {
    // 03.00 UTC = 10.00 WIB → bagian pecahannya 10/24.
    const s = seriExcel('2026-12-09T03:00:00.000Z')!;
    expect(s - Math.floor(s)).toBeCloseTo(10 / 24, 6);
  });

  it('kosong dan tidak sah menjadi null, bukan NaN', () => {
    expect(seriExcel(null)).toBeNull();
    expect(seriExcel('')).toBeNull();
    expect(seriExcel('bukan tanggal')).toBeNull();
  });
});

describe('ekspor Problem Report', () => {
  it('berisi semua baris hasil filter, bukan hanya satu halaman', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_REPORTS(url('/api/export/reports', '?asal=reports&page=2&size=10')));
    const f = bacaFilter({}, SEED_HARI);
    const diharapkan = saring(sesiAktif, f, undefined, 'baca').length;
    expect(diharapkan).toBeGreaterThan(10);
    expect(d.baris.length).toBe(diharapkan);
  });

  it('judul kolom berbahasa Indonesia dan lebarnya wajar', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_REPORTS(url('/api/export/reports')));
    expect(d.sheet).toBe('Problem Report');
    expect(d.judul.slice(0, 6)).toEqual(['No. Report', 'Waktu kejadian', 'Department', 'Section', 'Line / Area', 'Mesin']);
    expect(d.judul).toContain('Target selesai');
    expect(d.judul).toContain('Tindakan preventif');
    // Tidak ada judul yang masih berupa nama bidang data.
    expect(d.judul.filter((j) => /[a-z][A-Z]|_/.test(j))).toEqual([]);
    for (const [i, w] of d.lebar.entries()) {
      expect(w, `kolom "${d.judul[i]}" tanpa lebar`).toBeGreaterThanOrEqual(10);
      expect(w, `kolom "${d.judul[i]}" terlalu lebar`).toBeLessThanOrEqual(60);
    }
  });

  it('tanggal menjadi sel tanggal Excel, bukan teks', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_REPORTS(url('/api/export/reports')));
    cekSelTanggal(d, 'Waktu kejadian', /hh:mm/);
    cekSelTanggal(d, 'Target selesai', /^dd\/mm\/yyyy$/);
  });

  it('judul baris pertama dibekukan dan diberi autofilter', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_REPORTS(url('/api/export/reports')));
    expect(d.ws.getRow(1).font?.bold).toBe(true);
    expect(d.ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(d.ws.autoFilter).toBeTruthy();
  });

  it('filter status benar-benar mempersempit isi berkas', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const semua = await buka(await GET_REPORTS(url('/api/export/reports')));
    const d = await buka(await GET_REPORTS(url('/api/export/reports', '?status=OPEN')));
    expect(d.baris.length).toBeGreaterThan(0);
    expect(d.baris.length).toBeLessThan(semua.baris.length);
    const kol = d.judul.indexOf('Status') + 1;
    for (const r of d.baris) expect(r.getCell(kol).value).toBe('OPEN');
  });

  it('nama berkas menyebut halaman asal, lingkup, dan periode', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    for (const [asal, pola] of [
      ['dashboard', /^PHM-ONE_Dashboard_/],
      ['analysis', /^PHM-ONE_Analysis_/],
      ['reports', /^PHM-ONE_Problem-Report_/],
      ['', /^PHM-ONE_Problem-Report_/],
    ] as const) {
      const res = await GET_REPORTS(url('/api/export/reports', asal ? `?asal=${asal}` : ''));
      const nama = namaBerkasDari(res);
      expect(nama, `asal=${asal}`).toMatch(pola);
      expect(nama).toMatch(/_semua-periode\.xlsx$/);
    }
    const rentang = namaBerkasDari(
      await GET_REPORTS(url('/api/export/reports', '?asal=dashboard&periode=rentang&dari=2026-11-01&sampai=2026-11-30')),
    );
    expect(rentang).toBe('PHM-ONE_Dashboard_Semua-Departemen_2026-11-01_2026-11-30.xlsx');
  });

  it('berkas hanya memuat data dalam lingkup pengguna', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const semua = await buka(await GET_REPORTS(url('/api/export/reports')));
    const nomor = (d: Dibuka) => d.baris.map((r) => String(r.getCell(d.judul.indexOf('No. Report') + 1).value));

    sesiAktif = sesi('PHM-LDR-001');
    const ldr = sesiAktif;
    const d = await buka(await GET_REPORTS(url('/api/export/reports')));
    // Leader terbatas satu departemen, jadi isinya himpunan bagian yang benar.
    expect(d.baris.length).toBeGreaterThan(0);
    expect(d.baris.length).toBeLessThan(semua.baris.length);
    const semuaNomor = new Set(nomor(semua));
    for (const n of nomor(d)) expect(semuaNomor.has(n)).toBe(true);

    // Diperiksa terhadap isi berkasnya sendiri: tiap baris wajib departemen
    // sendiri atau departemennya tercantum sebagai PIC.
    const dept = db().departments.find((x) => x.id === ldr.departmentId)!.name;
    const kDept = d.judul.indexOf('Department') + 1;
    const kPic = d.judul.indexOf('PIC Department') + 1;
    for (const r of d.baris) {
      const pemilik = String(r.getCell(kDept).value);
      const pic = String(r.getCell(kPic).value ?? '');
      expect(pemilik === dept || pic.includes(dept), `${pemilik} / PIC ${pic} di luar lingkup ${dept}`).toBe(true);
    }
  });

  it('tanpa izin ekspor ditolak 403, bukan berkas kosong', async () => {
    sesiAktif = sesi('PHM-KRY-001');
    const res = await GET_REPORTS(url('/api/export/reports'));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false });
  });

  it('tanpa sesi ditolak 401', async () => {
    sesiAktif = null;
    expect((await GET_REPORTS(url('/api/export/reports'))).status).toBe(401);
  });
});

describe('ekspor MPR', () => {
  it('memuat KPI dan peringkat bulan yang diminta', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_MPR(url('/api/export/mpr', '?bulan=2026-11')));
    expect(d.judul).toEqual(['Bagian', 'Nama', 'Nilai', 'Pembanding / median', 'Keterangan']);
    const bagian = d.baris.map((r) => String(r.getCell(1).value));
    expect(bagian.filter((b) => b === 'KPI').length).toBe(6);
    expect(bagian.some((b) => b.startsWith('Peringkat department'))).toBe(true);
    expect(bagian.some((b) => b.startsWith('The Best Performance'))).toBe(true);
    expect(d.nama).toBe('PHM-ONE_MPR_Semua-Departemen_2026-11.xlsx');
  });

  it('bulan tidak sah jatuh ke bulan berjalan, bukan galat', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    const d = await buka(await GET_MPR(url('/api/export/mpr', '?bulan=2026-99')));
    expect(d.nama).toBe('PHM-ONE_MPR_Semua-Departemen_2026-12.xlsx');
  });

  it('karyawan ditolak', async () => {
    sesiAktif = sesi('PHM-KRY-001');
    expect((await GET_MPR(url('/api/export/mpr'))).status).toBe(403);
  });
});

describe('ekspor Audit log', () => {
  it('waktu menjadi sel tanggal dan nama berkas memuat tanggalnya', async () => {
    sesiAktif = sesi('PHM-ADM-001');
    const d = await buka(await GET_AUDIT(url('/api/export/audit')));
    expect(d.judul).toEqual(['Waktu', 'Pelaku', 'Aksi', 'Entitas', 'Nama', 'Nilai lama', 'Nilai baru']);
    cekSelTanggal(d, 'Waktu', /hh:mm/);
    // Nama berkas memakai hari berjalan, bukan tanggal seed.
    expect(d.nama).toBe(`PHM-ONE_Audit_${hariIni()}.xlsx`);
  });

  it('hanya admin yang boleh', async () => {
    sesiAktif = sesi('PHM-PMP-001');
    expect((await GET_AUDIT(url('/api/export/audit'))).status).toBe(403);
  });
});

describe('ekspor Purchase Order', () => {
  it('memuat semua PO hasil filter dengan item dan DPR terkaitnya', async () => {
    sesiAktif = sesi('PHM-ADM-001');
    const d = await buka(await GET_PO(url('/api/export/po', '?page=2&size=5')));
    expect(d.sheet).toBe('Purchase Order');
    expect(d.judul.slice(0, 5)).toEqual(['Nomor PO', 'Tanggal dibuat', 'Mitra', 'Status', 'Tenggat']);
    const diharapkan = daftarPo(sesiAktif, { q: '', status: [], dari: null, sampai: null }, 1, Number.MAX_SAFE_INTEGER).total;
    expect(diharapkan).toBeGreaterThan(0);
    expect(d.baris.length).toBe(diharapkan);
    cekSelTanggal(d, 'Tenggat', /^dd\/mm\/yyyy$/);
    cekSelTanggal(d, 'Tanggal dibuat', /hh:mm/);
    // Total qty selalu angka, supaya bisa dijumlah di Excel.
    const kolQty = d.judul.indexOf('Total qty') + 1;
    for (const r of d.baris) expect(typeof r.getCell(kolQty).value).toBe('number');
    expect(d.nama).toBe('PHM-ONE_Purchase-Order_semua-periode.xlsx');
  });

  it('filter status mempersempit isi berkas', async () => {
    sesiAktif = sesi('PHM-ADM-001');
    const d = await buka(await GET_PO(url('/api/export/po', '?status=DRAFT')));
    const kol = d.judul.indexOf('Status') + 1;
    for (const r of d.baris) expect(r.getCell(kol).value).toBe('DRAFT');
  });

  it('nilai rupiah berupa angka bila harga ada, kosong bila tidak', async () => {
    sesiAktif = sesi('PHM-ADM-001');
    const d = await buka(await GET_PO(url('/api/export/po')));
    const kol = d.judul.indexOf('Nilai (Rp)') + 1;
    const isi = d.baris.map((r) => r.getCell(kol).value);
    expect(isi.some((v) => typeof v === 'number' && v > 0)).toBe(true);
    for (const v of isi) expect(typeof v === 'number' || v === '' || v === null).toBe(true);
  });

  it('tanpa akses PO ditolak', async () => {
    sesiAktif = sesi('PHM-KRY-001');
    expect((await GET_PO(url('/api/export/po'))).status).toBe(403);
  });
});
