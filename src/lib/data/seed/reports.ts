/** ± 460 problem report FIKTIF tersebar 3 bulan di semua status. */
import { isoWib, selisihHari, tambahHari, ym, ymd } from '../../format';
import { validatorSah } from '../../report/status';
import type {
  Dampak, Priority, ProblemReport, Reaction, ReportHistory, ReportMedia, ReportStatus, User,
} from '../../types';
import { DEPARTMENTS, LOCATIONS, MACHINES, SECTIONS, USERS } from './master';
import { Prng } from './prng';

const MASALAH: Record<string, string[]> = {
  dies: ['Dies lecet sehingga permukaan part bergaris', 'Punch aus, burr melebihi batas gambar', 'Pin guide dies longgar saat proses', 'Stripper dies tidak kembali sempurna'],
  machine: ['Mesin berhenti mendadak di tengah proses', 'Tekanan angin mesin turun di bawah standar', 'Sensor pengaman tidak terbaca', 'Suara kasar pada bearing utama'],
  '5r': ['Tumpahan oli di jalur operator', 'Label area kosong sudah pudar dan sulit dibaca', 'Scrap menumpuk di samping mesin', 'Alat ukur tidak dikembalikan ke tempatnya'],
  delivery: ['Part belum siap pada jam muat', 'Label kemasan tidak sesuai surat jalan', 'Jumlah isi boks kurang dari standar packing', 'Truk menunggu karena dokumen belum lengkap'],
  jig: ['Clamp jig tidak mengunci', 'Locator jig bergeser sehingga part miring', 'Jig inspeksi belum dikalibrasi', 'Baut jig patah saat setting'],
  proses: ['Hasil spot welding lepas saat uji tarik', 'Urutan proses tertukar pada lot pertama', 'Parameter proses berbeda dengan standar kerja', 'Part tercampur antara OK dan NG'],
  maintenance: ['Jadwal perawatan terlewat', 'Kebocoran selang hidrolik', 'Panel listrik panas melebihi batas', 'Pelumasan otomatis tidak mengalir'],
  manpower: ['Operator pengganti belum menguasai standar kerja', 'Kekurangan satu operator pada shift 2', 'APD tidak lengkap saat mengoperasikan mesin', 'Serah terima shift tidak tercatat'],
  material: ['Material datang dengan ketebalan di luar toleransi', 'Coil berkarat di sisi luar', 'Material terlambat datang dari pemasok', 'Label material tidak mencantumkan nomor lot'],
  quality: ['Dimensi part di luar toleransi gambar', 'Goresan pada permukaan tampak setelah proses', 'Spot welding kurang penetrasi pada titik ketiga', 'Part tertukar antara varian kiri dan kanan'],
  safety: ['Pelindung mesin terbuka saat proses berjalan', 'Operator terjepit ringan saat memasang part', 'Jalur evakuasi terhalang palet', 'Kabel panel terkelupas di area basah'],
  supplier: ['Pemasok mengirim material tanpa sertifikat', 'Kiriman pemasok kurang satu boks', 'Pemasok mengubah kemasan tanpa pemberitahuan', 'Material pemasok datang di luar jadwal'],
  lainnya: ['Penerangan area kurang', 'Rak penyimpanan miring', 'Printer label sering macet', 'Pintu darurat terhalang palet'],
  'personal-improvement': ['Membuat tutup chip agar scrap tidak berserakan', 'Menambah stopper agar posisi part selalu sama', 'Membuat lembar cek visual di papan area', 'Menyusun ulang rak alat agar jarak ambil lebih dekat'],
};

