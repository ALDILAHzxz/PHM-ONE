/**
 * Fase 1 Asisten Analitik: lapisan data, fixture, dan katalog metrik.
 *
 * Dua hal yang paling penting dijaga berkas ini:
 *
 * 1. **Adapter Proto tidak punya rumus sendiri.** Keluarannya dibandingkan
 *    dengan fungsi repository yang sama yang dipakai halaman, bukan dengan angka
 *    tetap. Angka tetap akan rapuh: data tidak lagi kembali ke seed sejak
 *    penyimpanan permanen aktif (`docs/discovery/AUDIT.md` §8.1).
 * 2. **Fixture deterministik dan totalnya tepat.** Angka dasarnya diperiksa
 *    terhadap snapshot spesifikasi, dan pembagian turunannya harus menjumlah pas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { analisis } from '@/lib/analysis';
import { statDashboard } from '@/lib/data/repositories/dashboard';
import { daftarJarwo } from '@/lib/data/repositories/jarwo';
import { sumberMpr } from '@/lib/data/repositories/mpr';
import { saring, urutkan } from '@/lib/data/repositories/reports';
import { Instans, seedDb } from '@/lib/data/store';
import { StoreMemory } from '@/lib/data/store/memory';
import { kpiDuaBulan, perKunci, terbaikUser, tervalidasi } from '@/lib/mpr';
import { bolehDirangkum, kosong, ok, terlarang, takTersedia } from '@/lib/asisten/amplop';
import { BATAS, batasiLimit, bolehDomainJarwo, DEPT_DOMAIN, isSumberFixture, modeData, SUMBER, TAK_TERSEDIA } from '@/lib/asisten/config';
import { DAFTAR_METRIK, metrik, VERSI_METRIK } from '@/lib/asisten/katalog-metrik';
import { tentukanPeriode } from '@/lib/asisten/periode';
import * as P from '@/lib/asisten/sumber/proto';
import * as J from '@/lib/asisten/sumber/jarwo-gaya';
import { bagi } from '@/lib/asisten/sumber/jarwo-gaya/dasar';
import type { SessionUser } from '@/lib/types';

// --- Penyiapan data Proto --------------------------------------------------------

const SEED_HARI = '2026-12-03';

/** Pengguna sesi dari data seed; dibentuk setelah db siap. */
let adm: SessionUser;
let kry: SessionUser;
let kdp: SessionUser;

const sesi = (nik: string): SessionUser => {
  const u = db().users.find((x) => x.nik === nik);
  if (!u) throw new Error(`Pengguna seed ${nik} tidak ada`);
  return {
    id: u.id, nik: u.nik, name: u.name, role: u.role, departmentId: u.departmentId,
    section: u.section, canManagePo: u.canManagePo, mustChangePassword: false, onboardingShownAt: null, onboardingCompletedAt: null,
  };
};

let db!: () => ReturnType<typeof seedDb>;

beforeAll(async () => {
  process.env.SEED_TODAY = SEED_HARI;
  process.env.DEMO_MODE = 'true';
  const inst = new Instans(new StoreMemory(), seedDb);
  // Adapter memakai instans global; tes memasangnya sendiri agar tidak menyentuh Redis.
  (globalThis as { __phmInstans?: Instans }).__phmInstans = inst;
  await inst.pastikan();
  db = () => inst.db!;
  adm = sesi('PHM-ADM-001');
  kry = sesi('PHM-KRY-001');
  kdp = sesi('PHM-KDP-001');
});

const periodeBulan = () => tentukanPeriode({ preset: '2026-12' }).periode;

// --- Amplop ----------------------------------------------------------------------

