import 'server-only';
import { assertCan, can } from '../auth/permissions';
import { MAX_FOTO, MEDIA_LABEL } from '../constants';
import { catatAudit } from '../data/repositories/audit';
import { beritahu } from '../data/repositories/notifications';
import { cariLaporan, hariIni, mediaLaporan, penjelasanValidator, waktuTutup } from '../data/repositories/reports';
import { db, idBaru, instans } from '../data/store';
import { isoWib, hm, ym, ymd } from '../format';
import { criticalTanpaFoto, waktuDiMasaDepan } from '../report/aturan-form';
import { canTransition, syaratAjukanSelesai } from '../report/status';
import { galatAlasanBatal, type LaporanBaru, type LaporanUbah, type MediaInput } from '../report/validation';
import { konflik, tidakDitemukan, tidakSah } from '../server/galat';
import type { MediaKind, ProblemReport, ReportHistory, ReportStatus, SessionUser } from '../types';

const sekarang = () => new Date().toISOString();

/** Kolom angka pabrik: '' berarti tidak diisi, bukan nol (FRM-06). */
const angka = (v: number | '' | undefined): number | undefined => (v === '' || v === undefined ? undefined : v);
const teks = (v: string | undefined): string | undefined => (v?.trim() ? v.trim() : undefined);

export const versiLaporan = (r: ProblemReport): number => r.version ?? 0;

/**
 * Mengambil laporan, dan bila pemanggil menyertakan `versi`, menolak perubahan
 * atas laporan yang sudah berubah sejak form dibuka (perintah §2.2). Snapshot
 * selalu disegarkan lebih dulu oleh `Instans.tulis()`, jadi versi yang dibaca di
 * sini sudah yang terbaru dari penyimpanan bersama.
 */
function ambil(id: string, versi?: number): ProblemReport {
  const r = cariLaporan(id);
  if (!r) throw tidakDitemukan('Laporan');
  if (versi !== undefined && versiLaporan(r) !== versi)
    throw konflik('Laporan ini baru saja diubah orang lain. Muat ulang halaman untuk melihat versi terbaru, lalu ulangi perubahan Anda.');
  return r;
}

/** Riwayat selalu memakai identitas sesi. Sekaligus satu-satunya tempat versi laporan naik. */
function catat(u: SessionUser, r: ProblemReport, isi: Pick<ReportHistory, 'action' | 'fromStatus' | 'toStatus' | 'note'>): void {
  r.version = versiLaporan(r) + 1;
  const m = db().history;
  const h: ReportHistory = {
    id: idBaru('h'), reportId: r.id, actorId: u.id, actorName: u.name, actorRole: u.role, createdAt: sekarang(), ...isi,
  };
  const a = m.get(r.id);
  if (a) a.push(h);
  else m.set(r.id, [h]);
}

function pindah(r: ProblemReport, ke: ReportStatus): ReportStatus {
  if (!canTransition(r.status, ke)) throw konflik('Status laporan sudah berubah. Muat ulang halaman, lalu coba lagi.');
  const dari = r.status;
  r.status = ke;
  return dari;
}

/** Master data yang dirujuk harus ada dan aktif. */
function periksaRujukan(i: Pick<LaporanBaru, 'machineId' | 'locationId' | 'categoryId' | 'picDepartmentIds' | 'picUserIds'>, lama?: ProblemReport): void {
  const d = db();
  const ada = <T extends { id: string; status: string }>(arr: T[], id: string, lamaId?: string | null) =>
    arr.some((x) => x.id === id && (x.status !== 'INACTIVE' || id === lamaId));
  const salah: Record<string, string> = {};
  const mesin = d.machines.find((m) => m.id === i.machineId);
  if (!mesin || !ada(d.machines, i.machineId, lama?.machineId)) salah.machineId = 'Mesin tidak dikenal atau nonaktif.';
  if (i.locationId && !ada(d.locations, i.locationId, lama?.locationId)) salah.locationId = 'Line/Area tidak dikenal atau nonaktif.';
  if (i.locationId && mesin?.locationId && mesin.locationId !== i.locationId) salah.machineId = 'Mesin tidak berada di Line/Area yang dipilih.';
  if (i.categoryId && !ada(d.categories, i.categoryId, lama?.categoryId)) salah.categoryId = 'Kategori tidak dikenal atau nonaktif.';
  if (i.picDepartmentIds.some((x) => !ada(d.departments, x))) salah.picDepartmentIds = 'PIC Department tidak dikenal.';
  for (const id of i.picUserIds) {
    const p = d.users.find((u) => u.id === id);
    if (!p || p.status === 'INACTIVE' || p.role === 'ADMIN' || p.role === 'PIMPINAN' || !i.picDepartmentIds.includes(p.departmentId))
      salah.picUserIds = 'PIC harus anggota aktif dari PIC Department.';
  }
  const pesan = Object.values(salah)[0];
  if (pesan) throw tidakSah(pesan, salah);
}

