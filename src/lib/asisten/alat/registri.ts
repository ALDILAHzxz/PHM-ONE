import 'server-only';
/**
 * Registri tool Bheesa: **satu-satunya** pintu dari pertanyaan ke data.
 *
 * Dua konsekuensi yang disengaja:
 *
 * - Pengenal niat memilih *nama* tool, bukan kueri. Tidak ada jalan dari teks
 *   pengguna ke tabel, kolom, atau filter yang tidak terdaftar di sini.
 * - Fixture gaya Jarwo (`sumber/jarwo-gaya/`) sengaja **tidak** terdaftar.
 *   Domain itu dijawab "belum tersedia" lewat `TAK_TERSEDIA`, supaya angka
 *   simulasi tidak pernah tampil sebagai angka pabrik
 *   (`docs/discovery/PLAN.md` Fase 1 butir 2).
 */
import type { ToolResult } from '../amplop';
import type { Domain } from '../kebijakan';
import type { NamaAlat } from '../niat/parse';
import { alatBerulang, alatPerforma, type DataBerulang, type DataPerforma } from './analysis';
import type { KonteksAlat } from './dasar';
import { daftarDpr, detailDpr, ringkasanDpr, type DataDaftarDpr, type DataDetailDpr, type DataRingkasanDpr } from './dpr';
import { alatJarwo, type DataJarwo } from './jarwo';
import { alatMpr, alatPeringkat, type DataMpr, type DataPeringkat } from './mpr';
import { alatPo, type DataPo } from './po';

export type DataAlat =
  | DataRingkasanDpr
  | DataDaftarDpr
  | DataDetailDpr
  | DataBerulang
  | DataPerforma
  | DataMpr
  | DataPeringkat
  | DataJarwo
  | DataPo;

export interface Alat {
  domain: Domain;
  /** Dipakai di kalimat ringkasan dan log teknis. */
  label: string;
  jalankan: (k: KonteksAlat) => ToolResult<DataAlat>;
}

export const REGISTRI: Record<NamaAlat, Alat> = {
  ringkasan_dpr: { domain: 'dpr', label: 'Ringkasan DPR', jalankan: ringkasanDpr },
  daftar_dpr: { domain: 'dpr', label: 'Daftar DPR', jalankan: daftarDpr },
  detail_dpr: { domain: 'dpr', label: 'Detail DPR', jalankan: detailDpr },
  problem_berulang: { domain: 'analysis', label: 'Problem berulang', jalankan: alatBerulang },
  performa_departemen: { domain: 'analysis', label: 'Performa departemen', jalankan: alatPerforma },
  laporan_bulanan_mpr: { domain: 'mpr', label: 'Laporan bulanan MPR', jalankan: alatMpr },
  peringkat_mpr: { domain: 'mpr', label: 'Peringkat MPR', jalankan: alatPeringkat },
  inbox_jarwo: { domain: 'jarwo', label: 'Inbox Laporan Jarwo', jalankan: alatJarwo },
  ringkasan_po: { domain: 'po', label: 'Ringkasan Purchase Order', jalankan: alatPo },
};

export const NAMA_ALAT = Object.keys(REGISTRI) as NamaAlat[];
