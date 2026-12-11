/**
 * Pengenal niat berbasis aturan. **Tanpa model bahasa**: keputusan domain, tool,
 * periode dan filter harus bisa diuji satu per satu dan sama hasilnya setiap
 * kali (SPEC §9: "Model tak boleh SQL bebas"; model juga tidak memilih tool).
 *
 * Yang dikembalikan hanyalah *niat*. Tidak ada pembacaan data di sini, jadi
 * berkas ini murni dan bebas `server-only`.
 *
 * Tiga keputusan yang disengaja:
 *
 * 1. **Klarifikasi mengalahkan tebakan.** Di bawah ambang keyakinan, atau pada
 *    istilah yang punya lebih dari satu arti sah ("terbaik", "rusak"),
 *    jawabannya adalah pertanyaan — bukan angka yang kelihatan yakin.
 * 2. **"Belum tersedia" mengalahkan domain yang mirip.** "nilai PO" harus
 *    ditolak walau domain PO terbuka, karena kolom uangnya memang tidak
 *    disajikan.
 * 3. **Nomor record mengalahkan segalanya.** Bila kalimatnya memuat
 *    `DPR-202612-0021`, yang diinginkan hampir pasti record itu.
 */
import type { Priority, ReportStatus } from '../../types';
import { DEFINISI_RUSAK, KRITERIA_TERBAIK } from '../config';
import { DOMAIN, LABEL_DOMAIN, type Domain } from '../kebijakan';
import type { MasukanPeriode } from '../periode';
import { periodeDariTeks } from './periode-teks';
import { cariPanduan, KATA_PANDUAN } from '../panduan';
import {
  cocok, cocokSalahSatu, hitungCocok, normalkan,
  KATA_ALAT, KATA_BANTUAN, KATA_BELUM, KATA_DEFINISI, KATA_DOMAIN, KATA_IMPROVEMENT, KATA_KABUR, KATA_KUAT, KATA_MILIK_SAYA,
  KATA_LANJUT, KATA_MUTASI, KATA_OVERDUE, KATA_PRIORITAS, KATA_RUSAK, KATA_SAPAAN, KATA_STATUS, KATA_TANYA, KATA_TERBAIK,
  AMBANG_KATA_KABUR, KATA_PENGISI,
} from './sinonim';

export const ALAT = [
  'ringkasan_dpr', 'daftar_dpr', 'detail_dpr',
  'problem_berulang', 'performa_departemen',
  'laporan_bulanan_mpr', 'peringkat_mpr',
  'inbox_jarwo', 'ringkasan_po',
] as const;
export type NamaAlat = (typeof ALAT)[number];

export const DOMAIN_ALAT: Record<NamaAlat, Domain> = {
  ringkasan_dpr: 'dpr',
  daftar_dpr: 'dpr',
  detail_dpr: 'dpr',
  problem_berulang: 'analysis',
  performa_departemen: 'analysis',
  laporan_bulanan_mpr: 'mpr',
  peringkat_mpr: 'mpr',
  inbox_jarwo: 'jarwo',
  ringkasan_po: 'po',
};

export interface FilterNiat {
  status: ReportStatus[];
  priority: Priority[];
  overdue: boolean;
  /** Nama departemen yang dikenali; id-nya diselesaikan pemanggil. */
  dept: string | null;
  jenis: 'IMPROVEMENT' | '';
  milikSaya: boolean;
  by: 'equipment' | 'category' | null;
  mapped: boolean | null;
  vendor: string | null;
  kriteria: (typeof KRITERIA_TERBAIK)[number]['value'] | null;
}

export interface Klarifikasi {
  pertanyaan: string;
  opsi: { label: string; kirim: string }[];
  catatan?: string;
}

export interface Niat {
  /** Teks asli, dipakai untuk menampilkan ulang pertanyaan. */
  teks: string;
  domain: Domain | null;
  alat: NamaAlat | null;
  periode: MasukanPeriode;
  periodeDisebut: boolean;
  filter: FilterNiat;
  nomor: string | null;
  meta: 'bantuan' | 'definisi' | 'panduan' | 'sapaan' | 'mutasi' | null;
  /** Kunci entri `PANDUAN` bila `meta === 'panduan'`. */
  panduan: string | null;
  klarifikasi: Klarifikasi | null;
  /** Kunci `TAK_TERSEDIA` bila pertanyaannya memang belum bisa dijawab. */
  belum: string | null;
  keyakinan: number;
}