function simpanMedia(u: SessionUser, r: ProblemReport, m: MediaInput): void {
  const peta = db().media;
  const a = peta.get(r.id) ?? [];
  if (a.some((x) => x.id === m.id)) return;
  // Pratinjau disimpan terpisah dan dilayani lewat /api/media agar snapshot tetap ringan.
  const { thumbnailUrl, ...isi } = m;
  if (thumbnailUrl) db().thumbs.set(m.id, thumbnailUrl);
  a.push({ ...isi, ...(thumbnailUrl ? { thumbnailUrl: `/api/media/${m.id}` } : {}), reportId: r.id, url: `sim:${m.id}`, uploadedById: u.id, uploadedAt: sekarang() });
  peta.set(r.id, a);
}

/**
 * Nomor DPR dari counter atomik (INCR), bukan `maks + 1` atas data yang dibaca:
 * dua laporan yang dibuat bersamaan di dua instance dulu bisa mendapat nomor
 * kembar (perintah §2.2). Nomor terbesar yang sudah dipakai bulan ini hanya
 * menjadi nilai awal counter, dan hanya dipasang sekali (SET NX), supaya nomor
 * baru tidak bertabrakan dengan data seed.
 */
export async function nomorBaru(iso: string): Promise<string> {
  const bulan = ym(iso).replace('-', '');
  const awalan = `DPR-${bulan}-`;
  let maks = 0;
  for (const r of db().reports) if (r.reportNumber.startsWith(awalan)) maks = Math.max(maks, Number(r.reportNumber.slice(awalan.length)) || 0);
  return awalan + String(await instans().store.nomorUrut(`dpr:${bulan}`, maks)).padStart(4, '0');
}

// --- Buat & ubah ---------------------------------------------------------------