const ROOT_CAUSE = [
  'Komponen aus karena melewati umur pakai dan belum ada jadwal penggantian.',
  'Setelan awal belum dicek ulang setelah pergantian shift.',
  'Standar kerja belum mencantumkan batas pemeriksaan.',
  'Baut pengikat kendor akibat getaran.',
  'Pemasok mengubah kemasan tanpa pemberitahuan.',
];
const TINDAKAN = [
  'Komponen diganti, setelan dicek ulang, lalu 20 part pertama diperiksa.',
  'Standar kerja diperbarui dan operator dilatih ulang di tempat.',
  'Area dibersihkan dan ditambah penanda batas.',
  'Baut dikencangkan dan masuk ke daftar cek harian.',
  'Part dipilah seluruhnya, pemasok diminta mengirim pengganti.',
];
const SEMENTARA = ['Proses dialihkan ke mesin lain.', 'Part dipilah 100% sebelum dikirim.', 'Area diberi pembatas.', undefined, undefined];
const MENUNGGU = ['Menunggu part pengganti dari pemasok.', 'Menunggu jadwal teknisi luar.', 'Menunggu persetujuan anggaran.', 'Menunggu hasil uji laboratorium.'];
const TOLAK = ['Foto After belum menunjukkan bagian yang diperbaiki.', 'Root cause belum menjawab penyebab utama.', 'Masalah masih muncul pada lot berikutnya.'];
const BATAL = ['Laporan ganda dengan nomor sebelumnya.', 'Bukan masalah setelah diperiksa ulang.', 'Pekerjaan dialihkan ke proyek renovasi area.'];

const BOBOT_DEPT: [string, number][] = [
  ['qc-proses', 30], ['produksi', 28], ['maintenance', 8], ['engineering', 8], ['q-gate', 7], ['ppic', 7],
  ['purchasing', 4], ['general-affair', 4], ['hrd', 2], ['akunting-finance', 2],
];
const BOBOT_PIC: [string, number][] = [
  ['produksi', 26], ['engineering', 18], ['maintenance', 18], ['qc-proses', 16], ['ppic', 7], ['purchasing', 6], ['q-gate', 5], ['general-affair', 4],
];
const BOBOT_KATEGORI: [string, number][] = [
  ['dies', 12], ['machine', 14], ['5r', 8], ['delivery', 7], ['jig', 8], ['proses', 11], ['maintenance', 8], ['manpower', 5],
  ['material', 8], ['quality', 9], ['safety', 4], ['supplier', 4], ['lainnya', 3], ['personal-improvement', 6],
];

/**
 * DAT-01: kategori menentukan tempat kejadian yang masuk akal. Sebelum ini
 * lokasi diundi dari seluruh daftar, sehingga ada masalah dies di Kantor dan
 * masalah delivery di Ruang Utilitas — data yang terlihat palsu saat demo.
 */
const LINI = ['line-a', 'line-b', 'line-w1', 'line-w2', 'line-asm'];
const LOKASI_KATEGORI: Record<string, string[]> = {
  dies: ['line-a', 'line-b', 'area-dies'],
  machine: [...LINI, 'area-util'],
  '5r': [...LINI, 'area-gdg', 'area-qc', 'area-kantor'],
  delivery: ['area-gate', 'area-gdg'],
  jig: ['line-w1', 'line-w2', 'line-asm', 'area-dies', 'area-qc'],
  proses: LINI,
  maintenance: ['area-util', 'line-a', 'line-b', 'line-w1', 'line-asm'],
  manpower: [...LINI, 'area-qc'],
  material: ['area-gdg', 'line-a', 'line-b'],
  quality: ['area-qc', 'area-gate', ...LINI],
  safety: [...LINI, 'area-util', 'area-gdg'],
  supplier: ['area-gdg', 'area-gate'],
  lainnya: ['area-kantor', 'area-gdg', 'area-util'],
  'personal-improvement': [...LINI, 'area-qc', 'area-dies', 'area-gdg'],
};