describe('amplop hasil (§A6)', () => {
  const k = {
    source: SUMBER.dpr,
    data_mode: 'demo' as const,
    period: { from: '2026-12-01', to: '2026-12-31', label: 'Desember 2026' },
    authorized_scope: { role: 'ADMIN', level: 'all' as const },
    now: new Date('2026-12-03T10:00:00+07:00'),
  };

  it('memuat seluruh field wajib', () => {
    const h = ok(k, { n: 1 });
    expect(h.status).toBe('ok');
    expect(h.timezone).toBe('Asia/Jakarta');
    expect(h.data_as_of).toBe('2026-12-03T03:00:00.000Z');
    expect(h.period.label).toBe('Desember 2026');
    expect(h.authorized_scope.level).toBe('all');
    expect(h.filters).toEqual({});
  });

  it('membedakan kosong dari ok', () => {
    expect(kosong(k, []).status).toBe('empty');
    expect(ok(k, [1]).status).toBe('ok');
  });

  it('forbidden tidak pernah memuat angka yang diminta', () => {
    const h = terlarang(k, null, 'Di luar akses role Anda.');
    expect(h.status).toBe('forbidden');
    expect(h.reason).toBe('out_of_scope');
    // Yang dijaga: tidak ada data, tidak ada angka metrik, tidak ada tautan record.
    // Periode dan zona waktu tetap ada — itu metadata permintaan, bukan isi data.
    expect(h.data).toBeNull();
    expect(h.metric).toBeUndefined();
    expect(h.record_links).toBeUndefined();
    expect(h.warnings).toEqual(['Di luar akses role Anda.']);
  });

  it('unavailable membawa alasan baku', () => {
    expect(takTersedia(k, null, 'no_source').reason).toBe('no_source');
    expect(takTersedia(k, null, 'definition_not_verified').reason).toBe('definition_not_verified');
  });

  it('hanya ok dan partial boleh dirangkum model', () => {
    expect(bolehDirangkum(ok(k, 1))).toBe(true);
    expect(bolehDirangkum(kosong(k, 1))).toBe(false);
    expect(bolehDirangkum(terlarang(k, 1))).toBe(false);
    expect(bolehDirangkum(takTersedia(k, 1, 'no_source'))).toBe(false);
  });
});

// --- Periode ---------------------------------------------------------------------

describe('periode (§A6, §A8)', () => {
  const H = '2026-12-03';

  it('preset memakai label yang sama dengan filter halaman', () => {
    expect(tentukanPeriode({ preset: 'hari-ini' }, 'bulan-ini', H).periode).toEqual({ from: H, to: H, label: 'Hari ini' });
    expect(tentukanPeriode({ preset: '7-hari' }, 'bulan-ini', H).periode).toEqual({ from: '2026-11-27', to: H, label: '7 hari' });
    expect(tentukanPeriode({ preset: 'bulan-ini' }, 'hari-ini', H).periode).toEqual({ from: '2026-12-01', to: '2026-12-31', label: 'Bulan ini' });
    expect(tentukanPeriode({ preset: 'bulan-lalu' }, 'hari-ini', H).periode).toEqual({ from: '2026-11-01', to: '2026-11-30', label: 'Bulan lalu' });
  });

  it('satu bulan YYYY-MM diterima', () => {
    expect(tentukanPeriode({ preset: '2026-10' }, 'hari-ini', H).periode).toMatchObject({ from: '2026-10-01', to: '2026-10-31' });
  });

  it('memakai bawaan bila kosong atau tidak dikenal', () => {
    expect(tentukanPeriode({}, 'hari-ini', H).periode.label).toBe('Hari ini');
    expect(tentukanPeriode({ preset: 'abad-ini' }, 'bulan-ini', H).periode.label).toBe('Bulan ini');
  });

  it('rentang lebih panjang dari batas dipangkas dan diberi peringatan', () => {
    const h = tentukanPeriode({ from: '2020-01-01', to: H }, 'bulan-ini', H);
    expect(h.dipangkas).toBeTruthy();
    // Dipangkas ke 12 bulan terakhir: Januari 2026.
    expect(h.periode.from).toBe('2026-01-01');
    expect(h.periode.to).toBe(H);
  });

  it('rentang dalam batas tidak dipangkas', () => {
    const h = tentukanPeriode({ from: '2026-06-01', to: H }, 'bulan-ini', H);
    expect(h.dipangkas).toBeUndefined();
    expect(h.periode.from).toBe('2026-06-01');
  });

  it('tanggal terbalik dinormalkan', () => {
    const h = tentukanPeriode({ from: H, to: '2026-11-01' }, 'bulan-ini', H);
    expect(h.periode.from).toBe('2026-11-01');
    expect(h.periode.to).toBe(H);
  });
});

