import 'server-only';
/**
 * Tool Purchase Order. **PO adalah pembelian, bukan penjualan**, dan nilai
 * uangnya tidak pernah dikembalikan — proyeksi `poAman()` membuang `price`,
 * `sourceEmail` dan `notes` sebelum apa pun meninggalkan server.
 */
import { PO_STATUS_LABEL } from '../../constants';
import { okAtauKosong, type ToolResult } from '../amplop';
import { batasiLimit, SUMBER } from '../config';
import { metrik } from '../katalog-metrik';
import { ringkasanPo } from '../sumber/proto';
import { amplop, poAman, type BarisPoAman, type KonteksAlat } from './dasar';

export interface DataPo {
  alat: 'ringkasan_po';
  total: number;
  perStatus: { key: string; label: string; n: number }[];
  items: BarisPoAman[];
  vendor: string | null;
}

export function alatPo(k: KonteksAlat): ToolResult<DataPo> {
  const f = k.niat.filter;
  // Pertanyaan yang menyebut satu nomor PO dijawab dengan PO itu, bukan dengan
  // ringkasan periode yang kebetulan memuatnya — atau, lebih buruk, "kosong"
  // karena PO-nya dibuat di luar periode bawaan.
  const nomor = k.niat.nomor?.startsWith('PO-') ? k.niat.nomor : undefined;
  const h = ringkasanPo(k.user, { periode: k.periode, vendor: f.vendor ?? undefined, limit: batasiLimit(10), nomor });
  const a = amplop(k, SUMBER.po, {
    ...(nomor ? { nomor } : { vendor: f.vendor ?? 'semua' }),
    nilaiUang: 'tidak disajikan',
  });
  const data: DataPo = {
    alat: 'ringkasan_po',
    total: h.total,
    perStatus: h.perStatus.map((s) => ({ ...s, label: PO_STATUS_LABEL[s.key as keyof typeof PO_STATUS_LABEL] ?? s.key })),
    items: h.items.map(poAman),
    vendor: f.vendor,
  };
  return okAtauKosong(a, data, h.total > 0, { metric: metrik('po_jumlah') });
}
