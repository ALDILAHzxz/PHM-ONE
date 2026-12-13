/** Skema zod yang dipakai klien DAN server (DPR-FORM-03). */
import { z } from 'zod';
import { DAMPAKS, KATEGORI_LAINNYA, MAX_FOTO, MAX_VIDEO_BYTES, MAX_VIDEO_SEC, PRIORITIES, SHIFTS, VIDEO_MIME } from '../constants';
import { ymd } from '../format';
import { criticalTanpaFoto } from './aturan-form';
import type { Dampak, MediaKind, Priority, Shift } from '../types';

const tanggal = (pesan: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, pesan);
const teks = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter.`);

const KIND = ['FOTO_BEFORE', 'FOTO_AFTER', 'VIDEO_BEFORE', 'VIDEO_AFTER'] as const satisfies readonly MediaKind[];

export const skemaMedia = z
  .object({
    id: z.uuid(),
    kind: z.enum(KIND),
    mimeType: z.string().max(60),
    sizeBytes: z.number().int().positive(),
    durationSec: z.number().positive().optional(),
    /** Pratinjau kecil; berkas asli tidak dikirim ke server pada prototipe. */
    thumbnailUrl: z
      .string()
      .max(500_000, 'Pratinjau terlalu besar.')
      .regex(/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/, 'Pratinjau tidak sah.')
      .optional(),
  })
  .superRefine((m, ctx) => {
    if (m.kind.startsWith('FOTO')) {
      if (!/^image\/(jpeg|webp|png)$/.test(m.mimeType)) ctx.addIssue({ code: 'custom', message: 'Format foto harus JPEG, WebP, atau PNG.' });
      if (m.sizeBytes > 1024 * 1024) ctx.addIssue({ code: 'custom', message: 'Foto maksimal 1 MB setelah dikompres.' });
    } else {
      if (!VIDEO_MIME.includes(m.mimeType)) ctx.addIssue({ code: 'custom', message: 'Format video harus MP4, MOV, atau WebM.' });
      if (m.sizeBytes > MAX_VIDEO_BYTES) ctx.addIssue({ code: 'custom', message: 'Video maksimal 100 MB.' });
      if ((m.durationSec ?? 0) > MAX_VIDEO_SEC + 0.5) ctx.addIssue({ code: 'custom', message: 'Video maksimal 60 detik.' });
    }
  });
export type MediaInput = z.output<typeof skemaMedia>;

/** Angka pabrik opsional: kosong berarti "tidak diisi", bukan nol. */
const angkaOpsional = (maks: number, pesan: string) =>
  z.union([z.literal(''), z.coerce.number().int().min(0, pesan).max(maks, pesan)]).optional();

const dasar = z.object({
  tanggal: tanggal('Isi tanggal kejadian.'),
  jam: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Isi jam kejadian.'),
  section: teks(80).optional(),
  locationId: z.string().max(60).nullable(),
  machineId: z.string().min(1, 'Pilih mesin/equipment.').max(60),
  // FRM-03: kategori wajib. Pareto penyebab bolong bila boleh kosong.
  categoryId: z.string().min(1, 'Pilih kategori penyebab.').max(60),
  categoryNote: teks(200).optional(),
  dampak: z.array(z.enum(DAMPAKS as [Dampak])).max(6),
  description: teks(2000).min(10, 'Deskripsi minimal 10 karakter.'),
  priority: z.enum(PRIORITIES as [Priority], { error: 'Pilih priority.' }),
  jenis: z.enum(['MASALAH', 'IMPROVEMENT'], { error: 'Pilih jenis laporan.' }),
  dueDate: tanggal('Isi target selesai.'),
  picDepartmentIds: z.array(z.string().max(60)).min(1, 'Pilih minimal 1 PIC Department.').max(11),
  picUserIds: z.array(z.string().max(60)).max(20),
  temporaryAction: teks(1000).optional(),
  // FRM-06: konteks lantai produksi. Semuanya opsional.
  shift: z.union([z.literal(''), z.enum(SHIFTS as [Shift])]).optional(),
  partNumber: teks(60).optional(),
  customerImpact: teks(80).optional(),
  ngQty: angkaOpsional(1_000_000, 'Jumlah NG antara 0 dan 1.000.000 pcs.'),
  downtimeMin: angkaOpsional(100_000, 'Downtime antara 0 dan 100.000 menit.'),
  lineStopped: z.boolean().optional(),
});

/**
 * `when: selalu` membuat aturan lintas kolom tetap dinilai walau kolom lain
 * belum lengkap, sehingga alasan di bawah tombol simpan selalu utuh.
 */
const selalu = () => true;
type Sebagian<T> = { [K in keyof T]?: T[K] };
const target = {
  cek: (v: Sebagian<{ tanggal: string; dueDate: string }>) => !v.tanggal || !v.dueDate || v.dueDate >= v.tanggal,
  opsi: { path: ['dueDate'], message: 'Target selesai tidak boleh sebelum tanggal laporan.', when: selalu },
};
const hitung = (v: Sebagian<{ media: { kind: MediaKind }[] }>, kind: MediaKind) => (v.media ?? []).filter((m) => m.kind === kind).length;

/**
 * FRM-01: tanggal kejadian tidak boleh melewati hari ini. Dipakai di klien agar
 * tombol Simpan terkunci; server memeriksa ulang terhadap jam servernya sendiri
 * (lihat `buatLaporan`/`ubahLaporan`), jadi jam perangkat tidak bisa menembusnya.
 */
const tidakDiMasaDepan = {
  cek: (v: Sebagian<{ tanggal: string }>) => !v.tanggal || v.tanggal <= ymd(new Date()),
  opsi: { path: ['tanggal'], message: 'Tanggal kejadian tidak boleh melewati hari ini.', when: selalu },
};

/** FRM-03: "Lainnya" tanpa keterangan tidak membentuk Pareto yang berguna. */
const lainnyaBerketerangan = {
  cek: (v: Sebagian<{ categoryId: string; categoryNote: string }>) =>
    v.categoryId !== KATEGORI_LAINNYA || Boolean(v.categoryNote?.trim()),
  opsi: { path: ['categoryNote'], message: 'Kategori "Lainnya" wajib diberi keterangan.', when: selalu },
};

export const skemaLaporanBaru = dasar
  .extend({
    reportedForId: z.string().max(60).nullable().default(null),
    jarwoId: z.string().max(60).nullable().default(null),
    media: z.array(skemaMedia).max(2 * MAX_FOTO),
  })
  .refine(target.cek, target.opsi)
  .refine(tidakDiMasaDepan.cek, tidakDiMasaDepan.opsi)
  .refine(lainnyaBerketerangan.cek, lainnyaBerketerangan.opsi)
  .refine((v) => !criticalTanpaFoto(v.priority, hitung(v, 'FOTO_BEFORE')), {
    path: ['media'],
    message: 'Priority CRITICAL wajib disertai minimal 1 Foto Before.',
    when: selalu,
  })
  .refine((v) => hitung(v, 'FOTO_BEFORE') <= MAX_FOTO, { path: ['media'], message: `Maksimal ${MAX_FOTO} foto.` })
  .refine((v) => hitung(v, 'VIDEO_BEFORE') <= 1, { path: ['media'], message: 'Maksimal 1 video.' })
  .refine((v) => !v.media.some((m) => m.kind.endsWith('AFTER')), { path: ['media'], message: 'Bukti After diunggah saat penanganan.' });

/** DPR-FORM-05: foto CRITICAL diperiksa server terhadap media tersimpan. */
export const skemaLaporanUbah = dasar
  .extend({ id: z.string(), versi: z.number().int().nonnegative().optional() })
  .refine(target.cek, target.opsi)
  .refine(tidakDiMasaDepan.cek, tidakDiMasaDepan.opsi)
  .refine(lainnyaBerketerangan.cek, lainnyaBerketerangan.opsi);

export type LaporanBaru = z.output<typeof skemaLaporanBaru>;
export type LaporanUbah = z.output<typeof skemaLaporanUbah>;

/** Isi form di klien: priority boleh kosong sebelum dipilih. */
export type FormLaporan = Omit<LaporanBaru, 'priority' | 'media'> & { priority: Priority | '' };

export const LABEL_KOLOM: Record<string, string> = {
  tanggal: 'Tanggal',
  jam: 'Jam',
  machineId: 'Mesin',
  categoryId: 'Kategori',
  categoryNote: 'Keterangan kategori',
  description: 'Deskripsi',
  priority: 'Priority',
  jenis: 'Jenis Laporan',
  ngQty: 'NG (pcs)',
  downtimeMin: 'Downtime (menit)',
  picDepartmentIds: 'PIC Department',
  dueDate: 'Target selesai',
  media: 'Foto Before',
};

export interface KolomKurang {
  field: string;
  label: string;
  pesan: string;
}

/** Kolom yang belum sah, berurutan sesuai form. Dipakai teks alasan tombol simpan. */
export function kolomKurang(skema: z.ZodType, data: unknown): KolomKurang[] {
  const h = skema.safeParse(data);
  if (h.success) return [];
  const urut = Object.keys(LABEL_KOLOM);
  const peta = new Map<string, KolomKurang>();
  for (const i of h.error.issues) {
    const field = String(i.path[0] ?? '');
    if (!peta.has(field)) peta.set(field, { field, label: LABEL_KOLOM[field] ?? field, pesan: i.message });
  }
  return [...peta.values()].sort((a, b) => urut.indexOf(a.field) - urut.indexOf(b.field));
}

export function kalimatKurang(k: { label: string }[]): string {
  return `Lengkapi ${k.length} kolom wajib: ${k.map((x) => x.label).join(', ')}.`;
}

// --- Aksi pada laporan ---------------------------------------------------------

/**
 * `versi` = `version` laporan saat form dibuka. Server menolak bila laporan
 * sudah berubah sejak itu. Opsional supaya pemanggil lama (dan aksi yang
 * sifatnya menambah, seperti unggah media) tetap jalan tanpa mengirimnya.
 */
export const skemaId = z.object({ id: z.string().max(60), versi: z.number().int().nonnegative().optional() });
export const skemaPenanganan = skemaId.extend({
  rootCause: teks(2000).optional(),
  actionDescription: teks(2000).optional(),
  /** CAPA (ALR-02): dua tindakan berbeda untuk satu masalah, bukan dua jenis laporan. */
  correctiveAction: teks(2000).optional(),
  preventiveAction: teks(2000).optional(),
  completionDate: tanggal('Tanggal tidak sah.').or(z.literal('')).optional(),
});
export const skemaTunggu = skemaId.extend({ waitingReason: teks(500).min(3, 'Isi apa yang ditunggu.') });
export const skemaValidasi = skemaId.extend({ komentar: teks(1000).optional() });
export const skemaTolak = skemaId.extend({ komentar: teks(1000).min(10, 'Alasan penolakan minimal 10 karakter.') });
/**
 * Alasan pembatalan — satu aturan untuk dialog (tombol aktif/nonaktif) dan
 * server (skema). Dihitung setelah spasi di tepi dibuang.
 */
export const MIN_ALASAN_BATAL = 3;
export const PESAN_ALASAN_BATAL = `Isi alasan pembatalan, minimal ${MIN_ALASAN_BATAL} karakter.`;
export function galatAlasanBatal(alasan: string): string | null {
  return alasan.trim().length >= MIN_ALASAN_BATAL ? null : PESAN_ALASAN_BATAL;
}
export const skemaBatal = skemaId.extend({ alasan: teks(500).min(MIN_ALASAN_BATAL, PESAN_ALASAN_BATAL) });
export const skemaKoreksi = skemaId.extend({
  description: teks(2000).min(10, 'Deskripsi minimal 10 karakter.'),
  rootCause: teks(2000).optional(),
  actionDescription: teks(2000).min(1, 'Isi deskripsi tindakan.'),
  correctiveAction: teks(2000).optional(),
  preventiveAction: teks(2000).optional(),
  priority: z.enum(PRIORITIES as [Priority]),
  categoryId: z.string().max(60).nullable(),
  alasan: teks(500).min(3, 'Isi alasan koreksi.'),
});
export const skemaTambahMedia = z.object({ reportId: z.string().max(60), media: skemaMedia });