// --- Config ----------------------------------------------------------------------

describe('config (§A2, §A4, §A5)', () => {
  it('mode data bawaan demo dan dibaca saat dipanggil', () => {
    delete process.env.DATA_MODE;
    expect(modeData()).toBe('demo');
    process.env.DATA_MODE = 'production';
    expect(modeData()).toBe('production');
    delete process.env.DATA_MODE;
    expect(modeData()).toBe('demo');
  });

  it('limit dibatasi 1..50', () => {
    expect(batasiLimit(undefined)).toBe(BATAS.limitBawaan);
    expect(batasiLimit(0)).toBe(1);
    expect(batasiLimit(-5)).toBe(1);
    expect(batasiLimit(999)).toBe(50);
    expect(batasiLimit(7)).toBe(7);
  });

  it('penjualan, OEE, dan 2HK selalu punya alasan baku', () => {
    expect(TAK_TERSEDIA.sales.reason).toBe('no_source');
    expect(TAK_TERSEDIA.sales.alternatif).toMatch(/pengiriman/i);
    expect(TAK_TERSEDIA.oee.reason).toBe('definition_not_verified');
    expect(TAK_TERSEDIA['2hk'].reason).toBe('definition_not_verified');
  });

  it('domain gaya Jarwo: Pimpinan dan Admin semua, Karyawan tidak sama sekali', () => {
    for (const d of ['delivery', 'quality', 'production', 'open_items'] as const) {
      expect(bolehDomainJarwo('PIMPINAN', 'management', d)).toBe(true);
      expect(bolehDomainJarwo('ADMIN', 'general-affair', d)).toBe(true);
      expect(bolehDomainJarwo('KARYAWAN', 'produksi', d)).toBe(false);
    }
  });

  it('Leader dan Kadept hanya domain departemennya', () => {
    expect(bolehDomainJarwo('KADEPT', 'qc-proses', 'quality')).toBe(true);
    expect(bolehDomainJarwo('KADEPT', 'qc-proses', 'delivery')).toBe(false);
    expect(bolehDomainJarwo('LEADER', 'ppic', 'delivery')).toBe(true);
    // Departemen tanpa pemetaan: ditolak, bukan dijawab kosong.
    expect(bolehDomainJarwo('LEADER', 'hrd', 'production')).toBe(false);
    expect(bolehDomainJarwo('KADEPT', 'akunting-finance', 'open_items')).toBe(false);
  });

  it('setiap domain punya pemetaan departemen', () => {
    for (const d of Object.keys(DEPT_DOMAIN)) expect(DEPT_DOMAIN[d as keyof typeof DEPT_DOMAIN].length).toBeGreaterThan(0);
  });

  it('sumber fixture dikenali dari prefiksnya', () => {
    expect(isSumberFixture(SUMBER.jarwoDelivery)).toBe(true);
    expect(isSumberFixture(SUMBER.jarwoQuality)).toBe(true);
    expect(isSumberFixture(SUMBER.dpr)).toBe(false);
    expect(isSumberFixture(SUMBER.mpr)).toBe(false);
  });
});

// --- Katalog metrik --------------------------------------------------------------