export async function buatLaporan(u: SessionUser, i: LaporanBaru): Promise<{ id: string; reportNumber: string }> {
  const d = db();
  assertCan(u, 'report.create');
  periksaRujukan(i);

  const reportedAt = isoWib(i.tanggal, i.jam);
  if (waktuDiMasaDepan(reportedAt, Date.now()))
    throw tidakSah('Waktu kejadian tidak boleh di masa depan.', { tanggal: 'Waktu kejadian tidak boleh di masa depan.' });

  // DPR-FORM-02
  let atasNama = null;
  if (i.reportedForId && i.reportedForId !== u.id) {
    atasNama = d.users.find((x) => x.id === i.reportedForId && x.status !== 'INACTIVE') ?? null;
    assertCan(u, 'report.createOnBehalf', { departmentId: atasNama?.departmentId });
    if (!atasNama) throw tidakSah('Anggota tim tidak ditemukan.', { reportedForId: 'Anggota tim tidak ditemukan.' });
  }

  // JRW-03
  const jarwo = i.jarwoId ? (d.jarwo.find((j) => j.id === i.jarwoId) ?? null) : null;
  if (i.jarwoId) {
    if (!jarwo) throw tidakDitemukan('Laporan Jarwo');
    assertCan(u, 'jarwo.createReport', { jarwo });
    if (jarwo.linkedReportId) throw konflik('Laporan Jarwo ini sudah menjadi DPR.');
  }

  const r: ProblemReport = {
    id: idBaru('r'),
    reportNumber: await nomorBaru(reportedAt),
    reportedAt,
    createdAt: sekarang(),
    createdById: u.id,
    reportedForId: atasNama?.id ?? null,
    departmentId: u.departmentId, // dari profil, bukan dari form
    section: i.section || u.section,
    locationId: i.locationId,
    machineId: i.machineId,
    categoryId: i.categoryId,
    categoryNote: teks(i.categoryNote),
    dampak: i.dampak,
    description: i.description,
    priority: i.priority,
    jenis: i.jenis,
    dueDate: i.dueDate,
    temporaryAction: i.temporaryAction || undefined,
    shift: i.shift || undefined,
    partNumber: teks(i.partNumber),
    customerImpact: teks(i.customerImpact),
    ngQty: angka(i.ngQty),
    downtimeMin: angka(i.downtimeMin),
    lineStopped: i.lineStopped || undefined,
    picDepartmentIds: [...new Set(i.picDepartmentIds)],
    picUserIds: [...new Set(i.picUserIds)],
    status: 'OPEN',
    wasRejected: false,
    source: jarwo ? 'JARWO' : 'MANUAL',
    sourceId: jarwo?.sourceNumber,
    archived: false,
  };
  d.reports.push(r);
  d.reportIndex.set(r.id, r);
  for (const m of i.media) simpanMedia(u, r, m);
  if (jarwo) {
    jarwo.linkedReportId = r.id;
    jarwo.departmentId ??= r.picDepartmentIds[0];
  }
  catat(u, r, { action: 'CREATED', toStatus: 'OPEN', note: atasNama ? `Dibuat oleh ${u.name} atas laporan ${atasNama.name}` : undefined });
  catatAudit(u, 'BUAT_LAPORAN', 'ProblemReport', r.id, { entityName: r.reportNumber, newValue: { status: r.status, priority: r.priority, categoryId: r.categoryId } });
  beritahu({ jenis: 'LAPORAN_BARU', report: r, actorId: u.id });
  return { id: r.id, reportNumber: r.reportNumber };
}

const LABEL_UBAH: Partial<Record<keyof ProblemReport, string>> = {
  reportedAt: 'Waktu kejadian', section: 'Section', locationId: 'Line/Area', machineId: 'Mesin', categoryId: 'Kategori',
  categoryNote: 'Keterangan kategori', dampak: 'Dampak',
  description: 'Deskripsi', priority: 'Priority', jenis: 'Jenis', dueDate: 'Target selesai', temporaryAction: 'Tindakan sementara',
  shift: 'Shift', partNumber: 'Part number', customerImpact: 'Customer terdampak', ngQty: 'NG (pcs)', downtimeMin: 'Downtime (menit)',
  lineStopped: 'Lini berhenti', picDepartmentIds: 'PIC Department', picUserIds: 'PIC',
};

function nilaiTampil(k: keyof ProblemReport, v: unknown): string {
  const d = db();
  const cari = (arr: { id: string; name: string }[], id: unknown) => arr.find((x) => x.id === id)?.name ?? String(id);
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) return '(kosong)';
  switch (k) {
    case 'locationId': return cari(d.locations, v);
    case 'machineId': return cari(d.machines, v);
    case 'categoryId': return cari(d.categories, v);
    case 'picDepartmentIds': return (v as string[]).map((x) => cari(d.departments, x)).join(', ');
    case 'picUserIds': return (v as string[]).map((x) => cari(d.users, x)).join(', ');
    case 'reportedAt': return `${ymd(v as string)} ${hm(v as string)}`;
    case 'lineStopped': return v ? 'Ya' : 'Tidak';
    default: return Array.isArray(v) ? v.join(', ') : String(v);
  }
}

