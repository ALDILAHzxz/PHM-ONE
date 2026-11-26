'use client';

import { Clock, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

const BATAS_MS = 30 * 60_000;
const PERINGATAN_MS = 2 * 60_000;
const PING_MS = 5 * 60_000;

/** AUTH-01 AC-6: keluar otomatis setelah 30 menit diam, peringatan 2 menit sebelumnya. */
export function PenjagaDiam() {
  const terakhir = useRef(Date.now());
  const ping = useRef(Date.now());
  const [sisa, setSisa] = useState<number | null>(null);
  const sisaRef = useRef<number | null>(null);

  useEffect(() => {
    const aktif = () => {
      // Saat peringatan tampil, hanya tombol "Tetap masuk" yang memperpanjang.
      if (sisaRef.current === null) terakhir.current = Date.now();
    };
    const jenis = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;
    jenis.forEach((j) => window.addEventListener(j, aktif, { passive: true }));
    const t = setInterval(() => {
      const diam = Date.now() - terakhir.current;
      if (diam >= BATAS_MS) {
        clearInterval(t);
        void fetch('/api/auth/keluar', { method: 'POST' }).finally(() => window.location.assign('/masuk?alasan=diam'));
        return;
      }
      const s = diam >= BATAS_MS - PERINGATAN_MS ? Math.ceil((BATAS_MS - diam) / 1000) : null;
      sisaRef.current = s;
      setSisa(s);
      // Mengisi form panjang tidak memanggil server; kabari server bahwa pengguna masih aktif.
      if (diam < PING_MS && Date.now() - ping.current > PING_MS) {
        ping.current = Date.now();
        void fetch('/api/auth/ping', { method: 'POST' });
      }
    }, 1000);
    return () => {
      clearInterval(t);
      jenis.forEach((j) => window.removeEventListener(j, aktif));
    };
  }, []);

  function tetap() {
    terakhir.current = Date.now();
    sisaRef.current = null;
    setSisa(null);
    void fetch('/api/auth/ping', { method: 'POST' });
  }

  return (
    <Dialog
      open={sisa !== null}
      onClose={tetap}
      title="Masih di sini?"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" icon={LogOut} onClick={() => void fetch('/api/auth/keluar', { method: 'POST' }).finally(() => window.location.assign('/masuk'))}>
            Keluar sekarang
          </Button>
          <Button icon={Clock} onClick={tetap}>
            Tetap masuk
          </Button>
        </div>
      }
    >
      <p aria-live="polite">
        Anda tidak beraktivitas cukup lama. Demi keamanan, Anda akan keluar otomatis dalam{' '}
        <strong className="angka-rata">
          {sisa !== null ? `${Math.floor(sisa / 60)}.${String(sisa % 60).padStart(2, '0')}` : ''}
        </strong>
        .
      </p>
    </Dialog>
  );
}