describe('katalog metrik (§A2.11)', () => {
  it('semua entri punya rumus dan satuan', () => {
    for (const [nama, e] of Object.entries(DAFTAR_METRIK)) {
      expect(e.formula, nama).toBeTruthy();
      expect(e.unit, nama).toBeTruthy();
    }
  });

  it('metrik dari data Proto menyebut di mana angkanya dihitung', () => {
    const proto = ['dpr_total', 'dpr_overdue', 'mpr_tervalidasi', 'analysis_completion_rate'] as const;
    for (const n of proto) expect(DAFTAR_METRIK[n], n).toHaveProperty('sumberKode');
  });

  it('PPM membawa penyebut berlabel dan tahap', () => {
    const m = metrik('quality_ppm', { numerator: 471, denominator: 273_769, denominator_label: 'Produksi seluruh lini' });
    expect(m.version).toBe(VERSI_METRIK);
    expect(m.numerator).toBe(471);
    expect(m.denominator).toBe(273_769);
    expect(m.denominator_label).toBe('Produksi seluruh lini');
    expect(m.stage).toBe('qc_proses');
  });

  it('definisi tervalidasi mengutip aturan ketat, bukan sekadar COMPLETED', () => {
    expect(DAFTAR_METRIK.mpr_tervalidasi.formula).toMatch(/verifiedById/);
    expect(DAFTAR_METRIK.mpr_tervalidasi.formula).toMatch(/terlibat langsung/i);
  });

  it('overdue ditandai sebagai dimensi terpisah', () => {
    expect(DAFTAR_METRIK.dpr_overdue.catatan).toMatch(/TERPISAH/);
  });
});

// --- Fixture gaya Jarwo ----------------------------------------------------------

