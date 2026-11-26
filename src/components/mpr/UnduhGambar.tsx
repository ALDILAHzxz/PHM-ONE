'use client';

import { ImageDown, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';

interface Baris {
  nama: string;
  ket: string;
}

/** Gambar kartu The Best Performance (PNG) dibuat di perangkat (MPR-04). */
export function UnduhGambar({ judul, sub, pengguna, departemen, namaFile }: { judul: string; sub: string; pengguna: Baris[]; departemen: Baris[]; namaFile: string }) {
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);

  async function gambar(): Promise<Blob> {
    const gaya = getComputedStyle(document.documentElement);
    const t = (n: string) => gaya.getPropertyValue(n).trim();
    const W = 1200;
    const H = 760;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const huruf = (tebal: number, px: number) => `${tebal} ${px}px ${getComputedStyle(document.body).fontFamily}`;
    g.fillStyle = t('--sidebar');
    g.fillRect(0, 0, W, 150);
    g.fillStyle = t('--brand');
    g.fillRect(0, 150, W, 8);
    g.fillStyle = t('--card');
    g.fillRect(0, 158, W, H - 158);
    g.fillStyle = t('--sidebar-foreground');
    g.font = huruf(700, 44);
    g.fillText(judul, 48, 72);
    g.font = huruf(400, 26);
    g.fillText(sub, 48, 116);
    const kolom = (x: number, kepala: string, data: Baris[]) => {
      g.fillStyle = t('--muted-foreground');
      g.font = huruf(600, 26);
      g.fillText(kepala, x, 220);
      if (data.length === 0) {
        g.font = huruf(400, 24);
        g.fillText('Belum ada yang memenuhi syarat', x, 275);
      }
      data.forEach((b, i) => {
        const y = 250 + i * 140;
        g.fillStyle = t(i === 0 ? '--accent' : '--muted');
        g.beginPath();
        g.roundRect(x, y, 530, 120, 16);
        g.fill();
        g.fillStyle = t('--primary-solid');
        g.beginPath();
        g.arc(x + 60, y + 60, 34, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = t('--primary-foreground');
        g.font = huruf(700, 34);
        g.textAlign = 'center';
        g.fillText(String(i + 1), x + 60, y + 72);
        g.textAlign = 'left';
        g.fillStyle = t('--foreground');
        g.font = huruf(700, 30);
        g.fillText(b.nama, x + 115, y + 54, 400);
        g.fillStyle = t('--muted-foreground');
        g.font = huruf(400, 23);
        g.fillText(b.ket, x + 115, y + 92, 400);
      });
    };
    kolom(48, 'Per pengguna', pengguna);
    kolom(622, 'Per departemen', departemen);
    g.fillStyle = t('--muted-foreground');
    g.font = huruf(400, 22);
    g.fillText('Hanya menghitung laporan yang divalidasi Kadept. Data demo fiktif.', 48, H - 34);
    return new Promise((ya, tidak) => c.toBlob((b) => (b ? ya(b) : tidak(new Error())), 'image/png'));
  }

  async function jalan(bagikan: boolean) {
    setSibuk(true);
    try {
      const blob = await gambar();
      const file = new File([blob], namaFile, { type: 'image/png' });
      if (bagikan && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: judul });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = namaFile;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Gambar diunduh');
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) toast('Gambar gagal dibuat. Coba lagi.', 'galat');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="tanpa-cetak flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" icon={ImageDown} loading={sibuk} loadingText="Membuat…" onClick={() => jalan(false)}>
        Unduh gambar
      </Button>
      <Button variant="secondary" size="sm" icon={Share2} disabled={sibuk} onClick={() => jalan(true)}>
        Bagikan
      </Button>
    </div>
  );
}
