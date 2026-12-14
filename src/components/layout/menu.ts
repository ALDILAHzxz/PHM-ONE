import {
  BarChart3, Bot, CalendarRange, CirclePlus, ClipboardList, Database, FileText, LayoutDashboard, LifeBuoy, Radio, ScrollText, Settings,
  ShieldCheck, SlidersHorizontal, UserCheck, Users,
  type LucideIcon,
} from 'lucide-react';
import { can } from '@/lib/auth/permissions';
import type { SessionUser } from '@/lib/types';

export interface ItemMenu {
  key: string;
  label: string;
  /** Label ringkas untuk bar bawah. */
  pendek?: string;
  href: string;
  icon: LucideIcon;
  badge?: 'validasi';
  /** Sub-menu: induknya menjadi tombol buka/tutup, bukan tautan. */
  anak?: { label: string; href: string; icon: LucideIcon }[];
}

/** Menu per role (PRD §6.2), urutan tetap. */
export function menuUntuk(u: SessionUser): ItemMenu[] {
  const m: ItemMenu[] = [
    { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { key: 'mpr', label: 'MPR', href: '/mpr', icon: CalendarRange },
    { key: 'reports', label: 'Problem Report', pendek: 'Problem', href: '/reports', icon: ClipboardList },
    { key: 'jarwo', label: 'Laporan Jarwo', pendek: 'Jarwo', href: '/jarwo', icon: Radio },
    // Bheesa terbuka untuk semua role: penyaringan terjadi per domain dan per
    // baris di dalam jawabannya, bukan dengan menyembunyikan menunya.
    { key: 'bheesa', label: 'Bheesa', pendek: 'Bheesa', href: '/bheesa', icon: Bot },
  ];
  if (can(u, 'report.create')) m.push({ key: 'new', label: 'New Problem', pendek: 'New', href: '/reports/new', icon: CirclePlus });
  if (can(u, 'myproblem.view')) m.push({ key: 'my', label: 'My Problem', href: '/my-problem', icon: UserCheck });
  if (can(u, 'validation.view'))
    m.push({
      key: 'validasi', label: u.role === 'PIMPINAN' ? 'Validasi Eskalasi' : 'Validasi', pendek: 'Validasi', href: '/validasi',
      icon: ShieldCheck, badge: 'validasi',
    });
  if (can(u, 'analysis.view')) m.push({ key: 'analysis', label: 'Analysis', href: '/analysis', icon: BarChart3 });
  if (can(u, 'po.view')) m.push({ key: 'po', label: 'Purchase Order', href: '/purchasing/po', icon: FileText });
  if (can(u, 'admin.access'))
    m.push({
      key: 'admin', label: 'Admin', href: '/admin/master', icon: Settings,
      anak: [
        { label: 'Master data', href: '/admin/master', icon: Database },
        { label: 'Pengguna', href: '/admin/pengguna', icon: Users },
        { label: 'Audit log', href: '/admin/audit', icon: ScrollText },
        { label: 'Pengaturan', href: '/admin/pengaturan', icon: SlidersHorizontal },
      ],
    });
  m.push({ key: 'bantuan', label: 'Bantuan & Tur', href: '/bantuan', icon: LifeBuoy });
  return m;
}

/** Item aktif = prefix terpanjang yang cocok. */
export function menuAktif(menu: ItemMenu[], path: string): string | null {
  let terbaik: ItemMenu | null = null;
  for (const x of menu) {
    const dasar = x.key === 'admin' ? '/admin' : x.href;
    if (path === dasar || path.startsWith(`${dasar}/`)) if (!terbaik || dasar.length > terbaik.href.length) terbaik = x;
  }
  return terbaik?.key ?? null;
}