describe('fixture gaya Jarwo: deterministik dan total tepat (§A4)', () => {
  it('bagi() selalu menjumlah tepat dan deterministik', () => {
    for (const [total, n] of [[471, 7], [320, 4], [96_215, 23], [1, 1], [10, 10]] as const) {
      const a = bagi(total, n, 123, 0);
      const b = bagi(total, n, 123, 0);
      expect(a).toEqual(b);
      expect(a).toHaveLength(n);
      expect(a.reduce((x, y) => x + y, 0)).toBe(total);
    }
  });

  it('bagi() menghormati nilai minimum', () => {
    const a = bagi(100, 5, 7, 10);
    expect(Math.min(...a)).toBeGreaterThanOrEqual(10);
    expect(a.reduce((x, y) => x + y, 0)).toBe(100);
  });

  it('delivery cocok dengan snapshot spesifikasi', () => {
    const r = J.ringkasanDelivery();
    expect(r.plan).toBe(J.TOTAL_PLAN);
    expect(r.plan).toBe(74_656);
    expect(r.terkirim).toBe(7_536);
    expect(r.sisa).toBe(67_120);
    expect(r.pencapaian).toBe(10.1);
    expect(r.perCustomer).toHaveLength(5);
    expect(r.perCustomer.reduce((a, b) => a + b.plan, 0)).toBe(74_656);
    expect(r.perCustomer.reduce((a, b) => a + b.terkirim, 0)).toBe(7_536);
    expect(r.part).toEqual({ total: 102, ditandai: 21 });
  });

  it('delivery bisa disaring per customer', () => {
    const r = J.ringkasanDelivery('sakura');
    expect(r.perCustomer).toHaveLength(1);
    expect(r.perCustomer[0]).toMatchObject({ plan: 22_407, terkirim: 4_794 });
    // Hitungan part hanya berlaku untuk keseluruhan.
    expect(r.part).toEqual({ total: 0, ditandai: 0 });
  });

  it('PPM selalu dua angka berlabel, tidak pernah satu angka gabungan', () => {
    const p = J.semuaPpm();
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ ng: 471, produksi: 273_769, ppm: 1_720 });
    expect(p[1]).toMatchObject({ ng: 471, produksi: 124_141, ppm: 3_794 });
    expect(new Set(p.map((x) => x.label)).size).toBe(2);
    expect(J.PERINGATAN_PPM).toMatch(/tidak boleh digabung/i);
  });

  it('tren NG harian cocok dengan maksimum, minimum, dan rerata yang tercatat', () => {
    const h = J.trenHarian();
    const n = h.map((x) => x.ng);
    expect(Math.max(...n)).toBe(219);
    expect(Math.min(...n)).toBe(50);
    expect(n.reduce((a, b) => a + b, 0)).toBe(J.TOTAL_NG);
    expect(Math.round(J.TOTAL_NG / h.length)).toBe(157);
  });

  it('item ber-NG terbanyak: dua teratas tercatat, sisanya ditandai simulasi', () => {
    const items = J.itemTerbanyak();
    expect(items).toHaveLength(10);
    expect(items.reduce((a, b) => a + b.ng, 0)).toBe(J.TOTAL_ITEM_TERATAS);
    expect(items[0]).toMatchObject({ ng: 119, synthetic: false });
    expect(items[1]).toMatchObject({ ng: 84, synthetic: false });
    expect(items.slice(2).every((x) => x.synthetic)).toBe(true);
    // Tiga teratas sekitar 65% seperti yang tercatat panel.
    expect(Math.round(((items[0].ng + items[1].ng + items[2].ng) / J.TOTAL_ITEM_TERATAS) * 100)).toBe(65);
  });

  it('pareto jenis NG seluruhnya simulasi karena labelnya tidak tercatat', () => {
    const p = J.paretoJenis();
    expect(p.every((x) => x.synthetic)).toBe(true);
    expect(p.reduce((a, b) => a + b.ng, 0)).toBe(J.TOTAL_NG);
    expect(J.PERINGATAN_PARETO_JENIS).toMatch(/simulasi/i);
    expect(J.paretoJenis()).toEqual(p);
  });

  it('produksi cocok dengan snapshot dan punya dua pembanding', () => {
    const r = J.ringkasanProduction('hour');
    expect(r.plan).toBe(96_215);
    expect(r.aktual).toBe(31_795);
    expect(r.targetCutoff).toBe(71_472);
    expect(r.gap).toBe(39_677);
    expect(r.pencapaianTerhadapTarget).toBe(44.5);
    expect(r.pencapaianTerhadapPlan).toBe(33);
    expect(r.jumlahMesin).toBe(26);
  });

  it('plan per jam menjumlah tepat plan harian; aktual hanya sampai cutoff', () => {
    const j = J.perJam();
    expect(j).toHaveLength(14);
    expect(j.reduce((a, b) => a + b.plan, 0)).toBe(96_215);
    const aktual = j.filter((x) => x.aktual !== null);
    expect(aktual.reduce((a, b) => a + (b.aktual ?? 0), 0)).toBe(31_795);
    expect(Math.max(...aktual.map((x) => x.aktual ?? 0))).toBe(9_386);
    expect(j.find((x) => x.jam === '10')?.aktual).toBe(9_386);
    expect(j.filter((x) => x.aktual === null).map((x) => x.jam)).toEqual(['15', '16', '17', '18', '19', '20']);
  });

  it('per mesin: 26 mesin, total tepat, tiga mesin tercatat nol, deterministik', () => {
    const m = J.perMesin();
    expect(m).toHaveLength(26);
    expect(m.reduce((a, b) => a + b.plan, 0)).toBe(96_215);
    expect(m.reduce((a, b) => a + b.aktual, 0)).toBeLessThanOrEqual(31_795);
    for (const nama of ['Buffing', 'Drill', 'PS01 45T']) expect(m.find((x) => x.mesin === nama)?.aktual).toBe(0);
    expect(m.every((x) => x.aktual <= x.plan)).toBe(true);
    expect(J.perMesin()).toEqual(m);
  });

  it('pareto 4M: total 98, angka tercatat utuh, Man diturunkan', () => {
    const p = J.pareto4M();
    expect(p.reduce((a, b) => a + b.n, 0)).toBe(J.TOTAL_4M);
    expect(p.find((x) => x.faktor === 'Material')).toMatchObject({ n: 29, diturunkan: false });
    expect(p.find((x) => x.faktor === 'Metode')).toMatchObject({ n: 26, diturunkan: false });
    expect(p.find((x) => x.faktor === 'Machine')).toMatchObject({ n: 19, diturunkan: false });
    expect(p.find((x) => x.faktor === 'Man')).toMatchObject({ n: 24, diturunkan: true });
    // Tiga teratas sekitar 81% seperti yang tercatat panel.
    expect(Math.round(((p[0].n + p[1].n + p[2].n) / J.TOTAL_4M) * 100)).toBe(81);
  });

  it('item terbuka: sebaran tercatat berjumlah 320, saringan lain ditandai simulasi', () => {
    const open = J.ringkasanOpenItems('open');
    expect(open.total).toBe(320);
    expect(open.synthetic).toBe(false);
    expect(open.perDept.reduce((a, b) => a + b.n, 0)).toBe(320);
    expect(open.perDept.find((x) => x.departmentId === 'ppic')?.n).toBe(141);
    expect(open.perDept.find((x) => x.departmentId === 'qc-proses')?.n).toBe(110);

    const crit = J.ringkasanOpenItems('critical');
    expect(crit.synthetic).toBe(true);
    expect(crit.perDept.reduce((a, b) => a + b.n, 0)).toBe(crit.total);
    expect(J.ringkasanOpenItems('critical')).toEqual(crit);
  });

  it('item terbuka bisa disaring per departemen', () => {
    const r = J.ringkasanOpenItems('open', 'ppic');
    expect(r.perDept).toHaveLength(1);
    expect(r.total).toBe(141);
  });

  it('saringan yang bertumpang diberi peringatan agar tidak dijumlahkan', () => {
    expect(J.PERINGATAN_TUMPANG).toMatch(/tidak boleh dijumlahkan/i);
    expect(J.SARINGAN).toHaveLength(8);
  });
});

