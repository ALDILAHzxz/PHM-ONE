import 'server-only';
import { hashSandi, sandiAcak } from '../auth/password';
import { assertCan } from '../auth/permissions';
import type { PenggunaInput, TipeMaster } from '../admin/validation';
import { MASTER_LABEL } from '../admin/validation';
import { catatAudit } from '../data/repositories/audit';
import { db, idBaru, instans } from '../data/store';
import { slug } from '../format';
import { konflik, tidakDitemukan, tidakSah } from '../server/galat';
import type { SessionUser, User } from '../types';

interface Umum {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
}

function tabel(t: TipeMaster): Umum[] {
  const d = db();
  return { department: d.departments, section: d.sections, location: d.locations, machine: d.machines, category: d.categories }[t];
}

/** Di mana data induk ini dipakai; null bila boleh dihapus. */
export function dipakai(t: TipeMaster, id: string): string | null {
  const d = db();
  const nama = tabel(t).find((x) => x.id === id)?.name;
  switch (t) {
    case 'department':
      if (d.reports.some((r) => r.departmentId === id || r.picDepartmentIds.includes(id))) return 'laporan';
      if (d.users.some((u) => u.departmentId === id)) return 'pengguna';
      if (d.sections.some((s) => s.departmentId === id) || d.locations.some((l) => l.departmentId === id)) return 'section atau line/area';
      return d.jarwo.some((j) => j.departmentId === id) ? 'laporan Jarwo' : null;
    case 'section':
      return d.reports.some((r) => r.section === nama && r.departmentId === d.sections.find((s) => s.id === id)?.departmentId) ? 'laporan' : null;
    case 'location':
      if (d.reports.some((r) => r.locationId === id)) return 'laporan';
      return d.machines.some((m) => m.locationId === id) ? 'mesin' : null;
    case 'machine':
      return d.reports.some((r) => r.machineId === id) ? 'laporan' : null;
    case 'category':
      return d.reports.some((r) => r.categoryId === id) ? 'laporan' : null;
  }
}

function periksaInduk(t: TipeMaster, induk: string | null | undefined): string | null {
  const d = db();
  if (t === 'section') {
    if (!induk || !d.departments.some((x) => x.id === induk)) throw tidakSah('Pilih department untuk section ini.', { induk: 'Pilih department.' });
    return induk;
  }
  if (t === 'location') {
    if (induk && !d.departments.some((x) => x.id === induk)) throw tidakSah('Department tidak dikenal.');
    return induk || null;
  }
  if (t === 'machine') {
    if (induk && !d.locations.some((x) => x.id === induk)) throw tidakSah('Line/Area tidak dikenal.');
    return induk || null;
  }
  return null;
}

function terapkanInduk(t: TipeMaster, x: Umum, induk: string | null): void {
  if (t === 'section') (x as Umum & { departmentId: string }).departmentId = induk!;
  if (t === 'location') (x as Umum & { departmentId?: string }).departmentId = induk ?? undefined;
  if (t === 'machine') (x as Umum & { locationId: string | null }).locationId = induk;
}

export function simpanMaster(u: SessionUser, i: { tipe: TipeMaster; id?: string; name: string; induk?: string | null }): { id: string } {
  assertCan(u, 'admin.access');
  const arr = tabel(i.tipe);
  const sama = arr.find((x) => x.name.toLowerCase() === i.name.toLowerCase() && x.id !== i.id);
  if (sama) throw tidakSah(`${MASTER_LABEL[i.tipe]} "${i.name}" sudah ada.`, { name: 'Nama sudah dipakai.' });

  if (i.id) {
    const x = arr.find((y) => y.id === i.id);
    if (!x) throw tidakDitemukan(MASTER_LABEL[i.tipe]);
    const lama = { ...x };
    // Section dirujuk laporan lewat nama: ikutkan perubahan namanya.
    if (i.tipe === 'section')
      for (const r of db().reports) if (r.section === x.name && r.departmentId === (x as Umum & { departmentId: string }).departmentId) r.section = i.name;
    x.name = i.name;
    if (i.induk !== undefined) terapkanInduk(i.tipe, x, periksaInduk(i.tipe, i.induk));
    catatAudit(u, 'UBAH_MASTER', MASTER_LABEL[i.tipe], x.id, { entityName: x.name, oldValue: lama.name, newValue: x.name });
    return { id: x.id };
  }

  const induk = periksaInduk(i.tipe, i.induk);
  let id = slug(i.name) || idBaru('m');
  if (arr.some((x) => x.id === id)) id = idBaru(id);
  const x: Umum = { id, name: i.name, status: 'ACTIVE' };
  terapkanInduk(i.tipe, x, induk);
  arr.push(x);
  catatAudit(u, 'TAMBAH_MASTER', MASTER_LABEL[i.tipe], id, { entityName: i.name, newValue: i.name });
  return { id };
}

