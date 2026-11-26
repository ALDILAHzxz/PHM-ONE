/** Laporan Jarwo dan Purchase Order FIKTIF. */
import { isoWib, tambahHari, ym, ymd } from '../../format';
import type { JarwoReport, ProblemReport, PurchaseOrder } from '../../types';
import { Prng } from './prng';

const CUSTOMER = ['PT Cakra Roda Nusantara', 'PT Mitra Otomotif Sejati', 'PT Karya Logam Mandala', 'PT Bintang Komponen Raya'];
const PART: [string, string][] = [
  ['Bracket Engine LH', 'BRK-2210'], ['Bracket Engine RH', 'BRK-2211'], ['Stay Fender', 'STY-0904'], ['Plate Reinforce', 'PLR-5517'],
  ['Holder Cable', 'HLD-1180'], ['Cover Chain', 'CVR-7302'],
];
const PENYEBAB = [
  'Burr pada sisi lubang melebihi batas', 'Posisi lubang bergeser', 'Part berkarat saat diterima', 'Jumlah kirim kurang', 'Spot welding lepas',
  'Permukaan part lecet', 'Label kemasan tertukar', 'Dimensi luar di bawah toleransi',
];
const DEPT = ['produksi', 'qc-proses', 'engineering', 'q-gate', 'ppic', 'maintenance'];
const PIC = ['Rina Kusuma', 'Sari Maharani', 'Citra Handayani', 'Rangga Firmansyah', undefined, undefined];

export function buatJarwo(hariIni: string, reports: ProblemReport[]): JarwoReport[] {
  const p = new Prng(777);
  const daftar: JarwoReport[] = [];
  for (let i = 0; i < 34; i++) {
    const tanggal = tambahHari(hariIni, -p.int(0, 60));
    const [partName, partNumber] = p.pick(PART);
    daftar.push({
      id: '',
      sourceNumber: '',
      receivedAt: isoWib(tanggal, `${String(p.int(7, 16)).padStart(2, '0')}:${String(p.int(0, 59)).padStart(2, '0')}`),
      customer: p.pick(CUSTOMER),
      partName,
      partNumber,
      penyebab: p.pick(PENYEBAB),
      priority: p.weighted([['CRITICAL', 10], ['HIGH', 30], ['MEDIUM', 45], ['LOW', 15]] as const),
      picName: p.pick(PIC),
      departmentId: p.chance(0.22) ? null : p.pick(DEPT),
      dueDate: p.chance(0.85) ? tambahHari(tanggal, p.int(3, 21)) : null,
      jarwoStatus: p.chance(0.75) ? 'TERBUKA' : 'TERTUTUP',
      linkedReportId: null,
    });
  }
  daftar.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  daftar.forEach((j, i) => {
    j.id = `j-${String(i + 1).padStart(3, '0')}`;
    j.sourceNumber = `JRW-${ym(j.receivedAt).replace('-', '')}-${String(i + 1).padStart(3, '0')}`;
  });
  // Beberapa sudah menjadi DPR.
  for (const j of daftar) {
    if (!j.departmentId || !p.chance(0.35)) continue;
    const r = reports.find(
      (x) => x.source === 'MANUAL' && x.departmentId === j.departmentId && !x.archived && ymd(x.reportedAt) >= ymd(j.receivedAt),
    );
    if (!r) continue;
    r.source = 'JARWO';
    r.sourceId = j.sourceNumber;
    r.description = `${j.penyebab} — ${j.customer}, ${j.partName} (${j.partNumber}).`;
    r.priority = j.priority;
    j.linkedReportId = r.id;
  }
  return daftar;
}

export function buatPo(hariIni: string, reports: ProblemReport[], pembuatId: string): PurchaseOrder[] {
  const p = new Prng(4242);
  const STATUS: PurchaseOrder['status'][] = ['DRAFT', 'DIKIRIM', 'DIKONFIRMASI', 'SELESAI', 'DIKIRIM', 'DIBATALKAN', 'DIKONFIRMASI', 'DRAFT'];
  const PEMASOK = ['CV Baja Prima Sentosa', 'PT Sumber Kawat Las', 'CV Teknik Abadi Jaya', 'PT Kemasan Nusa Indah'];
  const ITEM = [
    { name: 'Coil SPCC 1.2 mm', partNumber: 'MAT-1200', unit: 'kg' },
    { name: 'Kawat Las CO2 0.8 mm', partNumber: 'WLD-0800', unit: 'roll' },
    { name: 'Punch Dies 8 mm', partNumber: 'PNC-0008', unit: 'pcs' },
    { name: 'Boks Karton K200', partNumber: 'PKG-0200', unit: 'pcs' },
    { name: 'Bearing 6204', partNumber: 'BRG-6204', unit: 'pcs' },
  ];
  const terkait = reports.filter((r) => r.categoryId === 'material' || r.categoryId === 'delivery');
  return STATUS.map((status, i) => {
    const tanggal = tambahHari(hariIni, -(STATUS.length - i) * 5);
    const items = Array.from({ length: p.int(1, 3) }, () => ({ ...p.pick(ITEM), qty: p.int(2, 40) * 10, price: p.int(5, 90) * 1000 }));
    const mitra = p.pick(PEMASOK);
    return {
      id: `po-${i + 1}`,
      poNumber: `PO-PHM-${tanggal.slice(0, 4)}-${String(i + 1).padStart(4, '0')}`,
      sourceEmail: {
        from: `penjualan@${mitra.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
        subject: `Penawaran ${items[0].name}`,
        receivedAt: isoWib(tanggal, '08:30'),
        bodyText: `Yth. Purchasing PHM,\n\nBerikut permintaan Anda:\n${items.map((x) => `- ${x.qty} ${x.unit} ${x.name} (${x.partNumber})`).join('\n')}\n\nTenggat kirim ${tambahHari(tanggal, 14)}.\n\nSalam,\n${mitra}`,
      },
      supplierOrCustomer: mitra,
      items,
      dueDate: tambahHari(tanggal, 14),
      notes: p.chance(0.4) ? 'Mohon sertakan sertifikat material.' : undefined,
      status,
      createdById: pembuatId,
      createdAt: isoWib(tanggal, '09:15'),
      linkedReportIds: i % 2 === 0 && terkait[i] ? [terkait[i].id] : [],
    };
  });
}