export const AMBANG_KEYAKINAN = 0.6;

const FILTER_KOSONG: FilterNiat = {
  status: [], priority: [], overdue: false, dept: null, jenis: '', milikSaya: false,
  by: null, mapped: null, vendor: null, kriteria: null,
};

const RE_NOMOR = /\b(dpr-\d{6}-\d{4}|jrw-\d{6}-\d{3,4}|po-phm-\d{4}-\d{4})\b/i;

/** Perintah garis miring → niat siap pakai. */
const SLASH: Record<string, Partial<Niat> & { teksGanti?: string }> = {
  '/bantuan': { meta: 'bantuan' },
  '/definisi': { meta: 'definisi' },
  '/dpr': { domain: 'dpr', alat: 'ringkasan_dpr' },
  '/terlambat': { domain: 'dpr', alat: 'daftar_dpr' },
  '/hariini': { domain: 'dpr', alat: 'ringkasan_dpr' },
  '/validasi': { domain: 'dpr', alat: 'daftar_dpr' },
  '/analysis': { domain: 'analysis', alat: 'problem_berulang' },
  '/mpr': { domain: 'mpr', alat: 'laporan_bulanan_mpr' },
  '/jarwo': { domain: 'jarwo', alat: 'inbox_jarwo' },
  '/po': { domain: 'po', alat: 'ringkasan_po' },
};

export interface OpsiParse {
  /** Tanggal acuan WIB `YYYY-MM-DD`. */
  hariIni: string;
  /** Departemen yang ada, untuk mengenali namanya di kalimat. */
  departemen?: readonly { id: string; name: string }[];
  /** Preset periode yang aktif di halaman tempat panel dibuka. */
  periodeHalaman?: string;
  /** Modul halaman tempat panel dibuka; hanya mengurutkan chip klarifikasi. */
  domainHalaman?: Domain | null;
  /**
   * Konteks jawaban sebelumnya di utas ini. Dipakai HANYA untuk melengkapi
   * pertanyaan susulan yang tidak menyebut modulnya sendiri; ia tidak pernah
   * menimpa modul yang disebut terang-terangan di kalimat baru.
   */
  lanjutan?: { domain?: Domain | null; periode?: string; dept?: string } | null;
}

/** Pertanyaan contoh per domain; dipakai chip klarifikasi dan chip sambutan. */
export const CONTOH_DOMAIN: Record<Domain, string> = {
  dpr: 'Ringkas problem bulan ini',
  analysis: 'Masalah apa yang paling sering berulang bulan ini?',
  mpr: 'Ringkas MPR bulan ini',
  jarwo: 'Laporan Jarwo yang belum dipetakan',
  po: 'Purchase Order per status bulan ini',
};

/** Modul halaman aktif ditawarkan lebih dulu: biasanya itu yang dimaksud. */
export const urutDomain = (utama?: Domain | null): Domain[] =>
  utama ? [utama, ...DOMAIN.filter((d) => d !== utama)] : [...DOMAIN];

function klarifikasiDomain(utama?: Domain | null): Klarifikasi {
  return {
    pertanyaan: 'Pertanyaannya bisa menunjuk beberapa modul. Yang mana yang Anda maksud?',
    opsi: urutDomain(utama).map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] })),
  };
}

function klarifikasiTerbaik(): Klarifikasi {
  const tersedia = KRITERIA_TERBAIK.filter((k) => k.tersedia);
  const belum = KRITERIA_TERBAIK.filter((k) => !k.tersedia).map((k) => k.label);
  return {
    pertanyaan: '"Terbaik" bisa diukur beberapa cara. Pakai ukuran yang mana?',
    opsi: tersedia.map((k) => ({ label: k.label, kirim: `Peringkat ${k.label.toLowerCase()} bulan ini` })),
    catatan: belum.length
      ? `Belum tersedia di Proto: ${belum.join(', ')}. Angka MPR hanya mengukur satu sisi kinerja, bukan penilaian HR.`
      : 'Angka MPR hanya mengukur satu sisi kinerja, bukan penilaian HR.',
  };
}

