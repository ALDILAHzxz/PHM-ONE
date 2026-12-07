/**
 * Data uji tetap untuk penguji manusia (FIX-11). Fiktif dan deterministik:
 * tidak bergantung pada pengacakan seed, sehingga selalu ada laporan untuk
 * validasi Kadept Engineering, eskalasi Pimpinan, Ajukan Selesai, dan Tolak.
 */
import { isoWib, tambahHari, ym, ymd } from '../../format';
import type { ProblemReport, ReportHistory, ReportMedia, ReportStatus, User } from '../../types';
import { MACHINES, SECTIONS, USERS } from './master';
import type { HasilSeedLaporan } from './reports';

const U = (id: string): User => USERS.find((u) => u.id === id)!;
const namaMesin = (id: string): string => MACHINES.find((m) => m.id === id)?.name ?? id;
/** Section diturunkan dari tempat kejadian (DAT-01). */
const SECTION_LOKASI: Record<string, string> = {
  'line-a': 'produksi-stamping',
  'line-b': 'produksi-stamping',
  'line-w1': 'produksi-welding',
  'line-w2': 'produksi-welding',
  'line-asm': 'produksi-assembly',
  'area-qc': 'qc-proses-inspeksi-awal',
  'area-dies': 'engineering-dies-jig',
};
const sectionDari = (lokasi: string): string | undefined => SECTIONS.find((x) => x.id === SECTION_LOKASI[lokasi])?.name;

/** Mundur n hari kerja dari tanggal WIB. */
function hariKerjaLalu(hari: string, n: number): string {
  let t = hari;
  while (n > 0) {
    t = tambahHari(t, -1);
    const d = new Date(`${t}T00:00:00Z`).getUTCDay();
    if (d !== 0 && d !== 6) n--;
  }
  return t;
}

interface Resep {
  id: string;
  pembuat: string;
  pic: string[];
  penangan: string;
  status: ReportStatus;
  /** Hari kalender sebelum hari ini saat laporan dibuat. */
  umur: number;
  /** Tanggal pengajuan; default: hari ini. */
  diajukan?: string;
  ditolak?: string;
  deskripsi: string;
  mesin: string;
  lokasi: string;
  kategori: string;
  /** DAT-01/FRM-06: konteks lantai produksi supaya kolom baru terlihat terisi. */
  shift?: '1' | '2' | '3';
  partNumber?: string;
  ngQty?: number;
  downtimeMin?: number;
  lineStopped?: boolean;
}

