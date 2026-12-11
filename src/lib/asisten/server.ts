import 'server-only';
/**
 * Orkestrator Bheesa: pertanyaan → niat → izin → tool → blok jawaban.
 *
 * Urutan pemeriksaannya disengaja:
 *
 *   1. perintah/bantuan      — tidak menyentuh data sama sekali;
 *   2. "belum tersedia"      — sebelum domain, supaya "nilai PO" tidak lolos;
 *   3. klarifikasi           — sebelum tool, supaya tidak ada tebakan berangka;
 *   4. izin domain           — sebelum tool, dengan pesan tanpa angka;
 *   5. tool                  — satu-satunya yang membaca data;
 *   6. renderer templat      — mengubah angka menjadi kalimat, bukan sebaliknya.
 *
 * Tidak ada mutasi di jalur ini: tidak membuat, mengubah, menghapus, memetakan,
 * mengirim notifikasi, atau menulis audit domain.
 */
import { randomUUID } from 'node:crypto';
import { opsiDepartemen } from '../data/repositories/master';
import { namaSapaan, ymd } from '../format';
import type { SessionUser } from '../types';
import type { StatusHasil, ToolResult } from './amplop';
import { REGISTRI, type DataAlat } from './alat/registri';
import type { KonteksAlat } from './alat/dasar';
import { TAK_TERSEDIA } from './config';
import { alasanTolak, bolehDomain, DOMAIN, domainTersedia, LABEL_DOMAIN, type Domain } from './kebijakan';
import type { Blok, Jawaban, StatusJawaban } from './jawaban';
import { DAFTAR_METRIK, catatanMetrik, sumberKodeMetrik, type NamaMetrik } from './katalog-metrik';
import { CONTOH_DOMAIN, DOMAIN_ALAT, parse, urutDomain } from './niat/parse';
import { PANDUAN, panduanTerdekat } from './panduan';
import { isPreset, PRESET_BAWAAN, tentukanPeriode } from './periode';
import { blokUntuk, type KonteksRender } from './render/templat';
import { lingkup } from './sumber/proto';

export interface OpsiTanya {
  tanya: string;
  /** Rute halaman tempat panel dibuka; hanya dipakai untuk memilih chip lanjutan. */
  rute?: string;
  /** Preset periode yang aktif di halaman itu. Divalidasi ulang di sini. */
  periodeHalaman?: string;
  /** Konteks jawaban sebelumnya di utas ini, untuk pertanyaan susulan. */
  lanjutan?: { domain?: string; periode?: string; dept?: string } | null;
  now?: Date;
}

const LABEL_LINGKUP: Record<'own' | 'department' | 'all', string> = {
  own: 'Laporan yang melibatkan Anda',
  department: 'Departemen Anda',
  all: 'Semua departemen',
};

/**
 * Rute halaman → modul. Dipakai **hanya** untuk mengurutkan chip saran: modul
 * halaman yang sedang dibuka ditawarkan lebih dulu. Ia tidak pernah memilih
 * domain secara diam-diam — pertanyaan yang tidak jelas tetap diklarifikasi.
 */
const DOMAIN_RUTE: readonly [string, Domain][] = [
  ['/analysis', 'analysis'],
  ['/mpr', 'mpr'],
  ['/jarwo', 'jarwo'],
  ['/purchasing', 'po'],
  ['/reports', 'dpr'],
  ['/my-problem', 'dpr'],
  ['/validasi', 'dpr'],
  ['/dashboard', 'dpr'],
];

const domainRute = (rute?: string): Domain | null =>
  (rute && DOMAIN_RUTE.find(([p]) => rute === p || rute.startsWith(`${p}/`))?.[1]) || null;

const jawab = (
  status: StatusJawaban,
  blok: Blok[],
  extra: { alasan?: string; alat?: string; konteks?: Jawaban['konteks'] } = {},
): Jawaban => ({
  id: randomUUID(),
  status,
  ...(extra.alasan ? { alasan: extra.alasan } : {}),
  ...(extra.alat ? { alat: extra.alat } : {}),
  ...(extra.konteks ? { konteks: extra.konteks } : {}),
  dibuatPada: new Date().toISOString(),
  blok,
});

const PETA_STATUS: Record<StatusHasil, StatusJawaban> = {
  ok: 'ok',
  empty: 'empty',
  forbidden: 'forbidden',
  unavailable: 'unavailable',
  partial: 'partial',
  error: 'error',
};