function klarifikasiRusak(): Klarifikasi {
  return {
    pertanyaan: `"Rusak" di Proto bisa berarti beberapa hal. Mana yang Anda maksud?`,
    opsi: [
      { label: 'DPR berdampak Quality', kirim: 'Daftar DPR berdampak quality bulan ini' },
      { label: 'DPR kategori Machine', kirim: 'Daftar DPR kategori machine bulan ini' },
      { label: 'Mesin yang paling sering bermasalah', kirim: 'Mesin apa yang paling sering berulang bulan ini?' },
    ],
    catatan: `Catatan: NG/PPM di pengertian pabrik (${DEFINISI_RUSAK.arti}) belum punya sumber di Proto, jadi tidak bisa dihitung di sini.`,
  };
}

/** Status/prioritas/overdue dan kawan-kawannya dari kalimat. */
function bacaFilter(t: string, o: OpsiParse): FilterNiat {
  const f: FilterNiat = { ...FILTER_KOSONG, status: [], priority: [] };

  for (const [s, kata] of Object.entries(KATA_STATUS)) if (cocokSalahSatu(t, kata)) f.status.push(s as ReportStatus);
  for (const [p, kata] of Object.entries(KATA_PRIORITAS)) if (cocokSalahSatu(t, kata)) f.priority.push(p as Priority);
  f.overdue = cocokSalahSatu(t, KATA_OVERDUE);
  f.milikSaya = cocokSalahSatu(t, KATA_MILIK_SAYA);
  if (cocokSalahSatu(t, KATA_IMPROVEMENT)) f.jenis = 'IMPROVEMENT';
  if (cocok(t, 'kategori') || cocok(t, 'penyebab')) f.by = 'category';
  if (cocok(t, 'mesin') || cocok(t, 'equipment') || cocok(t, 'alat')) f.by = 'equipment';
  if (cocok(t, 'belum dipetakan') || cocok(t, 'tanpa departemen')) f.mapped = false;

  // Departemen dikenali dari master data, bukan daftar kata tetap, supaya
  // departemen baru langsung ikut tanpa mengubah kode.
  for (const d of o.departemen ?? []) if (cocok(t, normalkan(d.name).trim())) f.dept = d.id;
  /*
   * Nama pendek: orang menulis "department QC", bukan "QC Proses". Kata
   * pertama nama departemen dipakai HANYA bila ia menunjuk tepat satu
   * departemen — kalau dua departemen berbagi kata pertama, menebak salah satu
   * lebih buruk daripada tidak menyaring sama sekali.
   */
  if (!f.dept) {
    const pendek = (o.departemen ?? []).filter((d) => cocok(t, normalkan(d.name).trim().split(' ')[0]));
    if (pendek.length === 1) f.dept = pendek[0].id;
  }

  const vendor = t.match(/\bvendor\s+([a-z0-9 ]{2,30}?)\s(?:pada|bulan|periode|hari|minggu|tahun|$)/);
  if (vendor) f.vendor = vendor[1].trim();

  if (cocok(t, 'tervalidasi') || cocok(t, 'problem tervalidasi')) f.kriteria = 'mpr_validated';
  if (cocok(t, 'tercepat') || cocok(t, 'median')) f.kriteria = 'mpr_cepat';
  if (cocok(t, 'per departemen') || cocok(t, 'departemen terbaik')) f.kriteria = 'dept';

  return f;
}

/** Domain dengan skor tertinggi; kata penentu dihitung dua kali. */
function pilihDomain(t: string): { domain: Domain | null; skor: number } {
  let terbaik: Domain | null = null;
  let skor = 0;
  for (const d of DOMAIN) {
    const n = hitungCocok(t, KATA_DOMAIN[d]) + hitungCocok(t, KATA_KUAT[d]);
    if (n > skor) {
      skor = n;
      terbaik = d;
    }
  }
  return { domain: terbaik, skor };
}

