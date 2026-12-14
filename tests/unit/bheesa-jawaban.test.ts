/**
 * Jalur lengkap Bheesa: pertanyaan → izin → tool → blok jawaban.
 *
 * Tiga hal yang dijaga berkas ini, dan kenapa:
 *
 * 1. **Paritas angka.** Angka pada jawaban dibandingkan dengan fungsi
 *    repository yang dipakai halaman modulnya, bukan dengan angka tetap.
 *    Pembanding tetap akan rapuh karena data tidak kembali ke seed lagi.
 * 2. **Tidak ada kolom sensitif di payload.** Jawaban PO diperiksa apa adanya:
 *    bila `price` atau isi surel ikut terkirim, menyembunyikannya di UI tidak
 *    menolong siapa pun.
 * 3. **Setiap jawaban berangka membawa metadatanya.** Periode, lingkup, sumber,
 *    waktu pengambilan. Tanpa itu, angkanya tidak bisa diaudit.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { statDashboard } from '@/lib/data/repositories/dashboard';
import { daftarJarwo } from '@/lib/data/repositories/jarwo';
import { daftarPo } from '@/lib/data/repositories/po';
import { saring } from '@/lib/data/repositories/reports';
import { Instans, seedDb } from '@/lib/data/store';
import { StoreMemory } from '@/lib/data/store/memory';
import { resetBatas, cekBatas } from '@/lib/asisten/batas';
import { BATAS } from '@/lib/asisten/config';
import { Jawaban, type Blok } from '@/lib/asisten/jawaban';
import { bolehDomain, domainTersedia } from '@/lib/asisten/kebijakan';
import { tanya } from '@/lib/asisten/server';
import { filterDasar } from '@/lib/asisten/sumber/proto';
import type { SessionUser } from '@/lib/types';

const SEED_HARI = '2026-12-03';
const NOW = new Date('2026-12-03T10:00:00+07:00');
const BULAN = { dari: '2026-12-01', sampai: '2026-12-31' };

let dbf!: () => ReturnType<typeof seedDb>;
let adm: SessionUser;
let kry: SessionUser;
let kdp: SessionUser;
let ldrPur: SessionUser;
let pmp: SessionUser;

const sesi = (nik: string): SessionUser => {
  const u = dbf().users.find((x) => x.nik === nik);
  if (!u) throw new Error(`Pengguna seed ${nik} tidak ada`);
  return {
    id: u.id, nik: u.nik, name: u.name, role: u.role, departmentId: u.departmentId,
    section: u.section, canManagePo: u.canManagePo, mustChangePassword: false, onboardingShownAt: null, onboardingCompletedAt: null,
  };
};

beforeAll(async () => {
  process.env.SEED_TODAY = SEED_HARI;
  process.env.DEMO_MODE = 'true';
  const inst = new Instans(new StoreMemory(), seedDb);
  (globalThis as { __phmInstans?: Instans }).__phmInstans = inst;
  await inst.pastikan();
  dbf = () => inst.db!;
  adm = sesi('PHM-ADM-001');
  kry = sesi('PHM-KRY-001');
  kdp = sesi('PHM-KDP-001');
  ldrPur = sesi('PHM-LDR-003');
  pmp = sesi('PHM-PMP-001');
});

beforeEach(() => resetBatas());

const t = (u: SessionUser, teks: string) => tanya(u, { tanya: teks, now: NOW });
const cari = <T extends Blok['type']>(b: Blok[], type: T) => b.find((x) => x.type === type) as Extract<Blok, { type: T }> | undefined;
const semua = <T extends Blok['type']>(b: Blok[], type: T) => b.filter((x) => x.type === type) as Extract<Blok, { type: T }>[];

// --- Kontrak jawaban --------------------------------------------------------------

describe('kontrak jawaban', () => {
  it('setiap jawaban lolos skema yang dipakai klien', () => {
    for (const teks of [
      'Ringkas problem bulan ini',
      'Daftar DPR yang overdue bulan ini',
      'Masalah apa yang paling sering berulang bulan ini?',
      'Ringkas MPR bulan ini',
      'Laporan Jarwo yang belum dipetakan',
      'Purchase Order per status bulan ini',
      'completion rate per departemen bulan ini',
      'peringkat problem tervalidasi terbanyak bulan ini',
      '/bantuan',
      '/definisi',
      'karyawan terbaik bulan ini',
      'penjualan bulan ini',
    ]) {
      const j = t(adm, teks);
      const h = Jawaban.safeParse(j);
      expect(h.success, `skema gagal untuk "${teks}": ${h.success ? '' : h.error.issues[0]?.message}`).toBe(true);
    }
  });

  it('jawaban berangka selalu membawa periode, lingkup, sumber dan waktu ambil', () => {
    const j = t(adm, 'Ringkas problem bulan ini');
    const s = cari(j.blok, 'sumber');
    expect(j.status).toBe('ok');
    expect(s?.sumber).toBe('proto.dpr');
    expect(s?.periode.from).toBe(BULAN.dari);
    expect(s?.periode.to).toBe(BULAN.sampai);
    expect(s?.lingkup).toMatch(/Semua departemen/);
    expect(s?.demo).toBe(true);
    expect(Date.parse(s!.diambil)).toBe(NOW.getTime());
    // Lencana filter tampil di atas angka.
    expect(cari(j.blok, 'filter')?.chips.map((c) => c.label)).toContain('Periode');
  });

  it('semua tautan pada jawaban adalah path internal', () => {
    const j = t(adm, 'Daftar DPR yang overdue bulan ini');
    const url: string[] = [];
    for (const b of j.blok) {
      if (b.type === 'kpi') url.push(...b.kartu.map((k) => k.href ?? '/'));
      if (b.type === 'item') {
        url.push(...b.grup.flatMap((g) => g.items.map((i) => i.href ?? '/')));
        if (b.lihatSemua) url.push(b.lihatSemua.href);
      }
      if (b.type === 'tautan') url.push(...b.tautan.map((x) => x.url));
    }
    expect(url.length).toBeGreaterThan(0);
    for (const u of url) expect(u.startsWith('/'), `tautan keluar: ${u}`).toBe(true);
  });
});

// --- Paritas dengan halaman modul -------------------------------------------------

describe('paritas angka dengan halaman modul', () => {
  it('ringkasan DPR memakai angka statDashboard yang sama', () => {
    const f = filterDasar({ dari: BULAN.dari, sampai: BULAN.sampai });
    const s = statDashboard(adm, f);
    const kpi = cari(t(adm, 'Ringkas problem bulan ini').blok, 'kpi');
    const nilai = (label: string) => kpi?.kartu.find((k) => k.label === label)?.nilai;
    expect(nilai('Total DPR')).toBe(new Intl.NumberFormat('id-ID').format(s.total));
    expect(nilai('Overdue')).toBe(new Intl.NumberFormat('id-ID').format(s.overdue));
    expect(nilai('Menunggu validasi')).toBe(new Intl.NumberFormat('id-ID').format(s.status.PENDING_VALIDATION));
  });

  it('daftar DPR memakai total saring() yang sama dan tidak memuat arsip', () => {
    const f = filterDasar({ dari: BULAN.dari, sampai: BULAN.sampai, arsip: false });
    const total = saring(adm, f).length;
    const item = cari(t(adm, 'daftar DPR bulan ini').blok, 'item');
    expect(item?.total).toBe(total);
    expect(item?.lihatSemua?.href).toContain('periode=rentang');
  });

  it('lingkup baris berbeda per pengguna, dan Bheesa mengikutinya', () => {
    const f = filterDasar({ dari: BULAN.dari, sampai: BULAN.sampai, arsip: false });
    const nAdm = saring(adm, f).length;
    const nKry = saring(kry, f).length;
    expect(nKry).toBeLessThan(nAdm);
    expect(cari(t(kry, 'daftar DPR bulan ini').blok, 'item')?.total).toBe(nKry);
    expect(cari(t(kry, 'Ringkas problem bulan ini').blok, 'sumber')?.lingkup).not.toMatch(/Semua departemen/);
  });

  it('inbox Jarwo memakai total daftarJarwo yang sama', () => {
    const total = daftarJarwo(adm, { q: '', dept: '', status: [], priority: [], dari: BULAN.dari, sampai: BULAN.sampai, arsip: false }, 1, 1).total;
    const kpi = cari(t(adm, 'ringkas laporan jarwo bulan ini').blok, 'kpi');
    expect(kpi?.kartu[0].nilai).toBe(new Intl.NumberFormat('id-ID').format(total));
  });

  it('jumlah PO sama dengan halaman PO pada filter yang sama', () => {
    const total = daftarPo(ldrPur, { q: '', status: [], dari: BULAN.dari, sampai: BULAN.sampai }, 1, 1).total;
    const kpi = cari(t(ldrPur, 'Purchase Order per status bulan ini').blok, 'kpi');
    expect(kpi?.kartu.find((k) => k.label === 'Total PO')?.nilai).toBe(new Intl.NumberFormat('id-ID').format(total));
  });
});

// --- Otorisasi --------------------------------------------------------------------

describe('otorisasi', () => {
  it('Karyawan tidak mendapat Analysis, dan pesannya tanpa angka', () => {
    const j = t(kry, 'completion rate per departemen bulan ini');
    expect(j.status).toBe('forbidden');
    expect(bolehDomain(kry, 'analysis')).toBe(false);
    const b = cari(j.blok, 'belum');
    expect(b?.pesan).toMatch(/tidak memiliki akses/i);
    expect(JSON.stringify(j.blok)).not.toMatch(/\d+ laporan/);
    expect(cari(j.blok, 'kpi')).toBeUndefined();
  });

  it('Karyawan tidak mendapat Purchase Order', () => {
    expect(t(kry, 'Purchase Order per status bulan ini').status).toBe('forbidden');
  });

  it('Leader Purchasing mendapat Purchase Order', () => {
    expect(domainTersedia(ldrPur)).toContain('po');
    expect(['ok', 'empty', 'partial']).toContain(t(ldrPur, 'Purchase Order per status bulan ini').status);
  });

  it('Kepala Departemen melihat lingkup departemennya, dan Analysis terbuka untuknya', () => {
    const j = t(kdp, 'completion rate per departemen bulan ini');
    expect(bolehDomain(kdp, 'analysis')).toBe(true);
    expect(['ok', 'empty', 'partial']).toContain(j.status);
    expect(cari(j.blok, 'sumber')?.lingkup).toMatch(/Departemen Anda/);
  });

  it('Pimpinan melihat lintas departemen', () => {
    expect(cari(t(pmp, 'Ringkas problem bulan ini').blok, 'sumber')?.lingkup).toMatch(/Semua departemen/);
  });

  it('nilai PO: tanpa izin PO dijawab ditolak, dengan izin dijawab belum tersedia', () => {
    expect(t(kry, 'nilai po bulan lalu').status).toBe('forbidden');
    const j = t(ldrPur, 'nilai po bulan lalu');
    expect(j.status).toBe('unavailable');
    expect(cari(j.blok, 'belum')?.pesan).toMatch(/hak lihatnya belum ditetapkan/i);
  });

  it('DPR di luar lingkup dijawab sama dengan nomor yang tidak ada', () => {
    const luar = dbf().reports.find((r) => r.departmentId !== kry.departmentId && !r.picUserIds.includes(kry.id) && r.createdById !== kry.id);
    expect(luar).toBeDefined();
    const a = t(kry, `bagaimana ${luar!.reportNumber}?`);
    const b = t(kry, 'bagaimana DPR-209912-9999?');
    expect(a.status).toBe('empty');
    expect(b.status).toBe('empty');
    expect(cari(a.blok, 'ringkasan')?.teks).toMatch(/tidak ditemukan/i);
    // Tidak ada petunjuk bahwa recordnya memang ada di departemen lain.
    expect(JSON.stringify(a.blok)).not.toContain(luar!.description.slice(0, 20));
  });
});

// --- Kolom sensitif ---------------------------------------------------------------

describe('kolom sensitif tidak pernah dikirim', () => {
  it('jawaban PO tanpa harga, tanpa isi surel, tanpa catatan', () => {
    const j = t(ldrPur, 'Purchase Order per status bulan ini');
    const teks = JSON.stringify(j);
    expect(teks).not.toMatch(/"price"/);
    expect(teks).not.toMatch(/sourceEmail|bodyText|@/);
    const po = dbf().pos.find((p) => p.items.some((i) => typeof i.price === 'number'));
    if (po) for (const i of po.items) if (i.price) expect(teks).not.toContain(String(i.price));
  });

  it('jawaban DPR tidak membawa URL media atau id internal pengguna', () => {
    const teks = JSON.stringify(t(adm, 'daftar DPR bulan ini'));
    expect(teks).not.toMatch(/thumbnailUrl|mimeType|sizeBytes/);
  });
});

// --- Klarifikasi dan penolakan jujur ---------------------------------------------

describe('klarifikasi dan penolakan jujur', () => {
  it('"karyawan terbaik" bertanya dulu dan tidak memuat angka', () => {
    const j = t(adm, 'siapa karyawan terbaik bulan ini');
    expect(j.status).toBe('clarify');
    expect(cari(j.blok, 'klarifikasi')?.opsi.length).toBeGreaterThanOrEqual(2);
    expect(cari(j.blok, 'kpi')).toBeUndefined();
    expect(cari(j.blok, 'tabel')).toBeUndefined();
  });

  it('"item rusak" bertanya artinya', () => {
    expect(t(adm, 'berapa item rusak bulan ini').status).toBe('clarify');
  });

  it('penjualan dan OEE dijawab belum tersedia, tanpa satu pun angka', () => {
    for (const teks of ['Ringkas penjualan bulan ini', 'OEE mesin hari ini', 'ppm hari ini', 'delivery hari ini']) {
      const j = t(adm, teks);
      expect(j.status, teks).toBe('unavailable');
      expect(cari(j.blok, 'kpi'), teks).toBeUndefined();
      expect(cari(j.blok, 'tren'), teks).toBeUndefined();
      expect(cari(j.blok, 'belum')?.tersedia.length).toBeGreaterThan(0);
    }
  });

  it('PO tidak pernah disajikan sebagai angka penjualan', () => {
    const j = t(ldrPur, 'ringkas penjualan bulan ini');
    expect(j.status).toBe('unavailable');
    expect(JSON.stringify(j.blok)).not.toMatch(/proto\.po/);
  });

  it('bantuan menyebut yang bisa dan yang belum bisa dijawab', () => {
    const p = cari(t(kry, '/bantuan').blok, 'teks')?.paragraf.join(' ') ?? '';
    expect(p).toMatch(/hanya membaca|tidak bisa mengubah/i);
    expect(p).toMatch(/belum/i);
  });

  it('definisi metrik hanya memuat metrik yang boleh dilihat pengguna', () => {
    const baris = cari(t(kry, '/definisi').blok, 'tabel')?.baris.map((r) => r.sel[0]) ?? [];
    expect(baris.length).toBeGreaterThan(0);
    // Karyawan tidak punya akses Analysis maupun PO.
    expect(baris.join(' ')).not.toMatch(/Completion rate|Purchase Order/);
    const barisAdm = cari(t(adm, '/definisi').blok, 'tabel')?.baris.map((r) => r.sel[0]) ?? [];
    expect(barisAdm.join(' ')).toMatch(/Completion rate/);
  });
});

// --- Kondisi lain -----------------------------------------------------------------

describe('kondisi lain', () => {
  it('periode tanpa data menjawab kosong dengan penjelasan, bukan tabel hampa', () => {
    const j = tanya(adm, { tanya: 'ringkas problem 2020-01-01 sampai 2020-01-02', now: NOW });
    expect(['empty', 'partial']).toContain(j.status);
    expect(semua(j.blok, 'catatan').some((c) => /tidak ada data/i.test(c.teks))).toBe(true);
  });

  it('rentang di luar batas dipangkas dan ditandai sebagian', () => {
    const j = tanya(adm, { tanya: 'ringkas problem 2019-01-01 sampai 2026-12-03', now: NOW });
    expect(j.status).toBe('partial');
    expect(semua(j.blok, 'catatan').some((c) => /dipangkas/i.test(c.teks))).toBe(true);
  });

  it('grafik selalu disertai uraian teks', () => {
    const j = t(adm, 'Ringkas problem bulan ini');
    for (const b of j.blok) if (b.type === 'tren' || b.type === 'batang') expect(b.uraian.length).toBeGreaterThan(20);
  });

  it('chip lanjutan hanya menawarkan domain yang boleh dilihat', () => {
    const chips = cari(t(kry, 'Ringkas problem bulan ini').blok, 'lanjutan')?.chips ?? [];
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.map((c) => c.label).join(' ')).not.toMatch(/Purchase Order|Analysis/);
  });

  it('pembatas laju menutup setelah kuota per menit habis', () => {
    for (let i = 0; i < BATAS.rate.pertanyaanPerMenit; i++) expect(cekBatas('u1', 1_000).boleh).toBe(true);
    const h = cekBatas('u1', 1_000);
    expect(h.boleh).toBe(false);
    expect(h.tungguDetik).toBeGreaterThan(0);
    // Pengguna lain tidak terkena.
    expect(cekBatas('u2', 1_000).boleh).toBe(true);
  });

  it('peringkat orang selalu menyertakan catatan bahwa ini bukan penilaian HR', () => {
    const j = t(adm, 'peringkat problem tervalidasi terbanyak bulan ini');
    expect(semua(j.blok, 'catatan').some((c) => /bukan penilaian HR/i.test(c.teks))).toBe(true);
  });
});