export function tambahDataUji(seed: HasilSeedLaporan, hariIni: string, acuan: Date): void {
  const batas = acuan.getTime();
  const waktu = (tgl: string, jam: string) => {
    const t = isoWib(tgl, jam);
    return Date.parse(t) > batas ? new Date(batas - 60_000).toISOString() : t;
  };
  const resep: Resep[] = [
    // 1. Sah divalidasi Fajar Nugroho (Kadept Engineering), diajukan Citra.
    ...[1, 2, 3].map((n): Resep => ({
      id: `r-uji-validasi-${n}`, pembuat: n === 2 ? 'u-ldr-001' : 'u-kry-001', pic: ['u-ldr-005'], penangan: 'u-ldr-005', status: 'PENDING_VALIDATION',
      umur: 3 + n, deskripsi: ['Jig welding bergeser 2 mm dari posisi standar', 'Dies stamping retak di sudut bawah', 'Locator jig aus sehingga part miring'][n - 1],
      mesin: ['robot-welding-rw-01', 'press-200t-01', 'spot-welding-sw-02'][n - 1], lokasi: ['line-w1', 'line-a', 'line-w1'][n - 1], kategori: ['jig', 'dies', 'jig'][n - 1],
      shift: (['1', '2', '3'] as const)[n - 1], partNumber: ['PHM-6180-L', 'PHM-5241-A', 'PHM-6180-R'][n - 1],
      ngQty: [18, 240, 6][n - 1], downtimeMin: [35, 180, 15][n - 1], lineStopped: n === 2,
    })),
    // 2a. Eskalasi: Kadept Engineering adalah pelapor.
    {
      id: 'r-uji-eskalasi-1', pembuat: 'u-kdp-003', pic: ['u-ldr-005'], penangan: 'u-ldr-005', status: 'PENDING_VALIDATION', umur: 4,
      deskripsi: 'Surface grinding bergetar saat kecepatan tinggi', mesin: 'surface-grinding-sg-01', lokasi: 'area-dies', kategori: 'machine',
      shift: '2', downtimeMin: 90,
    },
    // 2b. Eskalasi: menunggu validasi lebih dari 3 hari kerja.
    {
      id: 'r-uji-eskalasi-2', pembuat: 'u-kry-004', pic: ['u-kry-006'], penangan: 'u-kry-006', status: 'PENDING_VALIDATION', umur: 12,
      diajukan: hariKerjaLalu(hariIni, 5), deskripsi: 'Wire cut berhenti di tengah proses pemotongan', mesin: 'wire-cut-wc-01', lokasi: 'area-dies', kategori: 'machine',
      shift: '3', downtimeMin: 240,
    },
    // 3. ON PROGRESS milik Citra, untuk Ajukan Selesai.
    ...[1, 2].map((n): Resep => ({
      id: `r-uji-tangani-${n}`, pembuat: n === 1 ? 'u-kry-002' : 'u-kry-005', pic: ['u-ldr-005'], penangan: 'u-ldr-005', status: 'ON_PROGRESS', umur: n,
      deskripsi: ['Punch dies tumpul, burr melebihi batas gambar', 'Clamp jig inspeksi tidak mengunci'][n - 1],
      mesin: ['press-80t-01', 'meja-inspeksi-mi-02'][n - 1], lokasi: ['line-b', 'area-qc'][n - 1], kategori: ['dies', 'jig'][n - 1],
      shift: '1', partNumber: ['PHM-7312-A', 'STAY-FR-11'][n - 1], ngQty: [52, 9][n - 1], downtimeMin: [60, 0][n - 1], lineStopped: n === 1,
    })),
    // 4. Pernah ditolak Kadept, kembali ON PROGRESS.
    {
      id: 'r-uji-ditolak-1', pembuat: 'u-kry-003', pic: ['u-ldr-005'], penangan: 'u-ldr-005', status: 'ON_PROGRESS', umur: 6,
      ditolak: 'Foto After belum memperlihatkan bagian yang diperbaiki.', deskripsi: 'Baut pengikat jig kendor setelah 2 jam produksi',
      mesin: 'spot-welding-sw-01', lokasi: 'line-w1', kategori: 'jig', shift: '2', partNumber: 'BRKT-ENG-02', ngQty: 24, downtimeMin: 45,
    },
  ];

  const nomor = new Map<string, number>();
  for (const r of seed.reports) {
    const [, b, n] = r.reportNumber.split('-');
    nomor.set(b, Math.max(nomor.get(b) ?? 0, Number(n)));
  }

  for (const x of resep) {
    const tgl = tambahHari(hariIni, -x.umur);
    const reportedAt = waktu(tgl, '08:15');
    const b = ym(reportedAt).replace('-', '');
    nomor.set(b, (nomor.get(b) ?? 0) + 1);
    const pembuat = U(x.pembuat);
    const penangan = U(x.penangan);
    const r: ProblemReport = {
      id: x.id,
      reportNumber: `DPR-${b}-${String(nomor.get(b)).padStart(4, '0')}`,
      reportedAt,
      createdAt: waktu(tgl, '08:30'),
      createdById: pembuat.id,
      reportedForId: null,
      departmentId: pembuat.departmentId,
      locationId: x.lokasi,
      machineId: x.mesin,
      categoryId: x.kategori,
      dampak: ['QUALITY', 'PRODUCTIVITY'],
      section: sectionDari(x.lokasi),
      shift: x.shift ?? '1',
      partNumber: x.partNumber,
      ngQty: x.ngQty,
      downtimeMin: x.downtimeMin,
      lineStopped: x.lineStopped ?? false,
      // DAT-01: tanpa akhiran "(data uji)". Mode demo sudah ditandai spanduk di
      // setiap halaman; menempelkannya ke deskripsi membuat laporan ini terbaca
      // berbeda dari laporan lain saat ditunjukkan ke calon pengguna.
      description: `${x.deskripsi} (${namaMesin(x.mesin)}).`,
      priority: 'HIGH',
      jenis: 'MASALAH',
      dueDate: tambahHari(hariIni, 7),
      picDepartmentIds: ['engineering'],
      picUserIds: x.pic,
      status: 'OPEN',
      wasRejected: false,
      source: 'MANUAL',
      archived: false,
    };
    let h = 0;
    const catat = (u: User, t: string, isi: Pick<ReportHistory, 'action' | 'fromStatus' | 'toStatus' | 'note'>) =>
      seed.history.push({ id: `h-${x.id}-${++h}`, reportId: x.id, actorId: u.id, actorName: u.name, actorRole: u.role, createdAt: t, ...isi });
    const foto = (kind: ReportMedia['kind'], u: User, t: string) =>
      seed.media.push({
        id: `m-${x.id}-${kind}`, reportId: x.id, kind, mimeType: 'image/svg+xml', sizeBytes: 2048, uploadedById: u.id, uploadedAt: t,
        url: `/demo/${kind === 'FOTO_BEFORE' ? 'before' : 'after'}-${(h % 3) + 1}.svg`,
      });

    catat(pembuat, r.createdAt, { action: 'CREATED', toStatus: 'OPEN' });
    foto('FOTO_BEFORE', pembuat, r.createdAt);
    const mulai = waktu(tgl, '10:00');
    catat(penangan, mulai, { action: 'STATUS_CHANGED', fromStatus: 'OPEN', toStatus: 'ON_PROGRESS' });
    r.status = 'ON_PROGRESS';

    const ajukan = (tanggal: string, jam: string) => {
      const t = waktu(tanggal, jam);
      r.rootCause = 'Komponen aus dan belum ada jadwal pemeriksaan berkala.';
      r.actionDescription = 'Komponen diganti, posisi dicek ulang, 20 part pertama diperiksa.';
      r.correctiveAction = 'Komponen yang aus diganti dan part yang sudah terproses disortir 100%.';
      r.preventiveAction = 'Pemeriksaan komponen ini masuk ke daftar cek harian operator.';
      r.completionDate = ymd(t);
      r.submittedForValidationById = penangan.id;
      r.submittedForValidationAt = t;
      r.status = 'PENDING_VALIDATION';
      catat(penangan, t, { action: 'SUBMITTED_FOR_VALIDATION', fromStatus: 'ON_PROGRESS', toStatus: 'PENDING_VALIDATION' });
      return t;
    };

    if (x.status === 'PENDING_VALIDATION') {
      const t = ajukan(x.diajukan ?? hariIni, x.diajukan ? '09:00' : '07:30');
      foto('FOTO_AFTER', penangan, t);
    }
    if (x.ditolak) {
      const t = ajukan(tambahHari(hariIni, -2), '09:00');
      foto('FOTO_AFTER', penangan, t);
      const fajar = U('u-kdp-003');
      r.status = 'ON_PROGRESS';
      r.verificationResult = 'DITOLAK';
      r.verificationComment = x.ditolak;
      r.wasRejected = true;
      catat(fajar, waktu(tambahHari(hariIni, -1), '09:00'), { action: 'REJECTED', fromStatus: 'PENDING_VALIDATION', toStatus: 'ON_PROGRESS', note: x.ditolak });
    }
    seed.reports.push(r);
  }
}