function pilihAlat(d: Domain, t: string, f: FilterNiat): NamaAlat {
  switch (d) {
    case 'dpr': {
      const daftar = hitungCocok(t, KATA_ALAT.daftar_dpr);
      const ringkas = hitungCocok(t, KATA_ALAT.ringkasan_dpr);
      // "yang overdue" tanpa kata "berapa" hampir selalu berarti minta daftarnya.
      if (daftar > ringkas || (f.overdue && ringkas === 0) || (f.status.length > 0 && ringkas === 0)) return 'daftar_dpr';
      return 'ringkasan_dpr';
    }
    case 'analysis':
      return hitungCocok(t, KATA_ALAT.performa_departemen) > hitungCocok(t, KATA_ALAT.problem_berulang)
        ? 'performa_departemen'
        : 'problem_berulang';
    case 'mpr':
      return hitungCocok(t, KATA_ALAT.peringkat_mpr) > 0 ? 'peringkat_mpr' : 'laporan_bulanan_mpr';
    case 'jarwo':
      return 'inbox_jarwo';
    case 'po':
      return 'ringkasan_po';
  }
}

export function parse(teks: string, o: OpsiParse): Niat {
  const asli = teks.trim();
  const nomor = asli.match(RE_NOMOR)?.[1]?.toUpperCase() ?? null;
  // Nomor record dibuang sebelum periode dibaca: "DPR-202612-0021" memuat angka
  // yang bisa disalahbaca sebagai tanggal.
  const t = normalkan(nomor ? asli.replace(RE_NOMOR, ' ') : asli);

  const dasar: Niat = {
    teks: asli, domain: null, alat: null, periode: {}, periodeDisebut: false,
    filter: bacaFilter(t, o), nomor, meta: null, panduan: null, klarifikasi: null, belum: null, keyakinan: 0,
  };

  const slash = asli.match(/^(\/[a-z]+)/i)?.[1]?.toLowerCase();
  if (slash) {
    const s = SLASH[slash];
    if (!s) {
      return {
        ...dasar,
        keyakinan: 1,
        klarifikasi: {
          pertanyaan: `Perintah ${slash} tidak dikenal. Pilih salah satu:`,
          opsi: Object.keys(SLASH).map((k) => ({ label: k, kirim: k })),
        },
      };
    }
    const p = periodeDariTeks(t, o.hariIni);
    const niat: Niat = { ...dasar, ...s, keyakinan: 1, periode: p.masukan, periodeDisebut: p.disebut };
    if (slash === '/terlambat') niat.filter = { ...niat.filter, overdue: true };
    if (slash === '/validasi') niat.filter = { ...niat.filter, status: ['PENDING_VALIDATION'] };
    if (slash === '/hariini') {
      niat.periode = p.disebut ? p.masukan : { preset: 'hari-ini' };
      niat.periodeDisebut = true;
    }
    return lengkapiPeriode(niat, o);
  }

  // Permintaan MENULIS diperiksa paling awal, bahkan sebelum nomor record.
  // "Tolong hapus DPR-202612-0021" memuat nomor, dan tanpa penjaga ini ia
  // dijawab dengan detail record itu — seolah perintahnya diterima.
  if (cocokSalahSatu(t, KATA_MUTASI)) return { ...dasar, meta: 'mutasi', keyakinan: 1 };

  // Nomor record: langsung ke detailnya.
  if (nomor) return lengkapiPeriode({ ...dasar, domain: domainNomor(nomor), alat: alatNomor(nomor), keyakinan: 1 }, o);

  if (cocokSalahSatu(t, KATA_BANTUAN)) return { ...dasar, meta: 'bantuan', keyakinan: 1 };

  /*
   * Pertanyaan "cara pakai" HARUS mengalahkan pemilihan domain.
   *
   * "Bagaimana cara membuat DPR baru?" memuat kata "dpr", dan dulu kata itu
   * memenangkan domain sehingga Bheesa menjawabnya dengan ringkasan ANGKA DPR —
   * jawaban yang terlihat yakin tetapi tidak menjawab pertanyaannya.
   *
   * Syaratnya dua: kalimatnya berbentuk pertanyaan cara/arti/letak, DAN ada
   * entri panduan yang cocok. Hanya salah satunya tidak cukup, supaya
   * "berapa DPR open bulan ini" tetap menjadi pertanyaan data.
   */
  // Dicocokkan sebagai substring, bukan kata utuh: pemicunya memang frasa
  // berakhiran spasi ("cara ", "apa arti") yang menempel pada kata berikutnya.
  if (KATA_PANDUAN.some((k) => t.includes(k))) {
    const p = cariPanduan(t);
    if (p) return { ...dasar, meta: 'panduan', panduan: p.kunci, keyakinan: 1 };
  }

  // Sapaan: hanya bila kalimatnya memang pendek dan tidak memuat apa pun yang
  // lain. "Selamat pagi, berapa DPR open?" tetap pertanyaan data.
  if (cocokSalahSatu(t, KATA_SAPAAN) && t.trim().split(/\s+/).length <= 4 && !pilihDomain(t).domain)
    return { ...dasar, meta: 'sapaan', keyakinan: 1 };

  // "Belum tersedia" diperiksa sebelum domain: "nilai PO" tidak boleh lolos
  // sebagai pertanyaan PO biasa.
  for (const b of KATA_BELUM) if (cocokSalahSatu(t, b.kata)) return { ...dasar, belum: b.kunci, keyakinan: 1 };

  if (cocokSalahSatu(t, KATA_DEFINISI)) return { ...dasar, meta: 'definisi', keyakinan: 1 };

  const { domain, skor } = pilihDomain(t);

  // "Terbaik" tanpa ukuran yang jelas → tanya ukurannya.
  if (cocokSalahSatu(t, KATA_TERBAIK) && dasar.filter.kriteria === null)
    return { ...dasar, keyakinan: 1, klarifikasi: klarifikasiTerbaik() };

  // "Rusak" → tanya artinya, kecuali kalimatnya sudah menyebut domain lain yang jelas.
  if (cocokSalahSatu(t, KATA_RUSAK) && (domain === null || domain === 'dpr') && !dasar.filter.status.length)
    return { ...dasar, keyakinan: 1, klarifikasi: klarifikasiRusak() };

  const p = periodeDariTeks(t, o.hariIni);
  const niat: Niat = { ...dasar, periode: p.masukan, periodeDisebut: p.disebut };

  /*
   * Pertanyaan susulan: "kalau bulan lalu?", "yang department QC saja",
   * "tampilkan daftarnya". Kalimatnya tidak menyebut modul karena modulnya
   * baru saja dibicarakan. Bila utas ini memang punya modul sebelumnya, dan
   * kalimat barunya membawa SESUATU yang baru (periode, departemen, status,
   * prioritas, atau permintaan daftar), lanjutkan modul itu alih-alih bertanya
   * ulang — bertanya "modul mana?" setelah pengguna baru saja menyebutnya
   * terasa seperti tidak mendengarkan.
   */
  const dariUtas = o.lanjutan?.domain ?? null;
  // Dua syarat, keduanya wajib: kalimatnya berbunyi seperti lanjutan, DAN ia
  // membawa sesuatu yang baru untuk diterapkan pada modul sebelumnya.
  const terdengarLanjutan = cocokSalahSatu(t, KATA_LANJUT);
  const adaYangBaru =
    p.disebut || Boolean(niat.filter.dept) || niat.filter.status.length > 0 || niat.filter.priority.length > 0 ||
    niat.filter.overdue || niat.filter.milikSaya || hitungCocok(t, KATA_ALAT.daftar_dpr) > 0;
  if (!domain && dariUtas && terdengarLanjutan && adaYangBaru) {
    const warisan: Niat = { ...niat, domain: dariUtas, alat: pilihAlat(dariUtas, t, niat.filter), keyakinan: 0.7 };
    // Departemen yang disebut sebelumnya tetap berlaku sampai diganti.
    if (!warisan.filter.dept && o.lanjutan?.dept) warisan.filter = { ...warisan.filter, dept: o.lanjutan.dept };
    if (!p.disebut && o.lanjutan?.periode) {
      warisan.periode = { preset: o.lanjutan.periode };
      warisan.periodeDisebut = true;
    }
    return lengkapiPeriode(warisan, o);
  }

  if (!domain) {
    // Menyebut topik tetapi bukan modul ("ringkas data bulan ini"): tanya
    // modulnya. Tidak menyebut apa pun yang dikenal: JANGAN tanya modul —
    // daftar modul telanjang bukan jawaban untuk "berapa harga saham hari
    // ini?". Pemanggil (server) menanganinya sebagai pertanyaan tak dikenali
    // dengan saran yang benar-benar menolong.
    const kata = t.trim().split(/\s+/).filter(Boolean);
    // Kata yang membawa subjek: bukan kata tanya, pengisi/waktu, kata kabur
    // ("kondisinya" = "kondisi" + -nya), atau angka.
    const tanpaSubjek = (w: string) => {
      const akar = w.length > 5 ? w.replace(/nya$/, '') : w;
      return KATA_TANYA.includes(akar) || KATA_PENGISI.includes(akar) || KATA_KABUR.includes(akar) || /^\d+$/.test(w);
    };
    const subjek = kata.filter((w) => !tanpaSubjek(w));
    const kabur =
      cocokSalahSatu(t, KATA_KABUR) ||
      // Kata tanya telanjang pada kalimat sangat pendek tanpa subjek lain:
      // kabur, bukan asing. Ada subjek yang tidak dikenal → fallback jujur.
      (kata.length <= AMBANG_KATA_KABUR && subjek.length === 0 && cocokSalahSatu(t, KATA_TANYA));
    if (kabur) return { ...niat, keyakinan: 0.4, klarifikasi: klarifikasiDomain(o.domainHalaman) };
    return { ...niat, keyakinan: 0.2, klarifikasi: null };
  }

  // Satu kata domain yang jelas sudah cukup untuk dijawab (0,6 = tepat di
  // ambang); kata penentu, filter, atau periode menaikkannya. Di bawah ambang,
  // Bheesa bertanya alih-alih menebak.
  let keyakinan = 0.45 + Math.min(0.4, skor * 0.15);
  if (niat.filter.overdue || niat.filter.status.length || niat.filter.priority.length || niat.filter.dept) keyakinan += 0.15;
  if (p.disebut) keyakinan += 0.1;
  keyakinan = Math.min(1, keyakinan);

  if (keyakinan < AMBANG_KEYAKINAN) return { ...niat, domain, keyakinan, klarifikasi: klarifikasiDomain(o.domainHalaman) };

  return lengkapiPeriode({ ...niat, domain, alat: pilihAlat(domain, t, niat.filter), keyakinan }, o);
}

