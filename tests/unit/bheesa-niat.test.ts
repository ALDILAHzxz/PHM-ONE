/**
 * Pengenal niat Bheesa. Tabel kasus di bawah adalah kontrak perilakunya:
 * pertanyaan mana yang dijawab, mana yang diklarifikasi lebih dulu, dan mana
 * yang dijawab "belum tersedia".
 *
 * Yang paling penting dijaga berkas ini: **tidak ada tebakan berangka.** Istilah
 * dengan lebih dari satu arti sah ("terbaik", "rusak") dan kalimat tanpa modal
 * yang jelas harus berakhir sebagai pertanyaan, bukan sebagai angka.
 */
import { describe, expect, it } from 'vitest';
import { TAK_TERSEDIA } from '@/lib/asisten/config';
import { DOMAIN_ALAT, parse, type NamaAlat } from '@/lib/asisten/niat/parse';
import { periodeDariTeks } from '@/lib/asisten/niat/periode-teks';
import { normalkan } from '@/lib/asisten/niat/sinonim';
import { PERINTAH } from '@/lib/asisten/perintah';
import { tentukanPeriode } from '@/lib/asisten/periode';

const HARI_INI = '2026-12-05';
const DEPT = [
  { id: 'produksi', name: 'Produksi' },
  { id: 'qc-proses', name: 'QC Proses' },
  { id: 'purchasing', name: 'Purchasing' },
];

const p = (teks: string, periodeHalaman?: string) => parse(teks, { hariIni: HARI_INI, departemen: DEPT, periodeHalaman });

describe('niat: domain dan alat', () => {
  const kasus: [string, NamaAlat][] = [
    ['Ringkas problem bulan ini', 'ringkasan_dpr'],
    ['berapa DPR kritis minggu ini', 'ringkasan_dpr'],
    ['Daftar DPR yang overdue bulan ini', 'daftar_dpr'],
    ['DPR apa saja yang menunggu validasi?', 'daftar_dpr'],
    ['sebutkan problem open di departemen produksi', 'daftar_dpr'],
    ['Masalah apa yang paling sering berulang bulan ini?', 'problem_berulang'],
    ['mesin apa yang paling sering bermasalah bulan lalu', 'problem_berulang'],
    ['completion rate per departemen bulan ini', 'performa_departemen'],
    ['Ringkas MPR bulan ini', 'laporan_bulanan_mpr'],
    ['median waktu tanggap mpr desember', 'laporan_bulanan_mpr'],
    ['peringkat problem tervalidasi terbanyak bulan ini', 'peringkat_mpr'],
    ['Laporan Jarwo yang belum dipetakan', 'inbox_jarwo'],
    ['berapa jrw masuk bulan ini', 'inbox_jarwo'],
    ['Purchase Order per status bulan ini', 'ringkasan_po'],
    ['ada berapa po bulan lalu', 'ringkasan_po'],
  ];

  for (const [teks, alat] of kasus)
    it(`"${teks}" → ${alat}`, () => {
      const n = p(teks);
      expect(n.klarifikasi, `klarifikasi tak diharapkan: ${n.klarifikasi?.pertanyaan}`).toBeNull();
      expect(n.belum).toBeNull();
      expect(n.alat).toBe(alat);
      expect(n.domain).toBe(DOMAIN_ALAT[alat]);
      expect(n.keyakinan).toBeGreaterThanOrEqual(0.6);
    });
});