/** Section diturunkan dari tempat kejadian, bukan dari departemen pelapor (DAT-01). */
const SECTION_LOKASI: Record<string, string> = {
  'line-a': 'produksi-stamping',
  'line-b': 'produksi-stamping',
  'line-w1': 'produksi-welding',
  'line-w2': 'produksi-welding',
  'line-asm': 'produksi-assembly',
  'area-qc': 'qc-proses-inspeksi-awal',
  'area-dies': 'engineering-dies-jig',
  'area-gdg': 'ppic-gudang-material',
  'area-gate': 'q-gate-gate-pengiriman',
  'area-util': 'maintenance-mekanik',
  'area-kantor': 'general-affair-fasilitas',
};

/** CAPA (ALR-02): dua tindakan berbeda, bukan dua jenis laporan. */
const KOREKTIF = [
  'Komponen yang aus diganti dengan spare yang tersedia.',
  'Part yang sudah terproses disortir 100% sebelum dilanjutkan.',
  'Setelan mesin dikembalikan ke parameter standar dan dicek 20 part pertama.',
  'Lot yang terdampak ditahan dan dipisahkan dari stok OK.',
  'Area dibersihkan dan penanda batas dipasang kembali.',
];
const PREVENTIF = [
  'Pemeriksaan komponen ini masuk ke daftar cek harian operator.',
  'Standar kerja diperbarui dan disosialisasikan ke tiga shift.',
  'Batas umur pakai komponen dicatat di kartu mesin.',
  'Pemasok diminta melampirkan hasil ukur setiap kiriman.',
  'Jadwal perawatan berkala dimajukan menjadi dua mingguan.',
];
const CUSTOMER = ['Astra Daihatsu Motor', 'Toyota Auto Body', 'Yamaha Indonesia', 'Hino Motors Manufacturing', 'Suzuki Indomobil Motor'];
const PART = ['PHM-5241-A', 'PHM-5241-B', 'PHM-6180-L', 'PHM-6180-R', 'PHM-7312-A', 'BRKT-ENG-02', 'STAY-FR-11', 'PLATE-CLT-07'];
const DAMPAK: Dampak[] = ['QUALITY', 'COST', 'DELIVERY', 'PRODUCTIVITY', 'SAFETY', 'LINGKUNGAN'];

export interface HasilSeedLaporan {
  reports: ProblemReport[];
  history: ReportHistory[];
  media: ReportMedia[];
  reactions: Reaction[];
}

