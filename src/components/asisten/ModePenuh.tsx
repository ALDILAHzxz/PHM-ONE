'use client';

/**
 * Pengatur mode layar penuh Bheesa (REV-F2).
 *
 * Dipasang sekali di layout grup (app). Dua pemicu mengirim peristiwa yang
 * sama, jadi alurnya identik dari mana pun datangnya:
 *   1. menu "Bheesa" di sidebar kiri;
 *   2. tombol "Perbesar" di panel mengambang kanan bawah.
 *
 * Alur: peristiwa → splash screen (±1,2 detik) → layar penuh. Keluarnya
 * melewati splash yang sama supaya kedua arah terasa satu perpindahan, bukan
 * masuk yang halus lalu keluar yang mendadak.
 *
 * Dipakai peristiwa window, bukan context, supaya Shell (yang merender menu)
 * tidak perlu dibungkus provider tambahan dan tidak ada prop yang diteruskan
 * melewati empat lapis komponen hanya untuk satu tombol.
 */
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { SessionUser } from '@/lib/types';
import { BheesaLayarPenuh } from './LayarPenuh';
import { SplashBheesa } from './Splash';

export const PERISTIWA_BHEESA_PENUH = 'phm:bheesa-penuh';

/** Dipanggil pemicu mana pun untuk masuk ke mode layar penuh. */
export function bukaBheesaPenuh() {
  window.dispatchEvent(new CustomEvent(PERISTIWA_BHEESA_PENUH));
}

type Fase = 'tutup' | 'splash' | 'penuh' | 'keluar';

export function ModePenuhBheesa({ user, demo }: { user: SessionUser; demo: boolean }) {
  const [fase, setFase] = useState<Fase>('tutup');
  const path = usePathname();
  // Halaman /bheesa SUDAH berisi Bheesa selebar layar. Membuka lapisan penuh
  // di atasnya menumpuk dua salinan asisten yang sama, dan lapisan `fixed` itu
  // menelan semua klik ke chip di halaman bawahnya — chip terlihat, bisa
  // disorot, tapi tidak pernah bereaksi.
  const diHalamanBheesa = path === '/bheesa';

  useEffect(() => {
    if (diHalamanBheesa) {
      setFase('tutup');
      return;
    }
    const buka = () => setFase((f) => (f === 'tutup' ? 'splash' : f));
    window.addEventListener(PERISTIWA_BHEESA_PENUH, buka);
    return () => window.removeEventListener(PERISTIWA_BHEESA_PENUH, buka);
  }, [diHalamanBheesa]);

  // Pindah halaman menutup lapisan penuh: tanpa ini ia tetap menutupi halaman
  // tujuan setelah pengguna menekan tautan di dalam jawaban Bheesa.
  useEffect(() => setFase('tutup'), [path]);

  // Gulir halaman di belakang dikunci selama mode penuh aktif.
  useEffect(() => {
    if (fase === 'tutup') return;
    const asli = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = asli;
    };
  }, [fase]);

  const mulaiKeluar = useCallback(() => setFase('keluar'), []);
  const selesaiKeluar = useCallback(() => setFase('tutup'), []);
  const selesaiSplash = useCallback(() => setFase('penuh'), []);

  if (fase === 'tutup') return null;
  // `key` berbeda supaya splash keluar benar-benar dipasang ulang: tanpa itu
  // React memakai kembali komponen yang sudah selesai memudar, dan splash
  // keluarnya tampil langsung transparan.
  if (fase === 'splash') return <SplashBheesa key="masuk" onSelesai={selesaiSplash} />;
  if (fase === 'keluar') return <SplashBheesa key="keluar" mode="keluar" onSelesai={selesaiKeluar} />;
  return <BheesaLayarPenuh user={user} demo={demo} onKeluar={mulaiKeluar} />;
}
