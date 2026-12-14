/**
 * Bheesa harus menjawab APA PUN tanpa pecah.
 *
 * Yang dijaga berkas ini, dan kenapa:
 *
 * 1. **Tidak ada jawaban galat mentah.** Setiap chip rekomendasi, setiap
 *    perintah garis miring, dan setiap pertanyaan di `tests/bheesa-questions.ts`
 *    dijalankan untuk SETIAP role demo. Tidak boleh melempar, tidak boleh
 *    berstatus `error`, dan bloknya tidak boleh kosong — gelembung chat kosong
 *    sama tidak bergunanya dengan pesan galat.
 * 2. **Jawaban lolos skemanya sendiri.** Klien memvalidasi ulang dengan `Jawaban`
 *    dan menolak bentuk yang tidak dikenal. Jadi jawaban yang "berhasil" di
 *    server tapi gagal skema tetap tampil sebagai galat di layar; di sini
 *    keduanya diperiksa sekaligus, lewat pembulatan JSON seperti di jaringan.
 * 3. **Chip tidak pernah kembar.** Dua chip dengan `kirim` sama membuat React
 *    membuang salah satunya diam-diam — chip terlihat tapi tak bereaksi. Itu
 *    bug yang pernah terjadi dan tidak boleh kembali.
 * 4. **Lingkup role dihormati.** Pertanyaan di luar akses dijawab `forbidden`
 *    yang sopan dan tanpa angka, bukan galat.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Instans, seedDb } from '@/lib/data/store';
import { StoreMemory } from '@/lib/data/store/memory';
import { answer } from '@/lib/asisten/jawab';
import { resetBatas } from '@/lib/asisten/batas';
import { Jawaban, type Blok } from '@/lib/asisten/jawaban';
import { bolehDomain, domainTersedia, LABEL_DOMAIN, type Domain } from '@/lib/asisten/kebijakan';
import { CONTOH_DOMAIN, DOMAIN_ALAT } from '@/lib/asisten/niat/parse';
import { PERINTAH, perintahUntuk } from '@/lib/asisten/perintah';
import { cariPanduan, PANDUAN } from '@/lib/asisten/panduan';
import type { SessionUser } from '@/lib/types';
import { CHIP_LANJUTAN, PERTANYAAN } from '../bheesa-questions';

const SEED_HARI = '2026-12-03';
const NOW = new Date('2026-12-03T10:00:00+07:00');

/** Satu akun per role demo; Leader Purchasing ikut karena PO-nya terpisah. */
const AKUN = ['PHM-KRY-001', 'PHM-LDR-001', 'PHM-LDR-003', 'PHM-KDP-001', 'PHM-PMP-001', 'PHM-ADM-001'] as const;

let dbf!: () => ReturnType<typeof seedDb>;
let orang!: SessionUser[];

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
  orang = AKUN.map(sesi);
});

// Batas laju dihitung per pengguna; suite ini mengirim ratusan pertanyaan.
beforeEach(() => resetBatas());

/**
 * Menjawab satu pertanyaan lalu memeriksa semua jaminan dasar sekaligus.
 * Mengembalikan jawaban yang sudah lolos skema, untuk pemeriksaan lanjutan.
 */
function jawabSah(u: SessionUser, t: string, jejak: string) {
  const j = answer(t, u, { now: NOW });

  expect(j.status, `${jejak} berstatus error`).not.toBe('error');
  expect(j.blok.length, `${jejak} tidak menghasilkan blok apa pun`).toBeGreaterThan(0);

  // Seperti di jaringan: diserialisasi, lalu divalidasi ulang oleh skema klien.
  const lewat = Jawaban.safeParse(JSON.parse(JSON.stringify(j)));
  expect(
    lewat.success,
    `${jejak} gagal skema klien: ${lewat.success ? '' : lewat.error.issues.map((x) => `${x.path.join('.')} ${x.message}`).join(' | ')}`,
  ).toBe(true);

  // Chip apa pun jenis bloknya tidak boleh kembar: kunci React dibentuk dari
  // `kirim`, jadi kembaran membuat chip hilang diam-diam.
  for (const b of j.blok as Blok[]) {
    const kirim =
      b.type === 'lanjutan' ? b.chips.map((c) => c.kirim) : b.type === 'klarifikasi' ? b.opsi.map((o) => o.kirim) : [];
    if (kirim.length)
      expect(new Set(kirim).size, `${jejak} punya chip kembar: ${kirim.join(' | ')}`).toBe(kirim.length);
  }

  return j;
}