/** DPR-FORM-05: perubahan tercatat nilai lama → baru. */
export function ubahLaporan(u: SessionUser, i: LaporanUbah): void {
  const r = ambil(i.id, i.versi);
  assertCan(u, 'report.edit', { report: r });
  periksaRujukan(i, r);
  if (criticalTanpaFoto(i.priority, mediaLaporan(r.id).filter((m) => m.kind === 'FOTO_BEFORE').length))
    throw tidakSah('Priority CRITICAL wajib disertai minimal 1 Foto Before.', { media: 'Unggah Foto Before dulu.' });

  const baru: Partial<ProblemReport> = {
    reportedAt: ymd(r.reportedAt) === i.tanggal && hm(r.reportedAt) === i.jam ? r.reportedAt : isoWib(i.tanggal, i.jam),
    section: i.section || undefined, locationId: i.locationId, machineId: i.machineId, categoryId: i.categoryId,
    categoryNote: teks(i.categoryNote), dampak: i.dampak,
    description: i.description, priority: i.priority, jenis: i.jenis, dueDate: i.dueDate, temporaryAction: i.temporaryAction || undefined,
    shift: i.shift || undefined, partNumber: teks(i.partNumber), customerImpact: teks(i.customerImpact),
    ngQty: angka(i.ngQty), downtimeMin: angka(i.downtimeMin), lineStopped: i.lineStopped || undefined,
    picDepartmentIds: [...new Set(i.picDepartmentIds)], picUserIds: [...new Set(i.picUserIds)],
  };
  if (waktuDiMasaDepan(baru.reportedAt!, Date.now()))
    throw tidakSah('Waktu kejadian tidak boleh di masa depan.', { tanggal: 'Waktu kejadian tidak boleh di masa depan.' });

  const picLama = new Set(r.picUserIds);
  const ubah: string[] = [];
  for (const k of Object.keys(LABEL_UBAH) as (keyof ProblemReport)[]) {
    const a = nilaiTampil(k, r[k]);
    const b = nilaiTampil(k, baru[k]);
    if (a !== b) ubah.push(`${LABEL_UBAH[k]}: ${a} → ${b}`);
  }
  if (ubah.length === 0) return;
  Object.assign(r, baru);
  catat(u, r, { action: 'UPDATED', note: ubah.join('\n') });
  catatAudit(u, 'UBAH_LAPORAN', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: ubah });
  const picBaru = r.picUserIds.filter((x) => !picLama.has(x));
  if (picBaru.length) beritahu({ jenis: 'DITUGASKAN', report: r, actorId: u.id, userIds: picBaru });
}

// --- Penanganan ----------------------------------------------------------------

/** ALR-07: setiap perpindahan status ikut tercatat di Audit log, bukan hanya di riwayat laporan. */
function auditStatus(u: SessionUser, r: ProblemReport, dari: ReportStatus, catatan?: string): void {
  catatAudit(u, 'UBAH_STATUS', 'ProblemReport', r.id, {
    entityName: r.reportNumber,
    oldValue: dari,
    newValue: catatan ? `${r.status}: ${catatan}` : r.status,
  });
}

export function mulaiTangani(u: SessionUser, id: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.handle', { report: r });
  if (r.status !== 'OPEN') throw konflik('Laporan ini sudah mulai ditangani.');
  const dari = pindah(r, 'ON_PROGRESS');
  catat(u, r, { action: 'STATUS_CHANGED', fromStatus: dari, toStatus: r.status });
  auditStatus(u, r, dari);
  beritahu({ jenis: 'STATUS_BERUBAH', report: r, actorId: u.id });
}

export function tandaiMenunggu(u: SessionUser, id: string, alasan: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.handle', { report: r });
  const dari = pindah(r, 'WAITING');
  r.waitingReason = alasan;
  catat(u, r, { action: 'STATUS_CHANGED', fromStatus: dari, toStatus: r.status, note: `Menunggu: ${alasan}` });
  auditStatus(u, r, dari, alasan);
  beritahu({ jenis: 'STATUS_BERUBAH', report: r, actorId: u.id });
}

export function lanjutkan(u: SessionUser, id: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.handle', { report: r });
  if (r.status !== 'WAITING') throw konflik('Laporan tidak sedang menunggu.');
  const dari = pindah(r, 'ON_PROGRESS');
  r.waitingReason = undefined;
  catat(u, r, { action: 'STATUS_CHANGED', fromStatus: dari, toStatus: r.status });
  auditStatus(u, r, dari);
  beritahu({ jenis: 'STATUS_BERUBAH', report: r, actorId: u.id });
}

