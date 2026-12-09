import 'server-only';
/**
 * Tool inbox Laporan Jarwo **di dalam Proto**. Tidak pernah mengambil apa pun
 * dari situs Jarwo mana pun: yang dibaca hanya `/jarwo` milik Proto sendiri
 * (SPEC §9; lihat juga uji `tests/unit/bheesa-penjaga.test.ts`).
 */
import { okAtauKosong, type ToolResult } from '../amplop';
import { batasiLimit, SUMBER } from '../config';
import { metrik } from '../katalog-metrik';
import { ringkasanInboxJarwo } from '../sumber/proto';
import { amplop, jarwoAman, type BarisJarwoAman, type KonteksAlat } from './dasar';

export interface DataJarwo {
  alat: 'inbox_jarwo';
  total: number;
  belumDipetakan: number;
  belumDitangani: number;
  sebaran: { id: string; name: string; n: number }[];
  items: BarisJarwoAman[];
}

export function alatJarwo(k: KonteksAlat): ToolResult<DataJarwo> {
  const f = k.niat.filter;
  // Pertanyaan yang menyebut satu nomor laporan dijawab dengan laporan itu,
  // bukan dengan ringkasan periode — atau "kosong" karena laporannya masuk di
  // luar periode bawaan.
  const nomor = k.niat.nomor?.startsWith('JRW-') ? k.niat.nomor : undefined;
  const h = ringkasanInboxJarwo(k.user, {
    periode: k.periode,
    mapped: f.mapped === false ? false : undefined,
    severity: f.priority,
    limit: batasiLimit(10),
    nomor,
  });
  const a = amplop(k, SUMBER.jarwoInbox, {
    ...(nomor ? { nomor } : { dipetakan: f.mapped === false ? 'belum' : 'semua', severity: f.priority.length ? f.priority : 'semua' }),
    arsip: false,
  });
  const data: DataJarwo = {
    alat: 'inbox_jarwo',
    total: h.total,
    belumDipetakan: h.belumDipetakan,
    belumDitangani: h.belumDitangani,
    sebaran: h.sebaran,
    items: h.items.map(jarwoAman),
  };
  return okAtauKosong(a, data, h.total > 0, { metric: metrik('jarwo_belum_ditangani') });
}
