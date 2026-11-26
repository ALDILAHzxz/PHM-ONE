'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '../ui/Button';
import { tandaiKembali } from './SimpanPosisi';

export function TombolKembali({ ke, label = 'Kembali' }: { ke: string; label?: string }) {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={ArrowLeft}
      className="tanpa-cetak mb-3"
      onClick={() => {
        tandaiKembali(ke);
        router.push(ke, { scroll: false });
      }}
    >
      {label}
    </Button>
  );
}
