/** Data induk dan pengguna FIKTIF (PRD §4.3, §7, NFR-05). */
import { slug } from '../../format';
import type { Category, Department, Location, Machine, Section, User } from '../../types';

const dept = (name: string): Department => ({ id: slug(name), name, status: 'ACTIVE' });

export const DEPARTMENTS: Department[] = [
  'Akunting-Finance', 'Produksi', 'PPIC', 'QC Proses', 'Engineering', 'Maintenance',
  'Q-Gate', 'Purchasing', 'HRD', 'Management', 'General Affair',
].map(dept);

const sec = (departmentId: string, ...nama: string[]): Section[] =>
  nama.map((name) => ({ id: `${departmentId}-${slug(name)}`, name, departmentId, status: 'ACTIVE' }));

export const SECTIONS: Section[] = [
  ...sec('produksi', 'Stamping', 'Welding', 'Assembly'),
  ...sec('qc-proses', 'Inspeksi Awal', 'Inspeksi Akhir'),
  ...sec('engineering', 'Dies & Jig', 'Process Engineering'),
  ...sec('maintenance', 'Mekanik', 'Elektrik'),
  ...sec('ppic', 'Perencanaan', 'Gudang Material'),
  ...sec('q-gate', 'Gate Pengiriman'),
  ...sec('purchasing', 'Pembelian'),
  ...sec('akunting-finance', 'Finance'),
  ...sec('hrd', 'Rekrutmen & Pelatihan'),
  ...sec('general-affair', 'Fasilitas'),
];

const loc = (id: string, name: string, departmentId?: string): Location => ({ id, name, departmentId, status: 'ACTIVE' });

export const LOCATIONS: Location[] = [
  loc('line-a', 'Line Stamping A', 'produksi'),
  loc('line-b', 'Line Stamping B', 'produksi'),
  loc('line-w1', 'Line Welding 1', 'produksi'),
  loc('line-w2', 'Line Welding 2', 'produksi'),
  loc('line-asm', 'Line Assembly', 'produksi'),
  loc('area-qc', 'Area Inspeksi QC', 'qc-proses'),
  loc('area-dies', 'Workshop Dies', 'engineering'),
  loc('area-gdg', 'Gudang Material', 'ppic'),
  loc('area-gate', 'Area Q-Gate', 'q-gate'),
  loc('area-util', 'Ruang Utilitas', 'maintenance'),
  loc('area-kantor', 'Kantor', 'general-affair'),
];

const mesin = (locationId: string | null, ...nama: string[]): Machine[] =>
  nama.map((name) => ({ id: slug(name), name, locationId, status: 'ACTIVE' }));

export const MACHINES: Machine[] = [
  ...mesin('line-a', 'Press 110T-01', 'Press 110T-02', 'Press 200T-01'),
  ...mesin('line-b', 'Press 80T-01', 'Press 80T-02', 'Uncoiler B1'),
  ...mesin('line-w1', 'Spot Welding SW-01', 'Spot Welding SW-02', 'Robot Welding RW-01'),
  ...mesin('line-w2', 'CO2 Welding CW-01', 'Robot Welding RW-02'),
  ...mesin('line-asm', 'Conveyor Assembly CA-01', 'Nut Runner NR-01'),
  ...mesin('area-qc', 'CMM Meja Ukur', 'Profile Projector PP-01', 'Meja Inspeksi MI-02'),
  ...mesin('area-dies', 'Surface Grinding SG-01', 'Wire Cut WC-01'),
  ...mesin('area-gdg', 'Forklift FL-03', 'Rak Material R-12'),
  ...mesin('area-gate', 'Meja Q-Gate QG-01'),
  ...mesin('area-util', 'Kompresor KP-02', 'Panel Listrik PL-05'),
  ...mesin('area-kantor', 'Printer Kantor PK-01'),
];

/**
 * Kategori penyebab (FRM-03). Daftar sementara: 11 kategori prototipe +
 * Quality, Safety, dan Supplier yang ada di sistem berjalan tetapi hilang di
 * sini. Daftar final masih menunggu keputusan PHM (Keputusan terbuka no. 1),
 * jadi urutannya sengaja dibuat mudah diubah lewat Admin → Master data.
 */
export const CATEGORIES: Category[] = [
  'Dies', 'Machine', '5R', 'Delivery', 'Jig', 'Proses', 'Maintenance', 'Manpower', 'Material',
  'Quality', 'Safety', 'Supplier', 'Personal Improvement', 'Lainnya',
].map((name) => ({ id: slug(name), name, status: 'ACTIVE' }));

type Bahan = [nik: string, name: string, role: User['role'], departmentId: string];