const domainNomor = (n: string): Domain => (n.startsWith('PO-') ? 'po' : n.startsWith('JRW-') ? 'jarwo' : 'dpr');
const alatNomor = (n: string): NamaAlat =>
  n.startsWith('PO-') ? 'ringkasan_po' : n.startsWith('JRW-') ? 'inbox_jarwo' : 'detail_dpr';

/**
 * Periode yang tidak disebut diambil dari halaman tempat panel dibuka. Bila
 * halaman itu pun tidak punya, `tentukanPeriode()` memakai bawaannya.
 */
function lengkapiPeriode(n: Niat, o: OpsiParse): Niat {
  let hasil = n;

  /*
   * Konteks utas mengisi apa yang TIDAK disebut di kalimat baru.
   *
   * Ini berlaku juga ketika kalimat barunya menyebut modulnya sendiri. Tanpa
   * itu, "yang overdue saja" sesudah "DPR QC bulan lalu" akan melompat balik
   * ke bulan ini dan melupakan QC — padahal pengguna jelas masih membicarakan
   * percakapan yang sama. Yang disebut terang-terangan selalu menang.
   */
  if (!hasil.periodeDisebut && o.lanjutan?.periode)
    hasil = { ...hasil, periode: { preset: o.lanjutan.periode }, periodeDisebut: true };

  // Departemen hanya diwarisi di dalam modul yang sama: filter departemen
  // belum tentu berarti hal yang sama saat modulnya berganti.
  if (!hasil.filter.dept && o.lanjutan?.dept && hasil.domain && hasil.domain === o.lanjutan.domain)
    hasil = { ...hasil, filter: { ...hasil.filter, dept: o.lanjutan.dept } };

  // Periode halaman adalah cadangan terakhir, di bawah konteks utas.
  if (hasil.periodeDisebut || !o.periodeHalaman) return hasil;
  return { ...hasil, periode: { preset: o.periodeHalaman } };
}