describe('setiap chip rekomendasi bisa dijawab', () => {
  it('chip sambutan: contoh pertanyaan tiap domain yang boleh dilihat', () => {
    for (const u of orang)
      for (const d of domainTersedia(u)) jawabSah(u, CONTOH_DOMAIN[d], `[${u.role}] chip sambutan ${d}`);
  });

  it('chip lanjutan yang disusun server', () => {
    for (const u of orang) for (const t of CHIP_LANJUTAN) jawabSah(u, t, `[${u.role}] chip lanjutan "${t}"`);
  });

  it('chip lanjutan dari jawaban sungguhan ikut bisa dijawab', () => {
    // Sekali putaran: jawab chip sambutan, lalu jawab setiap chip yang muncul
    // di jawabannya. Chip yang ditawarkan tapi menabrak dinding tidak lolos.
    for (const u of orang)
      for (const d of domainTersedia(u)) {
        const j = jawabSah(u, CONTOH_DOMAIN[d], `[${u.role}] ${d}`);
        for (const b of j.blok as Blok[]) {
          if (b.type !== 'lanjutan') continue;
          for (const c of b.chips) jawabSah(u, c.kirim, `[${u.role}] lanjutan "${c.label}" → "${c.kirim}"`);
        }
      }
  });

  it('semua perintah garis miring, termasuk yang tidak dikenal', () => {
    for (const u of orang) {
      for (const p of PERINTAH) jawabSah(u, p.cmd, `[${u.role}] ${p.cmd}`);
      jawabSah(u, '/tidakada', `[${u.role}] perintah asing`);
    }
    // Menu composer hanya menawarkan perintah yang memang boleh dijalankan.
    const kry = orang.find((o) => o.role === 'KARYAWAN')!;
    for (const p of perintahUntuk(domainTersedia(kry)))
      expect(p.domain === null || bolehDomain(kry, p.domain)).toBe(true);
  });
});

describe('bank pertanyaan', () => {
  it(`${PERTANYAAN.length} pertanyaan × ${AKUN.length} role selalu menghasilkan jawaban`, () => {
    for (const u of orang)
      for (const q of PERTANYAAN) {
        const j = jawabSah(u, q.t, `[${u.role}] (${q.grup}) "${q.t}"`);
        if (q.status)
          expect(q.status, `[${u.role}] "${q.t}" berstatus ${j.status}, di luar harapan`).toContain(j.status);
      }
  });

  it('pertanyaan kosong dan spasi dijawab, bukan dilempar', () => {
    for (const u of orang) for (const t of ['', '   ', '\n']) jawabSah(u, t, `[${u.role}] pertanyaan kosong`);
  });

  it('kalimat sangat panjang tidak memecahkan penjawab', () => {
    const u = orang[0];
    jawabSah(u, `Ringkas problem bulan ini ${'sangat '.repeat(400)}`, '[panjang]');
  });
});