/**
 * Membuang chip yang `kirim`-nya sudah ada.
 *
 * Wajib: `Balok.tsx` memberi kunci React dari `kirim`. Dua chip dengan `kirim`
 * sama membuat React membuang atau menggandakan salah satunya — chip yang
 * diklik lalu tidak bereaksi. Itu persis keluhan "rekomendasi pertanyaan
 * diklik, Bheesa tidak menjawab". Dua chip dengan pertanyaan identik juga
 * memang tidak ada gunanya, berapa pun label yang ditempelkan di atasnya.
 */
function unik<T extends { kirim: string }>(chips: T[]): T[] {
  const ada = new Set<string>();
  return chips.filter((c) => (ada.has(c.kirim) ? false : (ada.add(c.kirim), true)));
}

/** Chip lanjutan per domain; hanya domain yang boleh dilihat pengguna. */
function lanjutan(u: SessionUser, d: Domain | null): Blok | null {
  const tersedia = domainTersedia(u).filter((x) => x !== d);
  const chips: { label: string; kirim: string }[] = [];
  if (d === 'dpr') chips.push({ label: 'Yang overdue', kirim: 'Daftar DPR yang overdue bulan ini' });
  // Chip mengikuti kapabilitas server: menawarkan pertanyaan yang pasti ditolak
  // hanya membuat pengguna menabrak dinding.
  if ((d === 'dpr' || d === 'analysis') && bolehDomain(u, 'analysis'))
    chips.push({ label: 'Masalah berulang', kirim: 'Masalah apa yang paling sering berulang bulan ini?' });
  if (d === 'mpr') chips.push({ label: 'Peringkat MPR', kirim: 'Peringkat problem tervalidasi terbanyak bulan ini' });
  for (const x of tersedia) chips.push({ label: LABEL_DOMAIN[x], kirim: CONTOH_DOMAIN[x] });
  chips.push({ label: 'Ganti periode: bulan lalu', kirim: `${d ? CONTOH_DOMAIN[d] : 'Ringkas problem'} bulan lalu` });
  // Dedupe dulu, baru dipotong: memotong lebih dulu bisa menyisakan tiga chip
  // ketika salah satunya ternyata kembaran.
  const bersih = unik(chips).slice(0, 4);
  return bersih.length ? { type: 'lanjutan', chips: bersih } : null;
}

function blokBantuan(u: SessionUser): Blok[] {
  const bisa = domainTersedia(u);
  const belum = Object.values(TAK_TERSEDIA).map((x) => x.pesan);
  return [
    {
      type: 'teks',
      paragraf: [
        `Halo ${namaSapaan(u.name)}. Saya Bheesa, asisten data di PHM One. Saya hanya membaca dan merangkum — saya tidak bisa mengubah DPR, memetakan laporan Jarwo, mengubah PO, atau mengirim apa pun.`,
        `Yang bisa saya ringkas sesuai akses Anda: ${bisa.map((d) => LABEL_DOMAIN[d]).join(', ')}.`,
        'Setiap jawaban saya menyertakan periode yang dipakai, lingkup data Anda, sumbernya, waktu pengambilan, dan definisi metriknya.',
        `Yang belum bisa saya jawab: ${belum.join(' ')}`,
      ],
    },
    {
      type: 'lanjutan',
      chips: unik(bisa.map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] }))).slice(0, 4),
    },
  ];
}

function blokDefinisi(u: SessionUser): Blok[] {
  const bisa = new Set(domainTersedia(u));
  const relevan = (Object.keys(DAFTAR_METRIK) as NamaMetrik[]).filter((k) => {
    if (k.startsWith('dpr_')) return bisa.has('dpr');
    if (k.startsWith('analysis_')) return bisa.has('analysis');
    if (k.startsWith('mpr_')) return bisa.has('mpr');
    if (k.startsWith('jarwo_')) return bisa.has('jarwo');
    if (k.startsWith('po_')) return bisa.has('po');
    // Metrik fixture gaya Jarwo tidak dipakai di fase ini.
    return false;
  });
  return [
    { type: 'ringkasan', teks: `Definisi metrik versi katalog yang dipakai Bheesa, ${relevan.length} metrik sesuai akses Anda.`, nada: 'netral' },
    {
      type: 'tabel',
      judul: 'Katalog metrik',
      kolom: [{ label: 'Metrik' }, { label: 'Rumus' }, { label: 'Satuan' }, { label: 'Dihitung di' }],
      baris: relevan.map((k) => ({
        sel: [
          DAFTAR_METRIK[k].name,
          `${DAFTAR_METRIK[k].formula}${catatanMetrik(k) ? ` Catatan: ${catatanMetrik(k)}` : ''}`,
          DAFTAR_METRIK[k].unit,
          sumberKodeMetrik(k) ?? '–',
        ],
      })),
      total: relevan.length,
    },
  ];
}

