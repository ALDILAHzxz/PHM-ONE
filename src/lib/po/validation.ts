import { z } from 'zod';
import type { PurchaseOrder } from '../types';

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Isi tenggat.');

export const skemaItem = z.object({
  name: z.string().trim().min(2, 'Isi nama item.').max(120),
  partNumber: z.string().trim().max(40).optional(),
  qty: z.number({ error: 'Isi jumlah.' }).positive('Jumlah harus lebih dari 0.').max(1_000_000),
  unit: z.string().trim().min(1, 'Isi satuan.').max(12),
  price: z.number().nonnegative('Harga tidak boleh negatif.').max(1e12).optional(),
});

const isiPo = z.object({
  sourceEmail: z
    .object({ from: z.string().trim().max(200), subject: z.string().trim().max(300), receivedAt: z.string().max(40), bodyText: z.string().max(20_000) })
    .nullable(),
  supplierOrCustomer: z.string().trim().min(3, 'Isi nama mitra.').max(120),
  items: z.array(skemaItem).min(1, 'Minimal 1 item.').max(30),
  dueDate: tanggal,
  notes: z.string().trim().max(1000).optional(),
  linkedReportIds: z.array(z.string().max(60)).max(20),
});

export const skemaPoBaru = isiPo.extend({ terbitkan: z.boolean() });
export const skemaPoUbah = isiPo.extend({ id: z.string().max(60), terbitkan: z.boolean() });
export type PoInput = z.output<typeof skemaPoBaru>;
export type PoUbah = z.output<typeof skemaPoUbah>;

export const PO_TRANSISI: Record<PurchaseOrder['status'], readonly PurchaseOrder['status'][]> = {
  DRAFT: ['DIKIRIM', 'DIBATALKAN'],
  DIKIRIM: ['DIKONFIRMASI', 'DIBATALKAN'],
  DIKONFIRMASI: ['SELESAI', 'DIBATALKAN'],
  SELESAI: [],
  DIBATALKAN: [],
};
export const skemaPoStatus = z.object({ id: z.string().max(60), status: z.enum(['DIKIRIM', 'DIKONFIRMASI', 'SELESAI', 'DIBATALKAN']) });

export const totalPo = (items: { qty: number; price?: number }[]) => items.reduce((n, i) => n + i.qty * (i.price ?? 0), 0);
