import { ClipboardList, RotateCcw, SearchX } from 'lucide-react';
import { ButtonLink, kelasTombol } from '../ui/Button';
import { EmptyState } from '../ui/Layout';

/** FIX-03: penjelasan, bukan "tidak ditemukan" kosong. */
export function LaporanTidakAda() {
  return (
    <EmptyState
      icon={SearchX}
      title="Laporan tidak ditemukan"
      desc="Laporan ini sudah dihapus atau belum tersinkron. Coba muat ulang."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <a href="" className={kelasTombol()}>
            <RotateCcw className="size-[18px]" aria-hidden />
            Muat ulang
          </a>
          <ButtonLink href="/reports" variant="secondary" icon={ClipboardList}>
            Ke Problem Report
          </ButtonLink>
        </div>
      }
    />
  );
}
