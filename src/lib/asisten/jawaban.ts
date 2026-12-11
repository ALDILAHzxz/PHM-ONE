/**
 * Kontrak jawaban Bheesa. Dipakai **server dan klien**, jadi berkas ini bebas
 * `server-only` dan tidak mengimpor apa pun dari lapisan data.
 *
 * Jawaban selalu berupa daftar blok terstruktur, bukan teks bebas. Alasannya:
 * setiap angka harus datang dari tool yang menghitungnya dan tampil bersama
 * periode, lingkup, sumber dan definisinya (SPEC §6 "UX dan alur"). Teks bebas
 * membuat itu tidak bisa dijamin.
 *
 * Skema divalidasi di klien juga — bukan karena server tidak dipercaya, tetapi
 * supaya versi klien yang tertinggal saat deploy menolak bentuk yang tidak
 * dikenalnya alih-alih merender angka setengah jadi.
 */
import { z } from 'zod';

/** Nada semantik; pemetaan ke warna Proto ada di komponen, bukan di sini. */
export const NADA = ['netral', 'aman', 'perhatian', 'kritis', 'info'] as const;
export type Nada = (typeof NADA)[number];

const nada = z.enum(NADA);
/** Hanya path internal. Tautan keluar tidak pernah dibentuk dari data. */
const path = z.string().regex(/^\/[^\s]*$/, 'tautan harus path internal');

const sRingkasan = z.object({
  type: z.literal('ringkasan'),
  teks: z.string(),
  nada: nada.default('netral'),
  label: z.string().optional(),
});

const sTeks = z.object({ type: z.literal('teks'), paragraf: z.array(z.string()) });

const sKpi = z.object({
  type: z.literal('kpi'),
  kartu: z.array(
    z.object({ label: z.string(), nilai: z.string(), ket: z.string().optional(), nada: nada.default('netral'), href: path.optional() }),
  ),
});

const sFilter = z.object({
  type: z.literal('filter'),
  chips: z.array(z.object({ label: z.string(), nilai: z.string() })),
});

const sTabel = z.object({
  type: z.literal('tabel'),
  judul: z.string().optional(),
  kolom: z.array(z.object({ label: z.string(), angka: z.boolean().optional() })),
  baris: z.array(z.object({ sel: z.array(z.string()), href: path.optional() })),
  total: z.number(),
  lihatSemua: z.object({ label: z.string(), href: path }).optional(),
});

const sTren = z.object({
  type: z.literal('tren'),
  judul: z.string(),
  satuan: z.string(),
  titik: z.array(z.object({ tanggal: z.string(), n: z.number() })),
  /** Uraian aksesibel wajib: grafik tanpa teks tidak terbaca pembaca layar. */
  uraian: z.string(),
});

const sBatang = z.object({
  type: z.literal('batang'),
  judul: z.string(),
  satuan: z.string(),
  data: z.array(z.object({ key: z.string(), label: z.string(), n: z.number(), href: path.optional() })),
  /**
   * Uraian menyebut tiga teratas beserta kontribusi kumulatifnya, jadi batang
   * yang terurut menurun sudah cukup untuk dibaca sebagai pareto tanpa garis
   * kumulatif tersendiri.
   */
  uraian: z.string(),
});

/** Daftar record bergaya kartu: dipakai DPR, karena halaman /reports juga kartu. */
const sItem = z.object({
  type: z.literal('item'),
  judul: z.string(),
  total: z.number(),
  lihatSemua: z.object({ label: z.string(), href: path }).optional(),
  grup: z.array(
    z.object({
      label: z.string(),
      ringkas: z.string(),
      items: z.array(
        z.object({
          id: z.string(),
          judul: z.string(),
          meta: z.string(),
          status: z.string(),
          nada,
          lencana: z.array(z.string()),
          href: path.optional(),
        }),
      ),
    }),
  ),
});

const sMetrik = z.object({
  nama: z.string(),
  rumus: z.string(),
  versi: z.string(),
  satuan: z.string(),
  pembilang: z.number().optional(),
  penyebut: z.number().optional(),
  penyebutLabel: z.string().optional(),
  tahap: z.string().optional(),
  catatan: z.string().optional(),
  sumberKode: z.string().optional(),
});