interface IsiPenanganan {
  id: string;
  versi?: number;
  rootCause?: string;
  actionDescription?: string;
  /** CAPA (ALR-02). Disimpan terpisah supaya Analysis bisa menghitungnya. */
  correctiveAction?: string;
  preventiveAction?: string;
  completionDate?: string;
}

const sidikPenanganan = (r: ProblemReport) =>
  [r.rootCause, r.actionDescription, r.correctiveAction, r.preventiveAction, r.completionDate].join('\u0000');

function terapkanPenanganan(r: ProblemReport, i: IsiPenanganan): boolean {
  const lama = sidikPenanganan(r);
  if (i.rootCause !== undefined) r.rootCause = i.rootCause || undefined;
  if (i.actionDescription !== undefined) r.actionDescription = i.actionDescription || undefined;
  if (i.correctiveAction !== undefined) r.correctiveAction = i.correctiveAction || undefined;
  if (i.preventiveAction !== undefined) r.preventiveAction = i.preventiveAction || undefined;
  if (i.completionDate !== undefined) r.completionDate = i.completionDate || undefined;
  return lama !== sidikPenanganan(r);
}

export function simpanPenanganan(u: SessionUser, i: IsiPenanganan): void {
  const r = ambil(i.id, i.versi);
  assertCan(u, 'report.handle', { report: r });
  if (r.status !== 'ON_PROGRESS') throw konflik('Isian penanganan hanya bisa diubah saat ON PROGRESS.');
  if (terapkanPenanganan(r, i)) catat(u, r, { action: 'UPDATED', note: 'Isian penanganan diperbarui' });
}

/** DPR-DET-03: syarat diperiksa server terhadap data dan media tersimpan. */
export function ajukanSelesai(u: SessionUser, i: IsiPenanganan): { validator: string } {
  const r = ambil(i.id, i.versi);
  assertCan(u, 'report.submit', { report: r });
  if (!canTransition(r.status, 'PENDING_VALIDATION')) throw konflik('Status laporan sudah berubah. Muat ulang halaman, lalu coba lagi.');
  const kurang = syaratAjukanSelesai(
    {
      jenis: r.jenis,
      rootCause: i.rootCause ?? r.rootCause,
      actionDescription: i.actionDescription ?? r.actionDescription,
      completionDate: i.completionDate ?? r.completionDate,
      fotoAfter: mediaLaporan(r.id).filter((m) => m.kind === 'FOTO_AFTER').length,
    },
    hariIni(),
  );
  if (kurang.length)
    throw tidakSah(
      `Lengkapi sebelum mengajukan selesai: ${kurang.map((k) => k.label).join(', ')}.`,
      Object.fromEntries(kurang.map((k) => [k.field, `${k.label} wajib diisi.`])),
    );
  terapkanPenanganan(r, i);
  const dari = pindah(r, 'PENDING_VALIDATION');
  r.waitingReason = undefined;
  r.submittedForValidationById = u.id;
  r.submittedForValidationAt = sekarang();
  r.verificationResult = undefined;
  r.verificationComment = undefined;
  catat(u, r, { action: 'SUBMITTED_FOR_VALIDATION', fromStatus: dari, toStatus: r.status });
  auditStatus(u, r, dari);
  beritahu({ jenis: 'AJUKAN_SELESAI', report: r, actorId: u.id });
  beritahu({ jenis: 'STATUS_BERUBAH', report: r, actorId: u.id });
  return { validator: penjelasanValidator(r) };
}

// --- Validasi (VAL-02…04) --------------------------------------------------------

export function validasi(u: SessionUser, id: string, komentar?: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.validate', { report: r, users: db().users });
  const dari = pindah(r, 'COMPLETED');
  r.verificationResult = 'VALID';
  r.verificationComment = komentar || undefined;
  r.verifiedById = u.id;
  r.verifiedAt = sekarang();
  catat(u, r, { action: 'VALIDATED', fromStatus: dari, toStatus: r.status, note: komentar || undefined });
  catatAudit(u, 'VALIDASI', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: dari, newValue: r.status });
  beritahu({ jenis: 'DIVALIDASI', report: r, actorId: u.id });
}