/** Sembilan akun pertama adalah akun demo PRD §4.3 (tampil saat DEMO_MODE=true). */
const DAFTAR: Bahan[] = [
  ['PHM-KRY-001', 'Rina Kusuma', 'KARYAWAN', 'produksi'],
  ['PHM-LDR-001', 'Bayu Pratama', 'LEADER', 'produksi'],
  ['PHM-KDP-001', 'Hendra Wijaya', 'KADEPT', 'produksi'],
  ['PHM-LDR-002', 'Sari Maharani', 'LEADER', 'qc-proses'],
  ['PHM-KDP-002', 'Dimas Saputra', 'KADEPT', 'qc-proses'],
  ['PHM-LDR-003', 'Wulan Anggraini', 'LEADER', 'purchasing'],
  ['PHM-KDP-003', 'Fajar Nugroho', 'KADEPT', 'engineering'],
  ['PHM-PMP-001', 'Ir. Bambang Santoso', 'PIMPINAN', 'management'],
  ['PHM-ADM-001', 'Admin Sistem', 'ADMIN', 'general-affair'],
  // Pengguna fiktif tambahan agar setiap departemen punya tim dan validator.
  ['PHM-KDP-004', 'Lestari Widodo', 'KADEPT', 'maintenance'],
  ['PHM-KDP-005', 'Yoga Permadi', 'KADEPT', 'ppic'],
  ['PHM-KDP-006', 'Nadia Puspita', 'KADEPT', 'q-gate'],
  ['PHM-KDP-007', 'Galih Ramadhan', 'KADEPT', 'purchasing'],
  ['PHM-KDP-008', 'Intan Safitri', 'KADEPT', 'akunting-finance'],
  ['PHM-KDP-009', 'Surya Atmaja', 'KADEPT', 'hrd'],
  ['PHM-KDP-010', 'Melati Cahyani', 'KADEPT', 'general-affair'],
  ['PHM-LDR-004', 'Arif Setiawan', 'LEADER', 'maintenance'],
  ['PHM-LDR-005', 'Citra Handayani', 'LEADER', 'engineering'],
  ['PHM-LDR-006', 'Rangga Firmansyah', 'LEADER', 'ppic'],
  ['PHM-LDR-007', 'Dewanti Purnama', 'LEADER', 'q-gate'],
  ['PHM-LDR-008', 'Teguh Laksana', 'LEADER', 'produksi'],
  ['PHM-LDR-009', 'Putri Ayuningtyas', 'LEADER', 'general-affair'],
  ['PHM-KRY-002', 'Andika Mahesa', 'KARYAWAN', 'produksi'],
  ['PHM-KRY-003', 'Siska Rahmawati', 'KARYAWAN', 'produksi'],
  ['PHM-KRY-004', 'Yusuf Hakim', 'KARYAWAN', 'qc-proses'],
  ['PHM-KRY-005', 'Laras Kinanti', 'KARYAWAN', 'qc-proses'],
  ['PHM-KRY-006', 'Bima Anggara', 'KARYAWAN', 'engineering'],
  ['PHM-KRY-007', 'Ratna Dewantari', 'KARYAWAN', 'engineering'],
  ['PHM-KRY-008', 'Gilang Prakoso', 'KARYAWAN', 'maintenance'],
  ['PHM-KRY-009', 'Tomi Hidayanto', 'KARYAWAN', 'maintenance'],
  ['PHM-KRY-010', 'Vina Oktaviani', 'KARYAWAN', 'ppic'],
  ['PHM-KRY-011', 'Rizal Maulana', 'KARYAWAN', 'q-gate'],
  ['PHM-KRY-012', 'Anisa Larasati', 'KARYAWAN', 'purchasing'],
  ['PHM-KRY-013', 'Dodi Kurniawan', 'KARYAWAN', 'akunting-finance'],
  ['PHM-KRY-014', 'Fitri Melinda', 'KARYAWAN', 'hrd'],
  ['PHM-KRY-015', 'Seno Adiwibowo', 'KARYAWAN', 'general-affair'],
  ['PHM-KRY-016', 'Hana Prameswari', 'KARYAWAN', 'engineering'],
];

/** Hanya berlaku saat DEMO_MODE=true (lihat store.ts). */
export const SANDI_DEMO = 'demo1234';

/** Akun di halaman masuk (PRD §4.3 + PHM-LDR-005 untuk panduan uji, FIX-04). */
export const NIK_DEMO = [...DAFTAR.slice(0, 9).map(([nik]) => nik), 'PHM-LDR-005'];

export const USERS: User[] = DAFTAR.map(([nik, name, role, departmentId]) => ({
  id: `u-${nik.slice(4).toLowerCase()}`,
  nik,
  name,
  role,
  departmentId,
  section: SECTIONS.find((s) => s.departmentId === departmentId)?.name,
  canManagePo: departmentId === 'purchasing' && (role === 'LEADER' || role === 'KADEPT'),
  status: 'ACTIVE',
  mustChangePassword: true,
  onboardingShownAt: null,
  onboardingCompletedAt: null,
}));