export function statusMaster(u: SessionUser, t: TipeMaster, id: string, status: Umum['status']): void {
  assertCan(u, 'admin.access');
  const x = tabel(t).find((y) => y.id === id);
  if (!x) throw tidakDitemukan(MASTER_LABEL[t]);
  if (x.status === status) return;
  const lama = x.status;
  x.status = status;
  catatAudit(u, 'STATUS_MASTER', MASTER_LABEL[t], id, { entityName: x.name, oldValue: lama, newValue: status });
}

export function hapusMaster(u: SessionUser, t: TipeMaster, id: string): void {
  assertCan(u, 'admin.access');
  const arr = tabel(t);
  const i = arr.findIndex((y) => y.id === id);
  if (i < 0) throw tidakDitemukan(MASTER_LABEL[t]);
  const oleh = dipakai(t, id);
  if (oleh) throw konflik(`Tidak bisa dihapus karena masih dipakai ${oleh}. Nonaktifkan saja.`);
  const [x] = arr.splice(i, 1);
  catatAudit(u, 'HAPUS_MASTER', MASTER_LABEL[t], id, { entityName: x.name, oldValue: x.name });
}

// --- Pengguna (ADM-02) -----------------------------------------------------------

const adminAktif = () => db().users.filter((x) => x.role === 'ADMIN' && x.status !== 'INACTIVE');

function ambilUser(id: string): User {
  const x = db().users.find((y) => y.id === id);
  if (!x) throw tidakDitemukan('Pengguna');
  return x;
}

function jagaAdminTerakhir(x: User): void {
  if (x.role === 'ADMIN' && adminAktif().length <= 1)
    throw konflik('Tidak bisa: ini Administrator aktif terakhir. Tambahkan Administrator lain terlebih dahulu.');
}

/**
 * Klaim NIK secara atomik lewat indeks `uniq:nik` (HSETNX), supaya dua
 * permintaan bersamaan di dua instance tidak sama-sama lolos — pemeriksaan
 * terhadap snapshot saja tidak cukup (perintah §2.2).
 *
 * Klaim yang pemegangnya sudah tidak ada dianggap kedaluwarsa dan diambil alih;
 * itu terjadi setelah reset data demo, karena `isiUlang` mengosongkan indeksnya
 * sementara NIK milik data seed belum pernah diklaim.
 */
async function klaimNik(nik: string, userId: string): Promise<void> {
  const pemegang = await instans().store.klaimUnik('nik', nik.toLowerCase(), userId);
  if (pemegang === null) return;
  if (!db().users.some((x) => x.id === pemegang)) {
    await instans().store.lepasUnik('nik', nik.toLowerCase());
    if ((await instans().store.klaimUnik('nik', nik.toLowerCase(), userId)) === null) return;
  }
  throw tidakSah('NIK sudah dipakai pengguna lain.', { nik: 'NIK sudah dipakai.' });
}