/** Jawaban "cara pakai": teks SOP, lalu tautan ke halaman tempat melakukannya. */
function blokPanduan(kunci: string, u: SessionUser): Blok[] {
  const p = PANDUAN.find((x) => x.kunci === kunci);
  if (!p) return blokTidakDikenali('', u);

  const blok: Blok[] = [
    { type: 'ringkasan', teks: p.judul, nada: 'info' },
    { type: 'teks', paragraf: [...p.paragraf] },
  ];
  if (p.tautan?.length)
    blok.push({ type: 'tautan', judul: 'Halaman terkait', tautan: p.tautan.map((t) => ({ id: t.label, url: t.url })) });
  blok.push({
    type: 'lanjutan',
    chips: unik([
      ...panduanTerdekat(p.judul.toLowerCase(), 2)
        .filter((x) => x.kunci !== p.kunci)
        .map((x) => ({ label: x.judul, kirim: x.judul })),
      { label: 'Apa saja yang bisa ditanyakan?', kirim: 'Apa saja yang bisa ditanyakan?' },
    ]).slice(0, 3),
  });
  return blok;
}

/** Sapaan dijawab sopan, lalu langsung diarahkan ke yang bisa saya kerjakan. */
function blokSapaan(u: SessionUser): Blok[] {
  const bisa = domainTersedia(u);
  return [
    {
      type: 'teks',
      paragraf: [
        `Halo ${namaSapaan(u.name)}, senang membantu.`,
        `Saya Bheesa, asisten data PHM One. Saya bisa merangkum ${bisa.map((d) => LABEL_DOMAIN[d]).join(', ')} sesuai akses Anda, dan menjelaskan cara memakai aplikasinya.`,
        'Pilih salah satu di bawah, atau tanyakan apa pun soal angka dan cara kerja PHM One.',
      ],
    },
    {
      type: 'lanjutan',
      chips: unik([
        ...bisa.map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] })),
        { label: 'Cara membuat DPR', kirim: 'Bagaimana cara membuat DPR baru?' },
      ]).slice(0, 4),
    },
  ];
}

/**
 * Permintaan menulis ditolak dengan jujur, lalu diarahkan ke halaman tempat
 * aksinya benar-benar bisa dilakukan. Menolak tanpa menunjukkan jalan keluar
 * membuat pengguna buntu.
 */
function blokMutasi(u: SessionUser): Blok[] {
  return [
    {
      type: 'belum',
      pesan: 'Saya hanya membaca dan merangkum data. Saya tidak bisa membuat, mengubah, menghapus, memvalidasi, memetakan, atau mengirim apa pun.',
      alternatif: 'Aksi itu dilakukan sendiri di halaman modulnya, supaya tercatat atas nama Anda di jejak audit.',
      tersedia: domainTersedia(u).map((d) => LABEL_DOMAIN[d]),
    },
    {
      type: 'tautan',
      judul: 'Lakukan di halaman ini',
      tautan: [
        { id: 'Buat DPR baru', url: '/reports/new' },
        { id: 'Daftar Problem Report', url: '/reports' },
        { id: 'Antrean validasi', url: '/validasi' },
      ],
    },
    {
      type: 'lanjutan',
      chips: unik([
        { label: 'Cara membuat DPR', kirim: 'Bagaimana cara membuat DPR baru?' },
        { label: 'Alur validasi', kirim: 'Bagaimana alur validasi laporan?' },
        { label: 'Apa saja yang bisa ditanyakan?', kirim: 'Apa saja yang bisa ditanyakan?' },
      ]),
    },
  ];
}

/**
 * Pertanyaan yang benar-benar tidak dikenali.
 *
 * Tidak boleh berupa galat dan tidak boleh berupa daftar modul telanjang:
 * jawabannya menjelaskan apa yang bisa ditanyakan, menawarkan tiga pertanyaan
 * terdekat, dan menautkan halaman yang relevan.
 */
