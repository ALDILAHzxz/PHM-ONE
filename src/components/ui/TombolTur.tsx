'use client';

import { Compass } from 'lucide-react';
import { Button } from './Button';
import { PERISTIWA_TUR } from './Tour';

export function TombolTur() {
  return (
    <Button icon={Compass} onClick={() => window.dispatchEvent(new Event(PERISTIWA_TUR))}>
      Ulangi tur
    </Button>
  );
}