const sSumber = z.object({
  type: z.literal('sumber'),
  sumber: z.string(),
  /** ISO; klien memformatnya ke WIB. */
  diambil: z.string(),
  demo: z.boolean(),
  sintetis: z.boolean().optional(),
  lingkup: z.string(),
  periode: z.object({ label: z.string(), from: z.string(), to: z.string() }),
  metrik: z.array(sMetrik).default([]),
});

const sKlarifikasi = z.object({
  type: z.literal('klarifikasi'),
  pertanyaan: z.string(),
  opsi: z.array(z.object({ label: z.string(), kirim: z.string() })),
  catatan: z.string().optional(),
});

const sBelum = z.object({
  type: z.literal('belum'),
  pesan: z.string(),
  alternatif: z.string().optional(),
  tersedia: z.array(z.string()),
});

const sLanjutan = z.object({
  type: z.literal('lanjutan'),
  chips: z.array(z.object({ label: z.string(), kirim: z.string() })),
});

const sCatatan = z.object({ type: z.literal('catatan'), teks: z.string(), nada: nada.default('perhatian') });

const sTautan = z.object({
  type: z.literal('tautan'),
  judul: z.string(),
  tautan: z.array(z.object({ id: z.string(), url: path })),
});

export const Blok = z.discriminatedUnion('type', [
  sRingkasan, sTeks, sKpi, sFilter, sTabel, sTren, sBatang, sItem, sSumber, sKlarifikasi, sBelum, sLanjutan, sCatatan, sTautan,
]);
export type Blok = z.infer<typeof Blok>;

export const STATUS_JAWABAN = ['ok', 'empty', 'clarify', 'partial', 'forbidden', 'unavailable', 'error'] as const;
export type StatusJawaban = (typeof STATUS_JAWABAN)[number];

export const Jawaban = z.object({
  id: z.string(),
  status: z.enum(STATUS_JAWABAN),
  /** Alasan baku dari amplop tool; dipakai UI untuk memilih ikon. */
  alasan: z.string().optional(),
  dibuatPada: z.string(),
  /** Nama tool yang dipanggil, untuk audit teknis di klien. */
  alat: z.string().optional(),
  /**
   * Konteks percakapan yang DIPAKAI jawaban ini: modul dan preset periodenya.
   *
   * Klien menyimpannya lalu mengirimkannya kembali pada pertanyaan berikutnya,
   * sehingga "kalau bulan lalu?" atau "yang department QC saja" bisa dipahami
   * sebagai lanjutan. Server tetap memvalidasi ulang nilainya; ini petunjuk,
   * bukan perintah, dan tidak pernah memuat data atau izin.
   */
  konteks: z
    .object({ domain: z.string().optional(), periode: z.string().optional(), dept: z.string().optional() })
    .optional(),
  blok: z.array(Blok),
});
export type Jawaban = z.infer<typeof Jawaban>;

/** Badan permintaan. Klien hanya mengirim teks + konteks halaman. */
export const Permintaan = z.object({
  tanya: z.string().trim().min(1, 'Tulis pertanyaan lebih dulu.').max(1000, 'Pertanyaan terlalu panjang (maksimal 1.000 karakter).'),
  konteks: z
    .object({
      /** Rute halaman tempat panel dibuka; divalidasi ulang di server. */
      rute: z.string().max(200).optional(),
      /** Preset periode yang aktif di halaman itu. */
      periode: z.string().max(40).optional(),
      /**
       * Konteks jawaban SEBELUMNYA di utas yang sama — bukan konteks halaman.
       * Dipakai agar pertanyaan susulan ("kalau bulan lalu?") tahu sedang
       * membicarakan modul dan filter apa. Divalidasi ulang di server.
       */
      lanjutan: z
        .object({
          domain: z.string().max(20).optional(),
          periode: z.string().max(40).optional(),
          dept: z.string().max(60).optional(),
        })
        .optional(),
    })
    .optional(),
});
export type Permintaan = z.infer<typeof Permintaan>;

/** Satu putaran tanya-jawab di utas. */
export interface Putaran {
  id: string;
  tanya: string;
  /** Teks chip yang diklik, bila berbeda dari `tanya` (mis. chip yang mengirim "/definisi"). */
  label?: string;
  pada: string;
  jawaban: Jawaban | null;
}