export function tolak(u: SessionUser, id: string, komentar: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.validate', { report: r, users: db().users });
  if (r.status !== 'PENDING_VALIDATION') throw konflik('Laporan tidak sedang menunggu validasi.');
  const dari = pindah(r, 'ON_PROGRESS');
  r.verificationResult = 'DITOLAK';
  r.verificationComment = komentar;
  r.wasRejected = true;
  catat(u, r, { action: 'REJECTED', fromStatus: dari, toStatus: r.status, note: komentar });
  catatAudit(u, 'TOLAK', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: dari, newValue: `${r.status}: ${komentar}` });
  beritahu({ jenis: 'DITOLAK', report: r, actorId: u.id });
}

// --- Batal, arsip, koreksi ---------------------------------------------------------

export function batalkan(u: SessionUser, id: string, alasan: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.cancel', { report: r });
  const galat = galatAlasanBatal(alasan);
  if (galat) throw tidakSah(galat, { alasan: galat });
  const dari = pindah(r, 'CANCELLED');
  r.cancelReason = alasan.trim();
  r.cancelledAt = sekarang();
  r.cancelledBy = u.id;
  catat(u, r, { action: 'CANCELLED', fromStatus: dari, toStatus: r.status, note: r.cancelReason });
  catatAudit(u, 'BATALKAN', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: dari, newValue: `${r.status}: ${r.cancelReason}` });
  beritahu({ jenis: 'STATUS_BERUBAH', report: r, actorId: u.id });
}

export function arsipkan(u: SessionUser, id: string, versi?: number): void {
  const r = ambil(id, versi);
  assertCan(u, 'report.archive', { report: r, closedAt: waktuTutup(r) });
  r.archived = true;
  catat(u, r, { action: 'ARCHIVED' });
  catatAudit(u, 'ARSIPKAN', 'ProblemReport', r.id, { entityName: r.reportNumber });
}

export interface IsiKoreksi {
  id: string;
  versi?: number;
  description: string;
  rootCause?: string;
  actionDescription: string;
  correctiveAction?: string;
  preventiveAction?: string;
  priority: ProblemReport['priority'];
  categoryId: string | null;
  alasan: string;
}

/** §5.1: COMPLETED final; koreksi data oleh Admin, status tidak berubah, masuk audit. */
export function koreksi(u: SessionUser, i: IsiKoreksi): void {
  const r = ambil(i.id, i.versi);
  assertCan(u, 'report.correct', { report: r });
  if (i.categoryId && !db().categories.some((c) => c.id === i.categoryId)) throw tidakSah('Kategori tidak dikenal.');
  const ambilNilai = () => ({
    description: r.description, rootCause: r.rootCause, actionDescription: r.actionDescription,
    correctiveAction: r.correctiveAction, preventiveAction: r.preventiveAction, priority: r.priority, categoryId: r.categoryId,
  });
  const lama = ambilNilai();
  Object.assign(r, {
    description: i.description, rootCause: i.rootCause || undefined, actionDescription: i.actionDescription,
    correctiveAction: i.correctiveAction || undefined, preventiveAction: i.preventiveAction || undefined,
    priority: i.priority, categoryId: i.categoryId,
  });
  catat(u, r, { action: 'UPDATED', note: `Koreksi Admin: ${i.alasan}` });
  catatAudit(u, 'KOREKSI_ADMIN', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: lama, newValue: { ...ambilNilai(), alasan: i.alasan } });
}

// --- Media -------------------------------------------------------------------------

export function tambahMedia(u: SessionUser, reportId: string, m: MediaInput): void {
  const r = ambil(reportId);
  assertCan(u, 'media.upload', { report: r, mediaKind: m.kind });
  const jumlah = mediaLaporan(r.id).filter((x) => x.kind === m.kind).length;
  const maks = m.kind.startsWith('FOTO') ? MAX_FOTO : 1;
  if (jumlah >= maks) throw tidakSah(`Maksimal ${maks} berkas untuk ${MEDIA_LABEL[m.kind]}.`);
  simpanMedia(u, r, m);
  catat(u, r, { action: 'MEDIA_ADDED', note: MEDIA_LABEL[m.kind] });
  catatAudit(u, 'TAMBAH_BUKTI', 'ProblemReport', r.id, { entityName: r.reportNumber, newValue: MEDIA_LABEL[m.kind] });
}

