'use client';

import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { Button } from '../ui/Button';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { Card } from '../ui/Layout';
import { useToast } from '../ui/Toast';

/** FIX-11: kembalikan data demo ke kondisi awal. */
export function ResetDemo() {
  const toast = useToast();
  const [buka, setBuka] = useState(false);
  const [ketik, setKetik] = useState('');
  const [sibuk, setSibuk] = useState(false);

  async function reset() {
    setSibuk(true);
    const h = await panggilAksi('admin.data.reset', { konfirmasi: ketik });
    setSibuk(false);
    if (!h.ok) return toast(h.error, 'galat');
    toast('Data demo dikembalikan ke kondisi awal');
    setBuka(false);
    // Muat penuh: semua daftar dan hitungan dibaca ulang.
    setTimeout(() => window.location.reload(), 800);
  }

  return (
    <Card title="Reset data demo" desc="Mengembalikan semua laporan, pengguna, master data, dan notifikasi ke data awal. Berlaku untuk semua pengguna." className="mt-6">
      <Button
        variant="danger"
        icon={RotateCcw}
        onClick={() => {
          setKetik('');
          setBuka(true);
        }}
      >
        Reset data demo
      </Button>
      <DialogKonfirmasi
        open={buka}
        onClose={() => setBuka(false)}
        title="Reset semua data demo?"
        aksi={
          <Button variant="danger" icon={RotateCcw} disabled={ketik !== 'RESET'} loading={sibuk} loadingText="Mereset…" onClick={reset}>
            Reset data demo
          </Button>
        }
      >
        <p>Semua perubahan sejak data awal hilang, termasuk laporan baru dan pengguna yang ditambahkan. Tindakan ini tercatat di audit log.</p>
        <Field id="ketik-reset" label='Ketik RESET untuk melanjutkan' className="mt-4">
          <input id="ketik-reset" className="kontrol" autoComplete="off" value={ketik} onChange={(e) => setKetik(e.target.value)} />
        </Field>
      </DialogKonfirmasi>
    </Card>
  );
}