describe('cara pakai dijawab sebagai panduan, bukan sebagai angka', () => {
  // Inti bug-nya: "Bagaimana cara membuat DPR baru?" memuat kata "DPR", dan
  // kata itu dulu memenangkan pemilihan domain, sehingga pertanyaan cara pakai
  // dijawab dengan ringkasan data. Jawaban yang terlihat yakin, tapi salah.
  const CARA: [string, string][] = [
    ['Bagaimana cara membuat DPR baru?', 'New Problem'],
    ['Bagaimana alur validasi laporan?', 'Ajukan Selesai'],
    ['Bagaimana cara ekspor data ke Excel?', 'Export Excel'],
    ['Bagaimana cara ganti kata sandi?', 'Ganti kata sandi'],
    ['Apa arti status OVERDUE?', 'OVERDUE'],
    ['Di mana menu Analysis?', 'menu kiri'],
    ['Apa hak akses role Kadept?', 'Kepala Departemen'],
    ['Apa itu MPR?', 'Monthly Problem Report'],
  ];

  it.each(CARA)('"%s" menjawab dengan panduan yang memuat "%s"', (t, petunjuk) => {
    const u = orang.find((o) => o.role === 'KADEPT')!;
    const j = jawabSah(u, t, `panduan "${t}"`);
    const teks = (j.blok as Blok[])
      .map((b) => (b.type === 'teks' ? b.paragraf.join(' ') : b.type === 'ringkasan' ? b.teks : ''))
      .join(' ');
    expect(teks, `"${t}" tidak memuat petunjuk yang diharapkan`).toContain(petunjuk);
    // Tidak boleh ada blok berangka: pertanyaan cara pakai bukan pertanyaan data.
    expect((j.blok as Blok[]).some((b) => b.type === 'kpi' || b.type === 'tren')).toBe(false);
  });

  it('setiap entri panduan bisa ditemukan lewat pemicunya sendiri', () => {
    const u = orang.find((o) => o.role === 'KADEPT')!;
    for (const p of PANDUAN) {
      const ketemu = cariPanduan(` ${p.kata[0]} `);
      expect(ketemu, `pemicu "${p.kata[0]}" tidak menemukan entri apa pun`).toBeTruthy();
      jawabSah(u, p.judul, `panduan judul "${p.judul}"`);
    }
  });
});

describe('sapaan, permintaan menulis, dan pertanyaan tak dikenali', () => {
  it('sapaan dijawab sopan lalu diarahkan, bukan ditanyai modul', () => {
    const u = orang[0];
    for (const t of ['halo', 'selamat pagi', 'terima kasih']) {
      const j = jawabSah(u, t, `sapaan "${t}"`);
      expect(j.status).toBe('ok');
      const teks = (j.blok as Blok[]).map((b) => (b.type === 'teks' ? b.paragraf.join(' ') : '')).join(' ');
      expect(teks).toContain(u.name.split(' ')[0]);
      expect((j.blok as Blok[]).some((b) => b.type === 'lanjutan')).toBe(true);
    }
  });

  it('permintaan menulis ditolak jujur, tanpa berpura-pura mengerjakannya', () => {
    const u = orang.find((o) => o.role === 'KADEPT')!;
    for (const t of ['Tolong hapus DPR-202612-0001', 'Validasi laporan ini dong', 'Petakan laporan Jarwo itu']) {
      const j = jawabSah(u, t, `mutasi "${t}"`);
      expect(j.status, `"${t}" tidak ditolak`).toBe('unavailable');
      expect(j.alat, `"${t}" sampai memanggil tool`).toBeUndefined();
      const belum = (j.blok as Blok[]).find((b) => b.type === 'belum');
      expect(belum?.type === 'belum' && belum.pesan).toContain('hanya membaca');
    }
  });

  it('pertanyaan tak dikenali memberi saran, bukan sekadar daftar modul', () => {
    const u = orang[0];
    for (const t of ['Berapa harga saham hari ini?', 'Cuaca Jakarta besok bagaimana?', 'asdkjhasd kjhasd', 'siapa presiden indonesia?', 'cuaca besok bagaimana']) {
      const j = jawabSah(u, t, `luar topik "${t}"`);
      const b = j.blok as Blok[];
      // Revisi 2026-12: jawaban jujur, bukan "modul mana?" dan bukan angka.
      expect(j.alat, `"${t}" sampai memanggil tool data`).toBeUndefined();
      expect(b.some((x) => x.type === 'klarifikasi'), `"${t}" dijawab dengan pertanyaan balik soal modul`).toBe(false);
      const teks = b.find((x) => x.type === 'teks');
      expect(teks?.type === 'teks' && teks.paragraf[0], `"${t}" tidak mengaku belum bisa`).toBe('Maaf, saya belum bisa menjawab pertanyaan itu.');
      // Tiga hal yang membuat fallback berguna: penjelasan, saran, tautan.
      expect(b.some((x) => x.type === 'teks'), `"${t}" tidak menjelaskan apa pun`).toBe(true);
      const chips = b.find((x) => x.type === 'lanjutan');
      expect(chips?.type === 'lanjutan' && chips.chips.length, `"${t}" tidak menyarankan apa pun`).toBeGreaterThanOrEqual(3);
      expect(b.some((x) => x.type === 'tautan'), `"${t}" tidak menautkan halaman apa pun`).toBe(true);
    }
  });
});

