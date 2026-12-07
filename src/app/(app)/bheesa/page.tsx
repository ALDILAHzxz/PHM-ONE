import type { Metadata } from 'next';
import { HalamanBheesa } from '@/components/asisten/Halaman';
import { PageHeader } from '@/components/ui/Layout';
import { requireUser } from '@/lib/auth/session';
import { isDemoMode } from '@/lib/env';

export const metadata: Metadata = { title: 'Bheesa' };

/**
 * Halaman penuh Bheesa. Tidak mengambil data operasional di server: isi
 * percakapan datang dari `/api/bheesa`, yang memeriksa izin ulang pada setiap
 * pertanyaan. Membuka halaman ini tidak memicu pembacaan domain apa pun.
 */
export default async function Bheesa() {
  const user = await requireUser();
  return (
    <>
      <PageHeader
        title="Bheesa"
        desc="Asisten data DPR-MPR. Hanya membaca dan merangkum: tidak mengubah DPR, tidak memetakan laporan Jarwo, tidak mengubah PO, dan tidak mengirim apa pun."
      />
      <HalamanBheesa user={user} demo={isDemoMode()} />
    </>
  );
}