// --- Adapter Proto: harus identik dengan fungsi sumbernya ------------------------

describe('adapter Proto: angka identik dengan layar sumber (§A9.1)', () => {
  it('ringkasan DPR sama dengan statDashboard pada filter yang sama', () => {
    const p = periodeBulan();
    const r = P.ringkasanProblem(adm, { periode: p });
    const f = P.filterDasar({ dari: p.from, sampai: p.to });
    const s = statDashboard(adm, f);
    expect(r.total).toBe(s.total);
    expect(r.status).toEqual(s.status);
    expect(r.overdue).toBe(s.overdue);
    expect(r.perDept).toEqual(s.perDept);
    expect(r.perKategori).toEqual(s.perKategori);
    expect(r.tren).toEqual(s.tren);
  });

  it('overdue tidak ikut dijumlahkan ke status', () => {
    const r = P.ringkasanProblem(adm, { periode: periodeBulan() });
    const jumlahStatus = Object.values(r.status).reduce((a, b) => a + b, 0);
    expect(jumlahStatus).toBe(r.total);
  });

  it('daftar DPR sama dengan saring+urutkan, dan limit dihormati', () => {
    const p = periodeBulan();
    const r = P.daftarProblem(adm, { periode: p, limit: 5 });
    const f = P.filterDasar({ dari: p.from, sampai: p.to, arsip: false });
    const harap = urutkan(saring(adm, f), 'terbaru');
    expect(r.total).toBe(harap.length);
    expect(r.items).toHaveLength(Math.min(5, harap.length));
    expect(r.items.map((x) => x.id)).toEqual(harap.slice(0, 5).map((x) => x.id));
    expect(r.links).toHaveLength(r.items.length);
    expect(r.links[0]?.url).toMatch(/^\/reports\//);
  });

  it('limit di atas batas dipangkas ke 50', () => {
    const r = P.daftarProblem(adm, { periode: periodeBulan(), limit: 9999 });
    expect(r.items.length).toBeLessThanOrEqual(BATAS.limitMaks);
  });

  it('Karyawan hanya melihat laporannya sendiri, Admin melihat semua', () => {
    const p = periodeBulan();
    const semua = P.ringkasanProblem(adm, { periode: p }).total;
    const milik = P.ringkasanProblem(kry, { periode: p }).total;
    expect(semua).toBeGreaterThan(0);
    expect(milik).toBeLessThan(semua);
    // Angkanya harus sama dengan saring() untuk pengguna itu — bukan hitungan lain.
    expect(milik).toBe(saring(kry, P.filterDasar({ dari: p.from, sampai: p.to })).length);
  });

  it('filter departemen diabaikan untuk role yang terkunci departemen', () => {
    const p = periodeBulan();
    const tanpa = P.ringkasanProblem(kdp, { periode: p }).total;
    const dipaksa = P.ringkasanProblem(kdp, { periode: p, department: 'management' }).total;
    expect(dipaksa).toBe(tanpa);
    expect(P.deptEfektif(kdp, 'management')).toBe('');
    expect(P.deptEfektif(adm, 'management')).toBe('management');
  });

  it('detail DPR mengembalikan null di luar ruang lingkup, tanpa membedakan dari tidak ada', () => {
    const p = periodeBulan();
    const milikOrangLain = saring(adm, P.filterDasar({ dari: p.from, sampai: p.to })).find((r) => !saring(kry, P.filterDasar()).some((x) => x.id === r.id));
    expect(milikOrangLain).toBeTruthy();
    expect(P.detailProblem(kry, milikOrangLain!.id)).toBeNull();
    expect(P.detailProblem(adm, milikOrangLain!.id)).not.toBeNull();
    expect(P.detailProblem(adm, 'r-tidak-ada-sama-sekali')).toBeNull();
  });

  it('detail DPR membawa riwayat dan media laporan itu', () => {
    const r = saring(adm, P.filterDasar())[0];
    const d = P.detailProblem(adm, r.id)!;
    expect(d.laporan.id).toBe(r.id);
    expect(d.laporan.reportNumber).toBe(r.reportNumber);
    expect(d.riwayat.every((h) => h.reportId === r.id)).toBe(true);
    expect(d.media.every((m) => m.reportId === r.id)).toBe(true);
  });

  it('problem berulang memakai hasil analisis(), bukan hitungan sendiri', () => {
    const p = tentukanPeriode({ preset: '7-hari' }, 'bulan-ini', SEED_HARI).periode;
    const r = P.problemBerulang(adm, { periode: p, minCount: 2 });
    const arr = saring(adm, P.filterDasar({ dari: p.from, sampai: p.to }));
    const a = analisis(arr, p.from, p.to);
    expect(r.total).toBe(a.total);
    expect(r.nBerulang).toBe(a.nBerulang);
    expect(r.items.map((x) => x.kunci)).toEqual(a.berulang.filter((b) => b.jenis === 'mesin-kategori' && b.n >= 2).map((b) => b.kunci));
    expect(r.items.every((x) => x.nama && x.nama !== x.kunci || x.nama === x.kunci)).toBe(true);
  });

  it('ambang minimum problem berulang dihormati', () => {
    const p = periodeBulan();
    const dua = P.problemBerulang(adm, { periode: p, minCount: 2 }).items.length;
    const lima = P.problemBerulang(adm, { periode: p, minCount: 5 }).items.length;
    expect(lima).toBeLessThanOrEqual(dua);
    expect(P.problemBerulang(adm, { periode: p, minCount: 5 }).items.every((x) => x.n >= 5)).toBe(true);
  });

  it('performa departemen dihitung dengan urutan yang sama dengan halaman Analysis', () => {
    const p = periodeBulan();
    const r = P.performaDepartemen(adm, { periode: p });
    const arr = saring(adm, P.filterDasar({ dari: p.from, sampai: p.to }));
    const harap = perKunci(arr, (x) => x.departmentId).map((x) => {
      const milik = arr.filter((y) => y.departmentId === x.key);
      const h = analisis(milik, p.from, p.to);
      return { departmentId: x.key, n: x.n, selesai: milik.filter(tervalidasi).length, rate: h.completionRate, rataJam: h.rataSelesai };
    });
    expect(r.perDept.map(({ departmentName, ...x }) => x)).toEqual(harap);
    expect(r.perDept.every((x) => x.departmentName.length > 0)).toBe(true);
  });

  it('laporan bulanan sama dengan kpiDuaBulan pada sumber MPR yang sama', () => {
    const r = P.laporanBulanan(adm, '2026-12');
    const s = sumberMpr(adm, { dept: '', jenis: '', priority: [] });
    const harap = kpiDuaBulan(s, '2026-12');
    expect(r.kini).toEqual(harap.kini);
    expect(r.lalu).toEqual(harap.lalu);
    expect(r.bulan).toBe('2026-12');
  });

  it('peringkat terbaik memakai aturan MPR: minimal 3 tervalidasi', () => {
    const r = P.peringkatTerbaik(adm, '2026-12', 10);
    const s = sumberMpr(adm, { dept: '', jenis: '', priority: [] });
    const harap = terbaikUser(s, '2026-12').slice(0, 10);
    expect(r.minimum).toBe(3);
    expect(r.items.map((x) => x.userId)).toEqual(harap.map((x) => x.userId));
    expect(r.items.every((x) => x.n >= 3)).toBe(true);
    expect(r.items.every((x) => x.nama.length > 0)).toBe(true);
  });

  it('inbox Jarwo sama dengan daftarJarwo, dan hitungannya atas seluruh hasil', () => {
    const p = periodeBulan();
    const r = P.ringkasanInboxJarwo(adm, { periode: p, limit: 5 });
    const f = { q: '', dept: '', status: [], priority: [], dari: p.from, sampai: p.to, arsip: false };
    expect(r.total).toBe(daftarJarwo(adm, f, 1, 5).total);
    expect(r.items.length).toBeLessThanOrEqual(5);
    // Belum ditangani dihitung dari seluruh hasil, jadi boleh melebihi isi halaman.
    expect(r.belumDitangani).toBeLessThanOrEqual(r.total);
    expect(r.belumDipetakan).toBeLessThanOrEqual(r.total);
    expect(r.sebaran.reduce((a, b) => a + b.n, 0)).toBeGreaterThan(0);
  });

  it('ringkasan PO tidak pernah membawa nilai uang', () => {
    const r = P.ringkasanPo(adm, { periode: tentukanPeriode({ preset: '2026-12' }).periode, limit: 50 });
    expect(r.total).toBeGreaterThanOrEqual(0);
    expect(r.perStatus.reduce((a, b) => a + b.n, 0)).toBeLessThanOrEqual(r.total + r.perStatus.length);
    const teks = JSON.stringify(r);
    expect(teks).not.toMatch(/"(totalValue|nilai|harga|price|amount|unitPrice)"/i);
  });

  it('lingkup berwenang mencerminkan role', () => {
    expect(P.lingkup(adm)).toMatchObject({ role: 'ADMIN', level: 'all' });
    expect(P.lingkup(kdp)).toMatchObject({ role: 'KADEPT', level: 'department' });
    expect(P.lingkup(kry)).toMatchObject({ role: 'KARYAWAN', level: 'own' });
    expect(P.lingkup(kdp).department).toBeTruthy();
  });
});

// --- Isolasi fixture -------------------------------------------------------------

describe('isolasi fixture (§A4, §A9.5)', () => {
  it('fixture tidak memuat satu pun id entitas Proto', () => {
    const teks = JSON.stringify({
      d: J.ringkasanDelivery(),
      q: J.ringkasanQuality('item', 10),
      p: J.ringkasanProduction('machine'),
      o: J.ringkasanOpenItems('open'),
    });
    // Id Proto berawalan r-, u-, po-, h-, n- diikuti basis-36.
    expect(teks).not.toMatch(/"(r|u|po|h|n)-[a-z0-9]{8,}"/);
    expect(teks).not.toMatch(/DPR-\d{6}-\d{4}/);
    expect(teks).not.toMatch(/JRW-\d{6}-\d{3}/);
  });

  it('data Proto tidak memuat angka khas fixture', () => {
    const r = P.ringkasanProblem(adm, { periode: periodeBulan() });
    expect(r.total).not.toBe(J.TOTAL_PLAN);
    expect(r.total).not.toBe(J.TOTAL_NG);
  });

  it('fixture tidak memakai nama orang dari observasi sumber', () => {
    const teks = JSON.stringify({
      d: J.ringkasanDelivery(),
      q: J.ringkasanQuality('item', 10),
      p: J.ringkasanProduction('machine'),
      o: J.ringkasanOpenItems('open'),
    }).toLowerCase();
    for (const nama of ['aldi kurnadi', 'dwi purwanti', 'milati', 'echa']) expect(teks).not.toContain(nama);
  });
});
