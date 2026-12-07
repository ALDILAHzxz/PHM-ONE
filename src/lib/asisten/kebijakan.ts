/**
 * Izin Bheesa per domain. Fungsi murni — tidak menyentuh data — supaya bisa
 * dipakai di server, di uji, dan untuk memilih chip saran di klien.
 *
 * Aturannya: **Bheesa tidak pernah punya izinnya sendiri.** Setiap domain
 * dipetakan ke aksi yang sudah ada di `auth/permissions.ts`, yang sama dengan
 * yang menjaga halaman modulnya. Menambah matriks izin kedua akan membuat
 * asisten dan halaman bisa berbeda jawaban (SPEC §6 "Keamanan").
 *
 * Penyaringan tingkat baris TIDAK dikerjakan di sini: itu sudah dilakukan di
 * dalam kueri repository (`dalamLingkup`, `saring`, `sumberMpr`, `daftarJarwo`).
 */
import { can, type Aktor } from '../auth/permissions';

export const DOMAIN = ['dpr', 'analysis', 'mpr', 'jarwo', 'po'] as const;
export type Domain = (typeof DOMAIN)[number];

export const LABEL_DOMAIN: Record<Domain, string> = {
  dpr: 'Problem Report (DPR)',
  analysis: 'Analysis',
  mpr: 'MPR',
  jarwo: 'Laporan Jarwo di Proto',
  po: 'Purchase Order',
};


/**
 * `null` berarti tidak ada aksi khusus: halamannya terbuka untuk semua role dan
 * pembatasannya murni tingkat baris (DPR, MPR, inbox Jarwo).
 */
const IZIN: Record<Domain, Parameters<typeof can>[1] | null> = {
  dpr: null,
  analysis: 'analysis.view',
  mpr: null,
  jarwo: null,
  po: 'po.view',
};

export function bolehDomain(u: Aktor, d: Domain): boolean {
  const aksi = IZIN[d];
  return aksi === null || can(u, aksi);
}

export const domainTersedia = (u: Aktor): Domain[] => DOMAIN.filter((d) => bolehDomain(u, d));

/** Kalimat penolakan. Tidak pernah memuat angka atau jumlah baris (SPEC §6). */
export const alasanTolak = (d: Domain): string =>
  `Anda tidak memiliki akses ke data ${LABEL_DOMAIN[d]}. Hubungi Admin bila akses ini memang diperlukan.`;