describe('konteks percakapan', () => {
  it('pertanyaan susulan mewarisi modul, periode, dan departemen', () => {
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    let ctx = answer('Ringkas problem bulan ini', u, { now: NOW }).konteks;
    expect(ctx).toMatchObject({ domain: 'dpr', periode: 'bulan-ini' });

    // "kalau bulan lalu?" tidak menyebut modul: modulnya diwarisi, periodenya ganti.
    const lalu = answer('kalau bulan lalu?', u, { now: NOW, lanjutan: ctx });
    expect(lalu.status).not.toBe('clarify');
    expect(lalu.konteks).toMatchObject({ domain: 'dpr', periode: 'bulan-lalu' });
    ctx = lalu.konteks;

    // Menambah filter departemen; periode bulan lalu harus bertahan.
    const qc = answer('yang department QC saja', u, { now: NOW, lanjutan: ctx });
    expect(qc.konteks).toMatchObject({ domain: 'dpr', periode: 'bulan-lalu', dept: 'qc-proses' });
    ctx = qc.konteks;

    // Kalimat yang menyebut modulnya sendiri TETAP mewarisi periode dan dept.
    const ovd = answer('yang overdue saja', u, { now: NOW, lanjutan: ctx });
    expect(ovd.konteks).toMatchObject({ domain: 'dpr', periode: 'bulan-lalu', dept: 'qc-proses' });
  });

  it('pertanyaan asing tidak ikut terwarisi hanya karena menyebut periode', () => {
    // Pernah terjadi: "Berapa harga saham hari ini?" dijawab dengan angka DPR
    // departemen QC, karena "hari ini" dianggap cukup untuk melanjutkan utas.
    // Menjawab pertanyaan asing dengan angka pabrik jauh lebih buruk daripada
    // mengaku tidak mengerti.
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    const ctx = { domain: 'dpr', periode: 'bulan-lalu', dept: 'qc-proses' };
    for (const t of ['Berapa harga saham hari ini?', 'Cuaca Jakarta besok bagaimana?']) {
      const j = answer(t, u, { now: NOW, lanjutan: ctx });
      expect(j.alat, `"${t}" sampai memanggil tool data`).toBeUndefined();
      expect(j.status).toBe('clarify');
    }
  });

  it('yang disebut terang-terangan mengalahkan konteks utas', () => {
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    const ctx = { domain: 'dpr', periode: 'bulan-lalu', dept: 'qc-proses' };
    const j = answer('Ringkas problem hari ini', u, { now: NOW, lanjutan: ctx });
    expect(j.konteks?.periode, 'periode yang ditulis pengguna kalah dari konteks lama').toBe('hari-ini');
  });

  it('konteks dari klien tidak bisa membuka modul di luar akses', () => {
    // Karyawan tidak punya akses Analysis; konteks utas yang mengaku 'analysis'
    // tidak boleh menjadi pintu belakang.
    const kry = orang.find((o) => o.role === 'KARYAWAN')!;
    expect(bolehDomain(kry, 'analysis')).toBe(false);
    const j = answer('kalau bulan lalu?', kry, { now: NOW, lanjutan: { domain: 'analysis', periode: 'bulan-ini' } });
    expect(j.konteks?.domain, 'konteks palsu dari klien diterima mentah').not.toBe('analysis');
    expect(j.status).not.toBe('error');
  });

  it('konteks dengan preset dan departemen karangan diabaikan, bukan dipakai', () => {
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    const j = answer('Ringkas problem', u, {
      now: NOW,
      lanjutan: { domain: 'dpr', periode: 'abad-ini', dept: 'departemen-hantu' },
    });
    expect(j.status).not.toBe('error');
    expect(j.konteks?.periode).not.toBe('abad-ini');
    expect(j.konteks?.dept).toBeUndefined();
  });
});

