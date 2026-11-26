'use client';

import { Printer } from 'lucide-react';
import { Button, type VarianTombol } from './Button';

export function TombolCetak({ children = 'Cetak / PDF', variant = 'outline-primary' }: { children?: string; variant?: VarianTombol }) {
  return (
    <Button variant={variant} icon={Printer} className="tanpa-cetak" onClick={() => window.print()}>
      {children}
    </Button>
  );
}