describe('niat: klarifikasi wajib', () => {
  it('"siapa karyawan terbaik bulan ini" menanyakan ukurannya', () => {
    const n = p('siapa karyawan terbaik bulan ini');
    expect(n.alat).toBeNull();
    expect(n.klarifikasi?.pertanyaan).toMatch(/terbaik/i);
    // Hanya kriteria yang datanya ada yang ditawarkan.
    expect(n.klarifikasi?.opsi.length).toBeGreaterThanOrEqual(2);
    expect(n.klarifikasi?.catatan).toMatch(/bukan penilaian HR/i);
  });

  it('kriteria yang belum ada disebut sebagai belum tersedia, bukan dihilangkan', () => {
    expect(p('karyawan terbaik').klarifikasi?.catatan).toMatch(/Output produksi/i);
  });

  it('"terbaik" dengan kriteria eksplisit langsung dijawab', () => {
    const n = p('peringkat problem tervalidasi terbanyak bulan ini');
    expect(n.klarifikasi).toBeNull();
    expect(n.filter.kriteria).toBe('mpr_validated');
  });

  it('"item rusak" menanyakan artinya', () => {
    const n = p('berapa item rusak bulan ini');
    expect(n.alat).toBeNull();
    expect(n.klarifikasi?.pertanyaan).toMatch(/rusak/i);
    expect(n.klarifikasi?.catatan).toMatch(/NG/);
  });

  it('"bagaimana performa bulan ini" menanyakan modulnya', () => {
    const n = p('bagaimana performa bulan ini');
    expect(n.alat).toBeNull();
    expect(n.klarifikasi?.opsi.length).toBeGreaterThan(1);
  });

  /*
   * Revisi narasumber 2026-12: pertanyaan di luar PHM One tidak boleh dijawab
   * "modul mana?" — itu terbaca seolah Bheesa bisa menjawabnya. Niatnya
   * kosong (tanpa alat, tanpa klarifikasi), lalu server menjawab dengan
   * fallback "belum bisa menjawab" plus saran pertanyaan.
   */
  it.each(['cuaca besok bagaimana', 'siapa presiden indonesia?', 'berapa harga saham hari ini'])(
    'pertanyaan di luar data (%s) tidak dijawab dan tidak ditanya balik modulnya',
    (teks) => {
      const n = p(teks);
      expect(n.alat).toBeNull();
      expect(n.klarifikasi).toBeNull();
      expect(n.keyakinan).toBeLessThan(0.6);
    },
  );

  it.each(['berapa?', 'bagaimana kondisinya?', 'berapa bulan ini'])('kata tanya tanpa subjek (%s) menanyakan modulnya', (teks) => {
    const n = p(teks);
    expect(n.alat).toBeNull();
    expect(n.klarifikasi?.opsi.length).toBeGreaterThan(1);
  });

  it('"Apa saja yang bisa ditanyakan?" (chip sambutan) adalah permintaan bantuan', () => {
    expect(p('Apa saja yang bisa ditanyakan?').meta).toBe('bantuan');
  });
});

describe('niat: belum tersedia', () => {
  const kasus: [string, string][] = [
    ['Ringkas penjualan bulan ini', 'sales'],
    ['berapa omzet bulan lalu', 'sales'],
    ['OEE mesin hari ini', 'oee'],
    ['stock 2hk per customer', '2hk'],
    ['ppm quality hari ini', 'ppm'],
    ['delivery hari ini berapa persen', 'delivery'],
    ['plan vs aktual produksi hari ini', 'production'],
    ['stok gudang sekarang', 'inventory'],
    ['nilai po bulan lalu', 'po_nilai'],
  ];
  for (const [teks, kunci] of kasus)
    it(`"${teks}" → ${kunci}`, () => {
      const n = p(teks);
      expect(n.belum).toBe(kunci);
      expect(n.alat).toBeNull();
      expect(TAK_TERSEDIA[kunci]).toBeDefined();
    });

  it('"nilai po" mengalahkan domain po yang sebenarnya tersedia', () => {
    expect(p('nilai po bulan lalu').belum).toBe('po_nilai');
    expect(p('ada berapa po bulan lalu').belum).toBeNull();
  });
});

describe('niat: perintah dan nomor record', () => {
  it('setiap perintah di menu dikenali parser', () => {
    for (const x of PERINTAH) {
      const n = p(x.cmd);
      expect(n.klarifikasi, `${x.cmd} tidak dikenali`).toBeNull();
      expect(n.meta !== null || n.alat !== null, `${x.cmd} tanpa niat`).toBe(true);
    }
  });

  it('perintah tak dikenal menawarkan daftar perintah', () => {
    const n = p('/entahapa');
    expect(n.klarifikasi?.opsi.map((o) => o.kirim)).toContain('/bantuan');
  });

  it('/terlambat memasang filter overdue; /validasi memasang status', () => {
    expect(p('/terlambat').filter.overdue).toBe(true);
    expect(p('/validasi').filter.status).toEqual(['PENDING_VALIDATION']);
    expect(p('/hariini').periode).toEqual({ preset: 'hari-ini' });
  });

  it('nomor DPR membawa ke detail record', () => {
    const n = p('bagaimana DPR-202612-0021?');
    expect(n.alat).toBe('detail_dpr');
    expect(n.nomor).toBe('DPR-202612-0021');
  });

  it('nomor PO dan JRW masuk ke domainnya sendiri', () => {
    expect(p('PO-PHM-2026-0003 statusnya apa').domain).toBe('po');
    expect(p('JRW-202611-029 sudah dipetakan?').domain).toBe('jarwo');
  });

  it('angka di nomor record tidak dibaca sebagai tanggal', () => {
    expect(p('DPR-202612-0021').periodeDisebut).toBe(false);
  });
});

