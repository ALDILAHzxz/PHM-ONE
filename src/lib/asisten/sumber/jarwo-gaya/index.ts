/**
 * Pintu tunggal fixture bergaya Jarwo.
 *
 * Folder ini **tidak boleh** mengimpor apa pun dari `src/lib/data/*` kecuali
 * `seed/prng` (generator acak deterministik), supaya data simulasi tidak bisa
 * tercampur dengan data Proto — SPEC §A4 dan §A9.5. Ada tesnya.
 */
export { TANGGAL_ACUAN, RENTANG_ACUAN } from './dasar';

export {
  ringkasanDelivery, daftarCustomer, PERIODE_DELIVERY, PERINGATAN_DELIVERY, TOTAL_PLAN, TOTAL_TERKIRIM,
  type BarisDelivery, type RingkasanDelivery,
} from './delivery';

export {
  ringkasanQuality, semuaPpm, trenHarian, itemTerbanyak, paretoJenis, BASIS_PPM, TOTAL_NG, TOTAL_ITEM_TERATAS,
  JUMLAH_ITEM_BER_NG, PERIODE_QUALITY, PERINGATAN_PPM, PERINGATAN_PARETO_JENIS,
  type AngkaPpm, type HariNg, type ItemNg, type JenisNgBaris, type RingkasanQuality,
} from './quality';

export {
  ringkasanProduction, perJam, perMesin, pareto4M, PLAN_HARIAN, AKTUAL, TARGET_CUTOFF, CUTOFF, JUMLAH_MESIN,
  TOTAL_4M, PERIODE_PRODUCTION, PERINGATAN_PRODUKSI,
  type Baris4M, type JamProduksi, type MesinProduksi, type RingkasanProduction,
} from './production';

export {
  ringkasanOpenItems, departemenOpenItems, SARINGAN, LABEL_SARINGAN, TOTAL_ITEM, PERINGATAN_TUMPANG,
  type BarisDeptItem, type RingkasanOpenItems, type Saringan,
} from './open-items';