export function buatLaporan(hariIni: string, now: Date, jumlah = 460): HasilSeedLaporan {
  const p = new Prng(20261125);
  const history: ReportHistory[] = [];
  const media: ReportMedia[] = [];
  const reactions: Reaction[] = [];
  const batas = now.getTime();

  // Waktu kejadian: 92 hari terakhir, sedikit lebih padat di bulan berjalan.
  const waktu: string[] = [];
  for (let i = 0; i < jumlah; i++) {
    const mundur = i < 6 ? 0 : i < 14 ? 1 : p.chance(0.4) ? p.int(2, 30) : p.int(2, 92);
    const iso = isoWib(tambahHari(hariIni, -mundur), `${String(p.int(0, 9) + 7).padStart(2, '0')}:${String(p.int(0, 59)).padStart(2, '0')}`);
    waktu.push(Date.parse(iso) > batas ? new Date(batas - p.int(5, 120) * 60_000).toISOString() : iso);
  }
  waktu.sort();

  const anggota = (d: string) => USERS.filter((u) => u.departmentId === d && u.role !== 'ADMIN' && u.role !== 'PIMPINAN');
  const nomor = new Map<string, number>();
  const reports: ProblemReport[] = [];

  waktu.forEach((reportedAt, i) => {
    const bulan = ym(reportedAt).replace('-', '');
    const urut = (nomor.get(bulan) ?? 0) + 1;
    nomor.set(bulan, urut);

    const departmentId = p.weighted(BOBOT_DEPT);
    const tim = anggota(departmentId);
    const pembuat = p.weighted(tim.map((u): [User, number] => [u, u.role === 'KARYAWAN' ? 3 : u.role === 'LEADER' ? 4 : 1]));
    const atasNama =
      pembuat.role !== 'KARYAWAN' && p.chance(0.25) ? tim.filter((u) => u.role === 'KARYAWAN' && u.id !== pembuat.id)[0] : undefined;

    const picDept = [p.weighted(BOBOT_PIC)];
    if (p.chance(0.18)) {
      const kedua = p.weighted(BOBOT_PIC);
      if (!picDept.includes(kedua)) picDept.push(kedua);
    }
    const calon = picDept.flatMap(anggota).filter((u) => u.role !== 'KADEPT');
    const picUserIds = [...new Set(Array.from({ length: p.weighted([[0, 2], [1, 5], [2, 2]] as const) }, () => p.pick(calon).id))];

    const categoryId = p.weighted(BOBOT_KATEGORI);
    const jenis = categoryId === 'personal-improvement' ? 'IMPROVEMENT' : p.chance(0.05) ? 'IMPROVEMENT' : 'MASALAH';
    const pilihanLokasi = LOKASI_KATEGORI[categoryId] ?? LINI;
    const idLokasi = p.pick(pilihanLokasi);
    const lokasi = LOCATIONS.find((l) => l.id === idLokasi)!;
    const mesin = p.pick(MACHINES.filter((m) => m.locationId === lokasi.id));
    const diLini = LINI.includes(lokasi.id);
    const priority = p.weighted<Priority>([['CRITICAL', 8], ['HIGH', 24], ['MEDIUM', 46], ['LOW', 22]]);
    const umur = selisihHari(reportedAt, hariIni);

    const bobot: [ReportStatus, number][] =
      departmentId === 'qc-proses'
        ? [['OPEN', 48], ['ON_PROGRESS', 14], ['WAITING', 6], ['PENDING_VALIDATION', 6], ['COMPLETED', 24], ['CANCELLED', 2]]
        : umur <= 2
          ? [['OPEN', 60], ['ON_PROGRESS', 30], ['PENDING_VALIDATION', 10]]
          : [['OPEN', 18], ['ON_PROGRESS', 16], ['WAITING', 7], ['PENDING_VALIDATION', 9], ['COMPLETED', 45], ['CANCELLED', 5]];
    let status = p.weighted(bobot);

    const id = `r-${String(i + 1).padStart(4, '0')}`;
    const r: ProblemReport = {
      id,
      reportNumber: `DPR-${bulan}-${String(urut).padStart(4, '0')}`,
      reportedAt,
      createdAt: new Date(Math.min(batas, Date.parse(reportedAt) + p.int(3, 25) * 60_000)).toISOString(),
      createdById: pembuat.id,
      reportedForId: atasNama?.id ?? null,
      departmentId,
      section: (SECTIONS.find((s) => s.id === SECTION_LOKASI[lokasi.id]) ?? SECTIONS.find((s) => s.departmentId === departmentId))?.name,
      locationId: lokasi.id,
      machineId: mesin.id,
      categoryId,
      dampak: DAMPAK.filter(() => p.chance(0.3)),
      description: `${p.pick(MASALAH[categoryId])} (${mesin.name}).`,
      priority,
      jenis,
      dueDate: tambahHari(ymd(reportedAt), priority === 'CRITICAL' ? p.int(1, 5) : p.int(5, 35)),
      temporaryAction: p.pick(SEMENTARA),
      // FRM-06: konteks lantai produksi. Hanya diisi bila memang masuk akal:
      // laporan di Kantor tidak punya part NG, dan tidak semua masalah
      // menghentikan lini.
      shift: p.weighted([['1', 5], ['2', 3], ['3', 2]] as const),
      partNumber: diLini || lokasi.id === 'area-qc' || lokasi.id === 'area-gate' ? p.pick(PART) : undefined,
      customerImpact: categoryId === 'delivery' || categoryId === 'quality' ? p.pick(CUSTOMER) : undefined,
      ngQty: jenis === 'MASALAH' && (diLini || lokasi.id === 'area-qc') ? p.weighted([[0, 3], [p.int(1, 40), 5], [p.int(40, 400), 2]] as const) : undefined,
      downtimeMin: jenis === 'MASALAH' && diLini ? p.weighted([[0, 4], [p.int(5, 60), 4], [p.int(60, 480), 2]] as const) : undefined,
      lineStopped: diLini && jenis === 'MASALAH' && p.chance(priority === 'CRITICAL' ? 0.8 : 0.15),
      picDepartmentIds: picDept,
      picUserIds,
      status: 'OPEN',
      wasRejected: false,
      source: 'MANUAL',
      archived: false,
    };
    if (r.dampak.length === 0) r.dampak = [p.pick(DAMPAK)];

    let h = 0;
    const catat = (u: User, waktuIso: string, isi: Pick<ReportHistory, 'action' | 'fromStatus' | 'toStatus' | 'note'>) =>
      history.push({ id: `h-${id}-${++h}`, reportId: id, actorId: u.id, actorName: u.name, actorRole: u.role, createdAt: waktuIso, ...isi });
    const foto = (kind: ReportMedia['kind'], u: User, waktuIso: string, varian: number) =>
      media.push({
        id: `m-${id}-${kind}`, reportId: id, kind, mimeType: 'image/svg+xml', sizeBytes: 2048, uploadedById: u.id, uploadedAt: waktuIso,
        url: `/demo/${kind === 'FOTO_BEFORE' ? 'before' : 'after'}-${varian}.svg`,
      });

    catat(pembuat, r.createdAt, {
      action: 'CREATED', toStatus: 'OPEN',
      note: atasNama ? `Dibuat oleh ${pembuat.name} atas laporan ${atasNama.name}` : undefined,
    });
    if (priority === 'CRITICAL' || p.chance(0.5)) foto('FOTO_BEFORE', pembuat, r.createdAt, p.int(1, 3));

    if (status === 'CANCELLED') {
      const pembatal = tim.find((u) => u.role === 'KADEPT') ?? tim.find((u) => u.role === 'LEADER');
      if (!pembatal) status = 'OPEN';
      else {
        r.status = 'CANCELLED';
        r.cancelReason = p.pick(BATAL);
        const kapan = new Date(Math.min(batas, Date.parse(r.createdAt) + p.int(2, 40) * 3600_000)).toISOString();
        catat(pembatal, kapan, { action: 'CANCELLED', fromStatus: 'OPEN', toStatus: 'CANCELLED', note: r.cancelReason });
        if (umur > 45 && p.chance(0.6)) r.archived = true;
      }
    }

    if (status !== 'OPEN' && status !== 'CANCELLED') {
      const penangan =
        USERS.find((u) => u.id === picUserIds[0]) ?? anggota(picDept[0]).find((u) => u.role === 'LEADER') ?? anggota(picDept[0])[0];
      let t = Date.parse(r.createdAt);
      const maju = (minJam: number, maxJam: number) => {
        t = Math.min(batas, t + p.int(minJam * 60, maxJam * 60) * 60_000);
        return new Date(t).toISOString();
      };
      catat(penangan, maju(1, Math.max(2, Math.min(30, umur * 10))), { action: 'STATUS_CHANGED', fromStatus: 'OPEN', toStatus: 'ON_PROGRESS' });
      r.status = 'ON_PROGRESS';

      if (status === 'WAITING') {
        r.status = 'WAITING';
        r.waitingReason = p.pick(MENUNGGU);
        catat(penangan, maju(2, 48), { action: 'STATUS_CHANGED', fromStatus: 'ON_PROGRESS', toStatus: 'WAITING', note: r.waitingReason });
      }

      if (status === 'PENDING_VALIDATION' || status === 'COMPLETED') {
        const ajukan = (ulang: boolean) => {
          // Antrean validasi sengaja dibuat baru (0–4 hari) supaya hanya sebagian yang melewati batas eskalasi.
          const kapan =
            status === 'PENDING_VALIDATION' && !ulang
              ? new Date(Math.max(t + 60_000, batas - p.int(1, 100) * 3600_000)).toISOString()
              : maju(6, 120);
          t = Math.min(batas, Date.parse(kapan));
          const iso = new Date(t).toISOString();
          r.rootCause = jenis === 'IMPROVEMENT' && p.chance(0.5) ? undefined : p.pick(ROOT_CAUSE);
          r.actionDescription = p.pick(TINDAKAN);
          // Sebagian sengaja dibiarkan kosong: Analysis perlu menunjukkan
          // laporan selesai yang belum punya CAPA.
          r.correctiveAction = p.chance(0.85) ? p.pick(KOREKTIF) : undefined;
          r.preventiveAction = p.chance(0.7) ? p.pick(PREVENTIF) : undefined;
          r.completionDate = ymd(iso);
          r.submittedForValidationById = penangan.id;
          r.submittedForValidationAt = iso;
          r.status = 'PENDING_VALIDATION';
          catat(penangan, iso, { action: 'SUBMITTED_FOR_VALIDATION', fromStatus: 'ON_PROGRESS', toStatus: 'PENDING_VALIDATION' });
          return iso;
        };
        foto('FOTO_AFTER', penangan, new Date(t).toISOString(), p.int(1, 3));
        ajukan(false);

        if (status === 'COMPLETED') {
          const validator = validatorSah(r, USERS)[0] ?? USERS.find((u) => u.role === 'PIMPINAN')!;
          if (p.chance(0.12)) {
            const alasan = p.pick(TOLAK);
            catat(validator, maju(2, 30), { action: 'REJECTED', fromStatus: 'PENDING_VALIDATION', toStatus: 'ON_PROGRESS', note: alasan });
            r.wasRejected = true;
            ajukan(true);
          }
          const kapan = maju(2, 40);
          r.status = 'COMPLETED';
          r.verificationResult = 'VALID';
          r.verifiedById = validator.id;
          r.verifiedAt = kapan;
          catat(validator, kapan, { action: 'VALIDATED', fromStatus: 'PENDING_VALIDATION', toStatus: 'COMPLETED' });
          if (umur > 60 && selisihHari(kapan, hariIni) > 30 && p.chance(0.35)) r.archived = true;
          for (const u of USERS) if (u.id !== penangan.id && p.chance(0.05)) reactions.push({ reportId: id, userId: u.id, createdAt: kapan });
        }
      }

      // Sebagian ON_PROGRESS adalah hasil penolakan Kadept.
      if (status === 'ON_PROGRESS' && umur > 3 && p.chance(0.14)) {
        const kapanAju = maju(4, 40);
        r.rootCause = p.pick(ROOT_CAUSE);
        r.actionDescription = p.pick(TINDAKAN);
        r.correctiveAction = p.pick(KOREKTIF);
        r.completionDate = ymd(kapanAju);
        r.submittedForValidationById = penangan.id;
        r.submittedForValidationAt = kapanAju;
        foto('FOTO_AFTER', penangan, kapanAju, p.int(1, 3));
        catat(penangan, kapanAju, { action: 'SUBMITTED_FOR_VALIDATION', fromStatus: 'ON_PROGRESS', toStatus: 'PENDING_VALIDATION' });
        const validator = validatorSah({ ...r, status: 'PENDING_VALIDATION' }, USERS)[0];
        if (validator) {
          r.verificationResult = 'DITOLAK';
          r.verificationComment = p.pick(TOLAK);
          r.wasRejected = true;
          catat(validator, maju(1, 20), { action: 'REJECTED', fromStatus: 'PENDING_VALIDATION', toStatus: 'ON_PROGRESS', note: r.verificationComment });
        }
      }
    }
    reports.push(r);
  });

  return { reports, history, media, reactions };
}

export const NAMA_DEPT = new Map(DEPARTMENTS.map((d) => [d.id, d.name]));
