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
import {
  cocok, cocokSalahSatu, hitungCocok, normalkan,
  KATA_ALAT, KATA_BANTUAN, KATA_BELUM, KATA_DEFINISI, KATA_DOMAIN, KATA_IMPROVEMENT, KATA_KABUR, KATA_KUAT, KATA_MILIK_SAYA,
  KATA_OVERDUE, KATA_PRIORITAS, KATA_RUSAK, KATA_STATUS, KATA_TERBAIK,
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
  meta: 'bantuan' | 'definisi' | null;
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
    filter: bacaFilter(t, o), nomor, meta: null, klarifikasi: null, belum: null, keyakinan: 0,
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

  // Nomor record: langsung ke detailnya.
  if (nomor) return lengkapiPeriode({ ...dasar, domain: domainNomor(nomor), alat: alatNomor(nomor), keyakinan: 1 }, o);

  if (cocokSalahSatu(t, KATA_BANTUAN)) return { ...dasar, meta: 'bantuan', keyakinan: 1 };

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

  if (!domain) {
    // Menyebut topik tetapi bukan modul: tanya modulnya.
    const kabur = cocokSalahSatu(t, KATA_KABUR);
    return { ...niat, keyakinan: kabur ? 0.4 : 0.2, klarifikasi: klarifikasiDomain(o.domainHalaman) };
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
  if (n.periodeDisebut || !o.periodeHalaman) return n;
  return { ...n, periode: { preset: o.periodeHalaman } };
}