function blokTidakDikenali(teks: string, u: SessionUser): Blok[] {
  const bisa = domainTersedia(u);
  const dekat = panduanTerdekat(teks, 3);
  return [
    {
      type: 'teks',
      paragraf: [
        // Revisi 2026-12: jujur bahwa ini di luar kemampuan, bukan "belum menangkap maksud".
        'Maaf, saya belum bisa menjawab pertanyaan itu.',
        `Yang bisa saya jawab: angka dari ${bisa.map((d) => LABEL_DOMAIN[d]).join(', ')} sesuai akses Anda, dan cara memakai PHM One — membuat DPR, arti tiap status, alur validasi, cara ekspor, sampai hak akses tiap role.`,
        'Saya tidak menjawab hal di luar PHM One, dan saya tidak pernah menebak angka.',
      ],
    },
    {
      type: 'lanjutan',
      chips: unik([
        ...dekat.map((p) => ({ label: p.judul, kirim: p.judul })),
        ...bisa.slice(0, 2).map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] })),
        { label: 'Apa saja yang bisa ditanyakan?', kirim: 'Apa saja yang bisa ditanyakan?' },
      ]).slice(0, 4),
    },
    { type: 'tautan', judul: 'Halaman terkait', tautan: [{ id: 'Bantuan & SOP', url: '/bantuan' }, { id: 'Dashboard', url: '/dashboard' }] },
  ];
}

function blokBelum(kunci: string, u: SessionUser): Blok[] {
  const t = TAK_TERSEDIA[kunci];
  const tersedia = domainTersedia(u).map((d) => LABEL_DOMAIN[d]);
  return [
    {
      type: 'belum',
      pesan: t?.pesan ?? 'Data itu belum tersedia di PHM One Proto.',
      ...(t?.alternatif ? { alternatif: t.alternatif } : {}),
      tersedia,
    },
    { type: 'lanjutan', chips: unik(domainTersedia(u).map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] }))).slice(0, 3) },
  ];
}

