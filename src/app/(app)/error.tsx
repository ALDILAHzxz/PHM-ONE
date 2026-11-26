'use client';

import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { KartuGalat } from '@/components/ui/Layout';

export default function Galat({ reset }: { error: Error; reset: () => void }) {
  return (
    <KartuGalat
      title="Halaman gagal dimuat"
      desc="Periksa sambungan Anda, lalu tekan Coba lagi. Bila berulang, hubungi Admin sistem."
      action={
        <Button variant="secondary" icon={RotateCcw} onClick={reset}>
          Coba lagi
        </Button>
      }
    />
  );
}