export async function simpanPengguna(u: SessionUser, i: PenggunaInput): Promise<{ id: string; sandi: string | null }> {
  assertCan(u, 'admin.access');
  const d = db();
  if (!d.departments.some((x) => x.id === i.departmentId)) throw tidakSah('Departemen tidak dikenal.', { departmentId: 'Pilih departemen.' });
  if (d.users.some((x) => x.nik === i.nik && x.id !== i.id)) throw tidakSah('NIK sudah dipakai pengguna lain.', { nik: 'NIK sudah dipakai.' });
  const namaDept = (id: string) => d.departments.find((x) => x.id === id)?.name ?? id;

  if (i.id) {
    const x = ambilUser(i.id);
    if (x.role === 'ADMIN' && i.role !== 'ADMIN') jagaAdminTerakhir(x);
    if (x.nik !== i.nik) {
      await klaimNik(i.nik, x.id);
      await instans().store.lepasUnik('nik', x.nik.toLowerCase());
    }
    const lama = { nik: x.nik, nama: x.name, role: x.role, departemen: namaDept(x.departmentId), canManagePo: x.canManagePo };
    const hakBerubah = x.role !== i.role || x.departmentId !== i.departmentId || x.canManagePo !== i.canManagePo;
    if (x.departmentId !== i.departmentId) x.section = undefined;
    Object.assign(x, { nik: i.nik, name: i.name, role: i.role, departmentId: i.departmentId, canManagePo: i.canManagePo });
    // Hak berubah: sesi lama gugur supaya role baru langsung berlaku.
    if (hakBerubah) d.credentials.get(x.id)!.sessionVersion++;
    catatAudit(u, 'UBAH_PENGGUNA', 'User', x.id, {
      entityName: x.nik, oldValue: lama, newValue: { nik: x.nik, nama: x.name, role: x.role, departemen: namaDept(x.departmentId), canManagePo: x.canManagePo },
    });
    return { id: x.id, sandi: null };
  }

  const sandi = sandiAcak();
  const baru: User = {
    id: idBaru('u'), nik: i.nik, name: i.name, role: i.role, departmentId: i.departmentId, canManagePo: i.canManagePo, status: 'ACTIVE',
    mustChangePassword: true, onboardingShownAt: null, onboardingCompletedAt: null,
  };
  // Klaim dulu: bila NIK sudah dipegang pihak lain, pengguna tidak jadi dibuat.
  await klaimNik(baru.nik, baru.id);
  d.users.push(baru);
  d.credentials.set(baru.id, { userId: baru.id, ...hashSandi(sandi), failedCount: 0, lockedUntil: null, sessionVersion: 1 });
  catatAudit(u, 'TAMBAH_PENGGUNA', 'User', baru.id, { entityName: baru.nik, newValue: { nama: baru.name, role: baru.role, departemen: namaDept(baru.departmentId) } });
  return { id: baru.id, sandi };
}

export function statusPengguna(u: SessionUser, id: string, status: 'ACTIVE' | 'INACTIVE'): void {
  assertCan(u, 'admin.access');
  const x = ambilUser(id);
  if (status === 'INACTIVE') {
    if (x.id === u.id) throw konflik('Anda tidak bisa menonaktifkan akun sendiri.');
    jagaAdminTerakhir(x);
  }
  const lama = x.status;
  x.status = status;
  if (status === 'INACTIVE') db().credentials.get(id)!.sessionVersion++;
  catatAudit(u, 'STATUS_PENGGUNA', 'User', id, { entityName: x.nik, oldValue: lama, newValue: status });
}

export function bukaKunci(u: SessionUser, id: string): void {
  assertCan(u, 'admin.access');
  const x = ambilUser(id);
  const k = db().credentials.get(id)!;
  k.failedCount = 0;
  k.lockedUntil = null;
  if (x.status === 'LOCKED') x.status = 'ACTIVE';
  catatAudit(u, 'BUKA_KUNCI', 'User', id, { entityName: x.nik });
}

export function resetSandi(u: SessionUser, id: string): { sandi: string } {
  assertCan(u, 'admin.access');
  const x = ambilUser(id);
  const sandi = sandiAcak();
  const k = db().credentials.get(id)!;
  Object.assign(k, hashSandi(sandi), { failedCount: 0, lockedUntil: null });
  k.sessionVersion++;
  x.mustChangePassword = true;
  if (x.status === 'LOCKED') x.status = 'ACTIVE';
  catatAudit(u, 'RESET_SANDI', 'User', id, { entityName: x.nik });
  return { sandi };
}
