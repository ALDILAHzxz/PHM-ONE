import { LayoutDashboard, SearchX } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Layout';

export default function TidakDitemukan() {
  return (
    <main className="mx-auto max-w-form p-4 pt-12">
      <EmptyState
        icon={SearchX}
        title="Halaman tidak ditemukan"
        desc="Alamat ini tidak ada atau sudah dipindahkan."
        action={
          <ButtonLink href="/dashboard" icon={LayoutDashboard}>
            Kembali ke Dashboard
          </ButtonLink>
        }
      />
    </main>
  );
}