describe('niat: filter', () => {
  it('status, prioritas dan overdue terbaca', () => {
    const n = p('daftar DPR critical yang overdue');
    expect(n.filter.priority).toContain('CRITICAL');
    expect(n.filter.overdue).toBe(true);
  });

  it('departemen dikenali dari master data', () => {
    expect(p('ringkas problem departemen produksi bulan ini').filter.dept).toBe('produksi');
    expect(p('ringkas problem qc proses bulan ini').filter.dept).toBe('qc-proses');
  });

  it('"belum dipetakan" menjadi filter mapped=false', () => {
    expect(p('laporan jarwo yang belum dipetakan').filter.mapped).toBe(false);
  });
});

describe('periode dari teks', () => {
  const t = (s: string) => periodeDariTeks(normalkan(s), HARI_INI);

  it('ungkapan relatif memakai preset yang sama dengan chip halaman', () => {
    expect(t('hari ini').masukan).toEqual({ preset: 'hari-ini' });
    expect(t('bulan ini').masukan).toEqual({ preset: 'bulan-ini' });
    expect(t('bulan lalu').masukan).toEqual({ preset: 'bulan-lalu' });
    expect(t('7 hari terakhir').masukan).toEqual({ preset: '7-hari' });
    expect(t('minggu ini').masukan).toEqual({ preset: '7-hari' });
  });

  it('kemarin menjadi tanggal eksplisit', () => {
    expect(t('kemarin').masukan).toEqual({ from: '2026-12-04', to: '2026-12-04' });
  });

  it('nama bulan dan rentang tanggal terbaca', () => {
    expect(t('november').masukan).toEqual({ preset: '2026-11' });
    expect(t('oktober 2025').masukan).toEqual({ preset: '2025-10' });
    expect(t('1 sampai 5 desember').masukan).toEqual({ from: '2026-12-01', to: '2026-12-05' });
    expect(t('3 des').masukan).toEqual({ from: '2026-12-03', to: '2026-12-03' });
    expect(t('2026-12-01 sampai 2026-12-03').masukan).toEqual({ from: '2026-12-01', to: '2026-12-03' });
  });

  it('tanpa periode ditandai belum disebut', () => {
    expect(t('ringkas problem').disebut).toBe(false);
  });

  it('periode halaman dipakai bila pertanyaannya tidak menyebut periode', () => {
    expect(p('ringkas problem', 'bulan-lalu').periode).toEqual({ preset: 'bulan-lalu' });
    // Yang disebut pengguna selalu menang atas periode halaman.
    expect(p('ringkas problem hari ini', 'bulan-lalu').periode).toEqual({ preset: 'hari-ini' });
  });

  it('rentang lebih panjang dari batas dipangkas dan diberi peringatan', () => {
    const h = tentukanPeriode({ from: '2020-01-01', to: HARI_INI }, 'bulan-ini', HARI_INI);
    expect(h.dipangkas).toMatch(/dipangkas/i);
    expect(h.periode.to).toBe(HARI_INI);
  });
});

describe('konteks halaman', () => {
  it('modul halaman aktif ditawarkan lebih dulu saat pertanyaannya kabur', () => {
    const n = parse('bagaimana kondisinya', { hariIni: HARI_INI, departemen: DEPT, domainHalaman: 'po' });
    expect(n.klarifikasi?.opsi[0].label).toMatch(/Purchase Order/);
    // Tanpa konteks halaman, urutannya tetap urutan bawaan.
    expect(p('bagaimana kondisinya').klarifikasi?.opsi[0].label).toMatch(/Problem Report/);
  });

  it('konteks halaman tidak pernah memilih domain secara diam-diam', () => {
    const n = parse('bagaimana kondisinya', { hariIni: HARI_INI, departemen: DEPT, domainHalaman: 'po' });
    expect(n.alat).toBeNull();
    expect(n.klarifikasi).not.toBeNull();
  });
});