describe('detail satu catatan berdasarkan nomornya', () => {
  /**
   * Nomornya dibaca dari store, bukan ditulis tetap: data seed tidak lagi
   * kembali ke nilai yang sama setiap kali, jadi nomor tetap akan membuat uji
   * ini gagal karena alasan yang salah.
   */
  it('nomor DPR dalam lingkup pengguna menghasilkan detailnya, bukan daftar', () => {
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    const r = dbf().reports.find((x) => !x.archived)!;
    for (const t of [r.reportNumber, `Detail ${r.reportNumber}`, `apa isi ${r.reportNumber.toLowerCase()}?`]) {
      const j = jawabSah(u, t, `detail DPR "${t}"`);
      expect(j.status, `"${t}"`).toBe('ok');
      const teks = JSON.stringify(j.blok);
      expect(teks, `"${t}" tidak menyebut nomornya`).toContain(r.reportNumber);
    }
  });

  it('nomor PO menghasilkan detail PO-nya', () => {
    const u = orang.find((o) => o.role === 'ADMIN')!;
    const p = dbf().pos[0];
    const j = jawabSah(u, `Detail ${p.poNumber}`, 'detail PO');
    expect(j.status).toBe('ok');
    expect(JSON.stringify(j.blok)).toContain(p.poNumber);
  });

  it('nomor laporan Jarwo menghasilkan laporan itu', () => {
    const u = orang.find((o) => o.role === 'ADMIN')!;
    // Yang TERTUTUP dianggap arsip dan tidak muncul di inbox.
    const j0 = dbf().jarwo.find((x) => x.jarwoStatus === 'TERBUKA')!;
    const j = jawabSah(u, `Detail ${j0.sourceNumber}`, 'detail Jarwo');
    expect(j.status).toBe('ok');
    expect(JSON.stringify(j.blok)).toContain(j0.sourceNumber);
  });

  it('nomor yang tidak ada dijawab apa adanya, bukan galat', () => {
    const u = orang.find((o) => o.role === 'PIMPINAN')!;
    const j = jawabSah(u, 'Detail DPR-209912-9999', 'nomor tidak ada');
    expect(j.status).not.toBe('error');
    // Tidak boleh mengarang detail untuk nomor yang tidak pernah ada.
    expect(JSON.stringify(j.blok)).not.toMatch(/Departemen.*Produksi/);
  });
});

describe('lingkup role dihormati', () => {
  it('domain di luar akses dijawab forbidden yang sopan, tanpa angka', () => {
    for (const u of orang)
      for (const d of ['dpr', 'analysis', 'mpr', 'jarwo', 'po'] as Domain[]) {
        if (bolehDomain(u, d)) continue;
        const j = jawabSah(u, CONTOH_DOMAIN[d], `[${u.role}] domain tertutup ${d}`);
        expect(j.status, `[${u.role}] ${d} seharusnya ditolak`).toBe('forbidden');

        const belum = (j.blok as Blok[]).find((b) => b.type === 'belum');
        expect(belum, `[${u.role}] ${d} tidak menjelaskan penolakannya`).toBeTruthy();
        if (belum?.type === 'belum') {
          expect(belum.pesan).toContain(LABEL_DOMAIN[d]);
          // Penolakan tidak boleh membocorkan jumlah baris apa pun.
          expect(belum.pesan).not.toMatch(/\d/);
        }
      }
  });

  it('setiap alat yang bisa dipilih selalu lewat pemeriksaan izin domainnya', () => {
    for (const u of orang)
      for (const [alat, d] of Object.entries(DOMAIN_ALAT) as [string, Domain][])
        if (!bolehDomain(u, d)) {
          const j = answer(CONTOH_DOMAIN[d], u, { now: NOW });
          expect(j.alat, `[${u.role}] alat ${alat} dijalankan padahal domain ${d} tertutup`).toBeUndefined();
        }
  });
});
