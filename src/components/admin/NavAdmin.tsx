'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

const ITEM = [
  ['/admin/master', 'Master data'],
  ['/admin/pengguna', 'Pengguna'],
  ['/admin/audit', 'Audit log'],
  ['/admin/pengaturan', 'Pengaturan'],
] as const;

export function NavAdmin() {
  const path = usePathname();
  return (
    <nav aria-label="Menu Admin" className="tanpa-gulir tanpa-cetak mb-4 flex gap-1 overflow-x-auto border-b border-border desktop:hidden">
      {ITEM.map(([href, l]) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-12 shrink-0 items-center whitespace-nowrap border-b-[3px] px-3 text-formlabel font-semibold',
            path === href ? 'border-primary text-primary' : 'border-transparent text-muted-foreground',
          )}
        >
          {l}
        </Link>
      ))}
    </nav>
  );
}