export function hapusMedia(u: SessionUser, reportId: string, mediaId: string): void {
  const r = ambil(reportId);
  const daftar = mediaLaporan(r.id);
  const m = daftar.find((x) => x.id === mediaId);
  if (!m) throw tidakDitemukan('Berkas');
  assertCan(u, 'media.upload', { report: r, mediaKind: m.kind });
  if (m.kind === 'FOTO_BEFORE' && r.priority === 'CRITICAL' && daftar.filter((x) => x.kind === 'FOTO_BEFORE').length <= 1)
    throw tidakSah('Laporan CRITICAL wajib punya minimal 1 Foto Before.');
  db().media.set(r.id, daftar.filter((x) => x.id !== mediaId));
  catat(u, r, { action: 'UPDATED', note: `${MEDIA_LABEL[m.kind]} dihapus` });
  catatAudit(u, 'HAPUS_BUKTI', 'ProblemReport', r.id, { entityName: r.reportNumber, oldValue: MEDIA_LABEL[m.kind] });
}

// --- Aksi yang sah (DPR-DET-02) ------------------------------------------------------

export interface AksiSah {
  mulai: boolean;
  isiPenanganan: boolean;
  ajukan: boolean;
  tunggu: boolean;
  lanjut: boolean;
  validasi: boolean;
  ubah: boolean;
  batal: boolean;
  /**
   * Revisi tahap 2 (4): tombol "Batalkan laporan" di kotak Aksi — predikat
   * yang sama dengan "Ubah Laporan" (jadi hanya OPEN) dan izin membatalkan.
   */
  batalDiAksi: boolean;
  arsip: boolean;
  koreksi: boolean;
  apresiasi: boolean;
  infoMenunggu: string | null;
  /** Kenapa pengguna ini tidak bisa memvalidasi (VAL-04), bila relevan. */
  infoDiri: string | null;
  validator: string;
}

export function aksiSah(u: SessionUser, r: ProblemReport): AksiSah {
  const users = db().users;
  const tangani = can(u, 'report.handle', { report: r });
  const pic = can(u, 'report.submit', { report: r });
  const bisaValidasi = r.status === 'PENDING_VALIDATION' && can(u, 'report.validate', { report: r, users });
  const kadeptTerlibat = r.status === 'PENDING_VALIDATION' && u.role === 'KADEPT' && r.picDepartmentIds.includes(u.departmentId) && !bisaValidasi;
  return {
    mulai: r.status === 'OPEN' && tangani,
    isiPenanganan: r.status === 'ON_PROGRESS' && tangani,
    ajukan: r.status === 'ON_PROGRESS' && pic,
    tunggu: r.status === 'ON_PROGRESS' && tangani,
    lanjut: r.status === 'WAITING' && tangani,
    validasi: bisaValidasi,
    ubah: can(u, 'report.edit', { report: r }),
    batal: can(u, 'report.cancel', { report: r }),
    batalDiAksi: can(u, 'report.edit', { report: r }) && can(u, 'report.cancel', { report: r }),
    arsip: can(u, 'report.archive', { report: r, closedAt: waktuTutup(r) }),
    koreksi: can(u, 'report.correct', { report: r }),
    apresiasi: can(u, 'reaction.toggle', { report: r }),
    infoMenunggu: r.status === 'PENDING_VALIDATION' && !bisaValidasi ? `Menunggu validasi ${penjelasanValidator(r)}` : null,
    infoDiri: kadeptTerlibat ? 'Anda tidak bisa memvalidasi laporan yang Anda buat atau tangani sendiri. Laporan ini masuk antrean Pimpinan.' : null,
    validator: penjelasanValidator(r, r.status === 'PENDING_VALIDATION' ? undefined : u.id),
  };
}

export const bisaUnggah = (u: SessionUser, r: ProblemReport, kind: MediaKind) => can(u, 'media.upload', { report: r, mediaKind: kind });