export function tanya(u: SessionUser, o: OpsiTanya): Jawaban {
  const now = o.now ?? new Date();
  const hariIni = ymd(now);
  const periodeHalaman = o.periodeHalaman && isPreset(o.periodeHalaman) ? o.periodeHalaman : undefined;

  // Konteks halaman divalidasi ulang di sini: yang dikirim klien hanyalah
  // petunjuk, dan pengaruhnya terbatas pada urutan chip serta periode bawaan.
  const domainHalaman = domainRute(o.rute);

  /*
   * Konteks utas dari klien adalah PETUNJUK, bukan perintah: modulnya harus
   * salah satu domain yang dikenal DAN boleh dilihat pengguna ini, presetnya
   * harus preset yang sah, dan departemennya harus departemen yang ada.
   * Tanpa pemeriksaan ini, klien bisa meminta modul di luar aksesnya hanya
   * dengan menulis konteks sendiri.
   */
  const deptSah = new Set(opsiDepartemen().map((x) => x.value));
  const dl = o.lanjutan;
  const konteksUtas = dl
    ? {
        domain: dl.domain && DOMAIN.includes(dl.domain as Domain) && bolehDomain(u, dl.domain as Domain)
          ? (dl.domain as Domain)
          : null,
        ...(dl.periode && isPreset(dl.periode) ? { periode: dl.periode } : {}),
        ...(dl.dept && deptSah.has(dl.dept) ? { dept: dl.dept } : {}),
      }
    : null;

  const niat = parse(o.tanya, {
    hariIni,
    departemen: opsiDepartemen().map((x) => ({ id: x.value, name: x.label })),
    periodeHalaman,
    domainHalaman,
    lanjutan: konteksUtas,
  });

  if (niat.meta === 'bantuan') return jawab('ok', blokBantuan(u));
  if (niat.meta === 'sapaan') return jawab('ok', blokSapaan(u));
  // Permintaan menulis ditolak sebelum apa pun menyentuh data.
  if (niat.meta === 'mutasi') return jawab('unavailable', blokMutasi(u), { alasan: 'read_only' });
  if (niat.meta === 'panduan' && niat.panduan) return jawab('ok', blokPanduan(niat.panduan, u));

  if (niat.belum) {
    // Pertanyaan soal kolom uang PO dari pengguna yang tidak berhak atas PO
    // dijawab "tidak punya akses", bukan "belum tersedia": yang menghalangi
    // lebih dulu adalah izinnya, dan jawaban itu tidak menyebut apa pun soal
    // isi datanya.
    if (niat.belum === 'po_nilai' && !bolehDomain(u, 'po'))
      return jawab('forbidden', [{ type: 'belum', pesan: alasanTolak('po'), tersedia: domainTersedia(u).map((d) => LABEL_DOMAIN[d]) }], {
        alasan: 'out_of_scope',
      });
    return jawab('unavailable', blokBelum(niat.belum, u), { alasan: TAK_TERSEDIA[niat.belum]?.reason });
  }
  if (niat.meta === 'definisi') return jawab('ok', blokDefinisi(u));

  if (niat.klarifikasi) {
    const k = niat.klarifikasi;
    return jawab('clarify', [
      { type: 'klarifikasi', pertanyaan: k.pertanyaan, opsi: unik(k.opsi), ...(k.catatan ? { catatan: k.catatan } : {}) },
    ]);
  }

  if (!niat.alat || !niat.domain) {
    // Tidak ada satu pun kata yang dikenali: beri jawaban fallback yang
    // menolong, bukan daftar modul telanjang.
    if (niat.keyakinan < 0.3) return jawab('clarify', blokTidakDikenali(niat.teks.toLowerCase(), u));
    return jawab('clarify', [
      {
        type: 'klarifikasi',
        pertanyaan: 'Saya belum menangkap modul yang Anda maksud. Pilih salah satu:',
        opsi: unik(
          urutDomain(domainHalaman)
            .filter((d) => bolehDomain(u, d))
            .map((d) => ({ label: LABEL_DOMAIN[d], kirim: CONTOH_DOMAIN[d] })),
        ),
      },
    ]);
  }

  const domain = DOMAIN_ALAT[niat.alat];
  if (!bolehDomain(u, domain))
    return jawab('forbidden', [{ type: 'belum', pesan: alasanTolak(domain), tersedia: domainTersedia(u).map((d) => LABEL_DOMAIN[d]) }], {
      alasan: 'out_of_scope',
    });

  // Bawaannya "bulan ini" (PRESET_BAWAAN.tren): pertanyaan tanpa periode hampir
  // selalu soal bulan berjalan, dan chip periode membuat pilihan itu terlihat.
  const hp = tentukanPeriode(niat.periode, PRESET_BAWAAN.tren, hariIni);
  const k: KonteksAlat = { user: u, niat, periode: hp.periode, now, ...(hp.dipangkas ? { dipangkas: hp.dipangkas } : {}) };
  const lp = lingkup(u);
  const kr: KonteksRender = {
    lingkup: LABEL_LINGKUP[lp.level] + (lp.level === 'all' ? '' : ` (${lp.department ?? '–'})`),
    dept: niat.filter.dept ? (opsiDepartemen().find((x) => x.value === niat.filter.dept)?.label ?? null) : null,
    hariIni,
  };

  let mentah: ToolResult<DataAlat>;
  try {
    mentah = REGISTRI[niat.alat].jalankan(k);
  } catch (e) {
    // Pesan galat tidak pernah memuat isi data (SPEC §6).
    console.error('[bheesa] tool gagal', niat.alat, e instanceof Error ? e.message : 'tidak diketahui');
    return jawab('error', [
      { type: 'catatan', teks: 'Data gagal dibaca. Coba lagi sebentar; bila tetap gagal, laporkan ke Admin.', nada: 'kritis' },
    ], { alasan: 'internal', alat: niat.alat });
  }

  const hasil: ToolResult<DataAlat> = hp.dipangkas
    ? { ...mentah, status: mentah.status === 'ok' ? 'partial' : mentah.status, warnings: [hp.dipangkas, ...(mentah.warnings ?? [])] }
    : mentah;

  const blok = blokUntuk(hasil, kr);
  if (hasil.status === 'empty')
    blok.push({
      type: 'catatan',
      teks: `Tidak ada data pada filter ini. Periode yang dipakai ${hasil.period.label}; coba perluas periodenya lewat chip di bawah.`,
      nada: 'perhatian',
    });

  const l = lanjutan(u, domain);
  if (l) blok.push(l);

  return jawab(PETA_STATUS[hasil.status], blok, {
    ...(hasil.reason ? { alasan: hasil.reason } : {}),
    alat: niat.alat,
    // Dibawa pulang klien lalu dikirim lagi pada pertanyaan berikutnya.
    konteks: {
      domain,
      // Preset yang BENAR-BENAR dipakai: yang disebut di kalimat, kalau tidak
      // yang diwarisi dari utas, kalau tidak bawaan "bulan ini".
      periode: niat.periode.preset && isPreset(niat.periode.preset) ? niat.periode.preset : PRESET_BAWAAN.tren,
      ...(niat.filter.dept ? { dept: niat.filter.dept } : {}),
    },
  });
}
