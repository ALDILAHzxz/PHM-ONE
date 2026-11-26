import { CircleCheck, CircleX } from 'lucide-react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DitolakBadge, OverdueBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { Card, PageHeader } from '@/components/ui/Layout';
import { TombolCetak } from '@/components/ui/TombolCetak';
import { TombolTur } from '@/components/ui/TombolTur';
import { requireUser } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Bantuan & Tur' };

const LANGKAH: [string, ReactNode][] = [
  ['Kapan membuat DPR', 'Begitu menemukan masalah pada kualitas, biaya, pengiriman, produktivitas, keselamatan, atau lingkungan. Ide perbaikan dicatat dengan Jenis Laporan Improvement. Jangan menunggu akhir shift.'],
  ['Informasi Dasar', 'Isi tanggal dan jam kejadian, bukan waktu Anda mengetik. Department terisi otomatis dari profil. Pilih Line/Area, lalu mesin. Bila tidak ada mesin terkait, pilih yang paling dekat dan jelaskan di deskripsi.'],
  [
    'Detail Masalah',
    <>
      Tulis apa yang terjadi, di mana, dan sejak kapan.
      <span className="mt-2 grid gap-2 sm:grid-cols-2">
        <span className="flex gap-2 rounded-kontrol bg-status-completed-soft p-3 text-meta text-status-completed-strong">
          <CircleCheck className="mt-0.5 size-[18px] shrink-0" aria-hidden />
          <span>
            <strong>Baik:</strong> “Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00, lampu sensor pengaman berkedip, 20 part tertunda.”
          </span>
        </span>
        <span className="flex gap-2 rounded-kontrol bg-status-overdue-soft p-3 text-meta text-status-overdue-strong">
          <CircleX className="mt-0.5 size-[18px] shrink-0" aria-hidden />
          <span>
            <strong>Kurang:</strong> “Mesin rusak, tolong dicek.”
          </span>
        </span>
      </span>
    </>,
  ],
  [
    'Memilih priority',
    <>
      <PriorityBadge priority="CRITICAL" /> dipilih bila ada risiko keselamatan, lini berhenti, atau part cacat sudah/hampir sampai ke pelanggan. Wajib menyertakan Foto Before. <PriorityBadge priority="HIGH" /> bila mengganggu
      target hari ini. <PriorityBadge priority="MEDIUM" /> bila masih bisa ditangani sesuai jadwal. <PriorityBadge priority="LOW" /> bila tidak mendesak.
    </>,
  ],
  ['Penanganan & PIC', 'Isi target selesai yang masuk akal dan pilih PIC Department yang harus menangani. Nama PIC boleh dikosongkan bila belum tahu. Catat tindakan sementara yang sudah dilakukan.'],
  ['Bukti', 'Ambil Foto Before yang jelas. Video opsional, maksimal 60 detik dan 100 MB. Anda tetap bisa mengisi kolom lain selama unggahan berjalan.'],
  [
    'Menangani laporan (PIC)',
    <>
      Buka laporan, tekan <strong>Mulai Tangani</strong>. Bila perlu menunggu part atau vendor, tekan <strong>Tandai Menunggu</strong> dan tulis alasannya. Setelah selesai, isi root cause, tindakan, tanggal selesai, dan minimal 1 Foto After, lalu tekan{' '}
      <strong>Ajukan Selesai</strong>.
    </>,
  ],
  [
    'Alur validasi',
    <>
      Setelah diajukan, status menjadi <StatusBadge status="PENDING_VALIDATION" />. Kepala Departemen dari departemen PIC memeriksa, lalu <strong>Validasi</strong> (<StatusBadge status="COMPLETED" />) atau <strong>Tolak</strong> dengan alasan (kembali{' '}
      <StatusBadge status="ON_PROGRESS" /> bertanda <DitolakBadge />). Tidak ada yang bisa memvalidasi laporannya sendiri; laporan seperti itu divalidasi Pimpinan.
    </>,
  ],
];

const FAQ: [string, ReactNode][] = [
  ['Kenapa tombol simpan tidak aktif?', 'Ada kolom wajib yang belum lengkap. Baca teks di bawah tombol, lalu tekan teks itu untuk menuju kolomnya.'],
  ['Kenapa saya tidak bisa menutup laporan sendiri?', 'Setiap penyelesaian wajib divalidasi Kepala Departemen PIC, supaya hasil dan peringkat di MPR adil.'],
  [
    'Apa arti OVERDUE?',
    <>
      <OverdueBadge /> berarti target selesai sudah lewat dan laporan belum selesai. Ini tanda tambahan, bukan status.
    </>,
  ],
  ['Kenapa saya tidak melihat laporan departemen lain?', 'Anda melihat laporan sesuai peran dan departemen yang ditetapkan Admin.'],
  ['Saya lupa kata sandi', 'Hubungi Admin sistem departemen Anda untuk mengatur ulang.'],
  ['Laporan saya salah, bagaimana?', 'Selama masih OPEN, buka laporan, tekan ⋯ lalu Ubah Laporan. Setelah ditangani, minta Leader atau Kadept.'],
];

export default async function Bantuan() {
  await requireUser();
  return (
    <div className="max-w-form">
      <PageHeader
        title="Bantuan & SOP"
        desc="Panduan mengisi dan menangani Daily Problem Report."
        actions={
          <>
            <TombolCetak>Cetak SOP</TombolCetak>
            <TombolTur />
          </>
        }
      />
      <div className="space-y-4 desktop:space-y-6">
        <Card title="SOP Pengisian DPR">
          <ol className="space-y-5">
            {LANGKAH.map(([judul, isi], i) => (
              <li key={judul} className="flex gap-3">
                <span className="angka-rata inline-flex size-8 shrink-0 items-center justify-center rounded-pil bg-accent text-meta font-bold text-primary">{i + 1}</span>
                <div className="min-w-0 max-w-baca">
                  <h3 className="text-formlabel font-semibold">{judul}</h3>
                  <div className="mt-0.5 text-body leading-relaxed">{isi}</div>
                </div>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Pertanyaan umum">
          <dl className="space-y-4">
            {FAQ.map(([t, j]) => (
              <div key={t}>
                <dt className="text-formlabel font-semibold">{t}</dt>
                <dd className="mt-0.5 max-w-baca text-body text-muted-foreground">{j}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
