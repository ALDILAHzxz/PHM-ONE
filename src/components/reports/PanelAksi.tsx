'use client';

import {
  Ban, CircleAlert, EllipsisVertical, Pause, Pencil, Play, Save, Send, ShieldCheck, ShieldQuestion, Undo2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { fmtTanggal } from '@/lib/format';
import { syaratAjukanSelesai } from '@/lib/report/status';
import { galatAlasanBatal, MIN_ALASAN_BATAL } from '@/lib/report/validation';
import type { AksiSah } from '@/lib/services/reports';
import type { NamaAksi } from '@/lib/server/nama-aksi';
import type { ProblemReport } from '@/lib/types';
import { UnggahMedia, useUnggah } from '../media/UnggahMedia';
import { AlasanNonaktif, Button, ButtonLink, IconButton } from '../ui/Button';
import { BarAksiBawah } from '../ui/BarAksiBawah';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { Card, Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';
import { DialogTolak, DialogValidasi } from '../validasi/DialogValidasi';
import { BagianTab } from './TabDetail';

type Lap = Pick<
  ProblemReport,
  | 'id'
  | 'reportNumber'
  | 'jenis'
  | 'status'
  | 'description'
  | 'rootCause'
  | 'actionDescription'
  | 'correctiveAction'
  | 'preventiveAction'
  | 'completionDate'
  | 'waitingReason'
  | 'version'
>;

/** Aksi sesuai role & status (DPR-DET-02). Keputusan boleh/tidak dihitung server. */
export function PanelAksi({ r, aksi, hariIni, fotoAfter, videoAfter, dari }: {
  r: Lap; aksi: AksiSah; hariIni: string; fotoAfter: number; videoAfter: number; dari: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [sibuk, setSibuk] = useState<NamaAksi | null>(null);
  const [dialog, setDialog] = useState<null | 'ajukan' | 'tunggu' | 'validasi' | 'tolak' | 'batal'>(null);
  const [root, setRoot] = useState(r.rootCause ?? '');
  const [tindakan, setTindakan] = useState(r.actionDescription ?? '');
  const [korektif, setKorektif] = useState(r.correctiveAction ?? '');
  const [preventif, setPreventif] = useState(r.preventiveAction ?? '');
  const [tgl, setTgl] = useState(r.completionDate ?? '');
  const [alasan, setAlasan] = useState('');
  // Revisi tahap 2 (4): fokus masuk ke kolom alasan saat dialog batal dibuka,
  // dan kembali ke tombol pemicunya saat ditutup (Esc, Kembali, atau ✕).
  const kolomAlasan = useRef<HTMLTextAreaElement>(null);
  const pemicuBatal = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (dialog === 'batal') kolomAlasan.current?.focus();
  }, [dialog]);
  function bukaBatal(pemicu: HTMLElement | null) {
    pemicuBatal.current = pemicu;
    setAlasan('');
    setDialog('batal');
  }
  function tutupDialog() {
    const kembaliKe = dialog === 'batal' ? pemicuBatal.current : null;
    setDialog(null);
    if (kembaliKe?.isConnected) requestAnimationFrame(() => kembaliKe.focus());
  }
  const unggah = useUnggah(async (media) => {
    const h = await panggilAksi('media.add', { reportId: r.id, media });
    if (h.ok) router.refresh();
    return h.ok ? null : h.error;
  });

  async function jalankan(nama: NamaAksi, isi: object, teks: string) {
    setSibuk(nama);
    // `versi` menolak perubahan bila laporan sudah diubah orang lain sejak halaman ini dimuat.
    const h = await panggilAksi(nama, { id: r.id, versi: r.version ?? 0, ...isi });
    setSibuk(null);
    if (!h.ok) {
      toast(h.error, 'galat');
      if (h.status === 409) router.refresh();
      return false;
    }
    setDialog(null);
    setAlasan('');
    toast(teks);
    router.refresh();
    return true;
  }

  const isi = { rootCause: root, actionDescription: tindakan, correctiveAction: korektif, preventiveAction: preventif, completionDate: tgl };
  const kurang = syaratAjukanSelesai({ jenis: r.jenis, ...isi, fotoAfter }, hariIni);
  const mengunggah = unggah.sibuk;
  const adaAksi = aksi.mulai || aksi.lanjut || aksi.isiPenanganan || aksi.validasi;

  let utama: ReactNode = null;
  if (aksi.mulai)
    utama = (
      <Button full size="lg" icon={Play} loading={sibuk === 'report.start'} loadingText="Memulai…" onClick={() => jalankan('report.start', {}, 'Penanganan dimulai')}>
        Mulai Tangani
      </Button>
    );
  else if (aksi.lanjut)
    utama = (
      <Button full size="lg" icon={Play} loading={sibuk === 'report.resume'} loadingText="Melanjutkan…" onClick={() => jalankan('report.resume', {}, 'Penanganan dilanjutkan')}>
        Lanjutkan Penanganan
      </Button>
    );
  else if (aksi.ajukan)
    utama = (
      <>
        <Button full size="lg" icon={Send} disabled={kurang.length > 0 || Boolean(mengunggah)} aria-describedby="alasan-ajukan" onClick={() => setDialog('ajukan')} data-tour="ajukan">
          Ajukan Selesai
        </Button>
        {(kurang.length > 0 || mengunggah) && (
          <div className="mt-1.5">
            <AlasanNonaktif id="alasan-ajukan">
              {mengunggah ? `Menunggu bukti selesai diunggah (${mengunggah.persen}%)…` : `Lengkapi dulu: ${kurang.map((k) => k.label).join(', ')}.`}
            </AlasanNonaktif>
          </div>
        )}
      </>
    );
  else if (aksi.validasi)
    utama = (
      <div className="grid gap-2 sm:grid-cols-2">
        <Button full size="lg" icon={ShieldCheck} className="sm:order-last" onClick={() => setDialog('validasi')}>
          Validasi Selesai
        </Button>
        <Button full size="lg" variant="danger" icon={Undo2} onClick={() => setDialog('tolak')}>
          Tolak
        </Button>
      </div>
    );

  return (
    <>
      {(adaAksi || aksi.infoMenunggu || aksi.infoDiri || aksi.ubah || aksi.batal) && (
        <BagianTab tab="informasi">
          <Card
            title={aksi.isiPenanganan ? 'Penanganan' : 'Aksi'}
            actions={<MenuLain r={r} aksi={aksi} dari={dari} onBatal={bukaBatal} />}
            className="tanpa-cetak"
          >
            <div className="space-y-4">
              {aksi.infoMenunggu && <Catatan icon={ShieldQuestion} nada="pending">{aksi.infoMenunggu}.</Catatan>}
              {aksi.infoDiri && <Catatan icon={CircleAlert} nada="progress">{aksi.infoDiri}</Catatan>}
              {r.status === 'WAITING' && r.waitingReason && <Catatan icon={Pause}>Menunggu: {r.waitingReason}</Catatan>}
              {aksi.mulai && <p className="text-body text-muted-foreground">Departemen atau nama Anda adalah PIC. Mulai tangani agar pelapor tahu laporan sedang dikerjakan.</p>}

              {/* ALR-09: dulu "Ubah Laporan" hanya ada di menu tiga titik, jadi pelapor tidak menemukannya. */}
              {aksi.ubah && (
                <ButtonLink href={`/reports/${r.id}/edit?from=${encodeURIComponent(dari)}`} variant="outline-primary" icon={Pencil} full={!adaAksi}>
                  Ubah Laporan
                </ButtonLink>
              )}
              {aksi.batalDiAksi && (
                <Button
                  variant="outline-danger"
                  icon={Ban}
                  full={!adaAksi}
                  className={adaAksi ? undefined : '!mt-2'}
                  aria-haspopup="dialog"
                  onClick={(e) => bukaBatal(e.currentTarget)}
                >
                  Batalkan laporan
                </Button>
              )}

              {aksi.isiPenanganan && (
                <>
                  <Field
                    id="rootCause"
                    label="Root cause"
                    contoh="Penyebab utama, bukan gejala. Kurang: “mesin rusak”. Baik: “baut pengikat kendor karena getaran, belum masuk daftar cek harian”."
                    wajib={r.jenis !== 'IMPROVEMENT'} bantuan={r.jenis === 'IMPROVEMENT' ? 'Opsional untuk Improvement.' : 'Penyebab utama, bukan gejalanya.'}>
                    <textarea id="rootCause" rows={3} className="kontrol" value={root} onChange={(e) => setRoot(e.target.value)} />
                  </Field>
                  <Field id="actionDescription" label="Deskripsi tindakan" wajib bantuan="Apa yang dikerjakan sampai masalah selesai.">
                    <textarea id="actionDescription" rows={3} className="kontrol" value={tindakan} onChange={(e) => setTindakan(e.target.value)} />
                  </Field>
                  {/* ALR-02: satu masalah bisa punya kedua tindakan. Keduanya opsional supaya laporan lama tetap bisa diajukan. */}
                  <Field
                    id="correctiveAction"
                    label="Tindakan korektif"
                    bantuan="Yang dilakukan untuk menghentikan masalah yang sudah terjadi."
                    contoh="Contoh: dies diganti dengan spare, part NG disortir ulang sebelum dikirim."
                  >
                    <textarea id="correctiveAction" rows={2} className="kontrol" value={korektif} onChange={(e) => setKorektif(e.target.value)} />
                  </Field>
                  <Field
                    id="preventiveAction"
                    label="Tindakan preventif"
                    bantuan="Yang dilakukan supaya masalah yang sama tidak terulang."
                    contoh="Contoh: pengecekan baut masuk daftar cek harian, standar setting mesin diperbarui."
                  >
                    <textarea id="preventiveAction" rows={2} className="kontrol" value={preventif} onChange={(e) => setPreventif(e.target.value)} />
                  </Field>
                  <Field id="completionDate" label="Tanggal selesai" wajib galat={tgl > hariIni ? 'Tanggal selesai tidak boleh melewati hari ini.' : undefined}>
                    <input id="completionDate" type="date" max={hariIni} className="kontrol" value={tgl} onChange={(e) => setTgl(e.target.value)} />
                  </Field>
                  <UnggahMedia kind="FOTO_AFTER" unggah={unggah} wajib sudahAda={fotoAfter} sembunyikanSelesai />
                  {fotoAfter > 0 && <p className="text-meta text-muted-foreground">{fotoAfter} Foto After tersimpan, lihat di bagian Bukti.</p>}
                  <UnggahMedia kind="VIDEO_AFTER" unggah={unggah} sudahAda={videoAfter} sembunyikanSelesai />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline-primary" icon={Save} loading={sibuk === 'report.saveHandling'} loadingText="Menyimpan…" onClick={() => jalankan('report.saveHandling', isi, 'Isian penanganan disimpan')}>
                      Simpan Isian
                    </Button>
                    {aksi.tunggu && (
                      <Button variant="secondary" icon={Pause} onClick={() => setDialog('tunggu')}>
                        Tandai Menunggu
                      </Button>
                    )}
                  </div>
                </>
              )}
              {utama && <div className="hidden desktop:block">{utama}</div>}
            </div>
          </Card>
        </BagianTab>
      )}

      {utama && <BarAksiBawah testId="aksi-bawah">{utama}</BarAksiBawah>}

      <DialogKonfirmasi
        open={dialog === 'ajukan'}
        onClose={() => setDialog(null)}
        title={`Ajukan ${r.reportNumber} sebagai selesai?`}
        aksi={
          <Button icon={Send} loading={sibuk === 'report.submit'} loadingText="Mengajukan…" onClick={() => jalankan('report.submit', isi, 'Diajukan, menunggu validasi')}>
            Ajukan Selesai
          </Button>
        }
      >
        <dl className="space-y-3">
          {root && (
            <div>
              <dt className="text-meta text-muted-foreground">Root cause</dt>
              <dd>{root}</dd>
            </div>
          )}
          <div>
            <dt className="text-meta text-muted-foreground">Tindakan</dt>
            <dd>{tindakan}</dd>
          </div>
          {(korektif || preventif) && (
            <div>
              <dt className="text-meta text-muted-foreground">Korektif · Preventif</dt>
              <dd>
                {korektif || '–'}
                <span className="block text-muted-foreground">{preventif || 'Tindakan preventif belum diisi.'}</span>
              </dd>
            </div>
          )}
          <div>
            <dt className="text-meta text-muted-foreground">Tanggal selesai · Foto After</dt>
            <dd>
              {tgl && fmtTanggal(tgl)} · {fotoAfter} foto
            </dd>
          </div>
        </dl>
        <p className="mt-4 font-semibold">Setelah diajukan, laporan dikunci sampai {aksi.validator} memvalidasi.</p>
      </DialogKonfirmasi>

      <DialogKonfirmasi
        open={dialog === 'tunggu'}
        onClose={() => setDialog(null)}
        title="Tandai menunggu?"
        aksi={
          <Button
            icon={Pause}
            disabled={alasan.trim().length < 3}
            loading={sibuk === 'report.wait'}
            loadingText="Menyimpan…"
            onClick={() => jalankan('report.wait', { waitingReason: alasan }, 'Ditandai menunggu')}
          >
            Tandai Menunggu
          </Button>
        }
      >
        <Field id="waitingReason" label="Menunggu apa?" wajib bantuan="Contoh: part pengganti dari pemasok, jadwal teknisi luar.">
          <textarea id="waitingReason" rows={3} className="kontrol" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
        </Field>
      </DialogKonfirmasi>

      <DialogKonfirmasi
        open={dialog === 'batal'}
        onClose={tutupDialog}
        title={
          <>
            Batalkan laporan?
            <span className="mt-0.5 block font-mono text-meta font-semibold text-muted-foreground">{r.reportNumber}</span>
          </>
        }
        aksi={
          <Button
            variant="danger"
            icon={Ban}
            disabled={galatAlasanBatal(alasan) !== null}
            loading={sibuk === 'report.cancel'}
            loadingText="Membatalkan…"
            onClick={async () => {
              if (await jalankan('report.cancel', { alasan: alasan.trim() }, 'Laporan dibatalkan')) {
                const kembaliKe = pemicuBatal.current;
                if (kembaliKe?.isConnected) requestAnimationFrame(() => kembaliKe.focus());
              }
            }}
          >
            Ya, batalkan laporan
          </Button>
        }
      >
        <p className="mb-3">{r.description}</p>
        <Field
          id="alasanBatal"
          label="Alasan pembatalan"
          wajib
          bantuan={`Minimal ${MIN_ALASAN_BATAL} karakter. Alasan tampil di laporan dan riwayatnya.`}
        >
          <textarea
            ref={kolomAlasan}
            id="alasanBatal"
            rows={3}
            className="kontrol"
            required
            aria-describedby="alasanBatal-ket"
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
          />
        </Field>
      </DialogKonfirmasi>

      <DialogValidasi open={dialog === 'validasi'} onClose={() => setDialog(null)} r={r} />
      <DialogTolak open={dialog === 'tolak'} onClose={() => setDialog(null)} r={r} />
    </>
  );
}

function MenuLain({ r, aksi, dari, onBatal }: { r: Lap; aksi: AksiSah; dari: string; onBatal: (pemicu: HTMLElement | null) => void }) {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!buka) return;
    const luar = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setBuka(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setBuka(false);
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', luar);
      document.removeEventListener('keydown', esc);
    };
  }, [buka]);
  // Bila tombol "Batalkan laporan" sudah ada di kotak Aksi, menu ini tidak mengulanginya.
  const batalDiMenu = aksi.batal && !aksi.batalDiAksi;
  if (!aksi.ubah && !batalDiMenu) return null;
  const kelas = 'flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-formlabel font-medium hover:bg-accent';
  return (
    <div ref={ref} className="relative">
      <IconButton icon={EllipsisVertical} label="Aksi lainnya" aria-expanded={buka} aria-controls={id} onClick={() => setBuka((b) => !b)} />
      {buka && (
        <div id={id} className="absolute right-0 top-full z-nav mt-1 w-56 overflow-hidden rounded-kartu border border-border bg-card py-1 shadow-pop">
          {aksi.ubah && (
            <Link href={`/reports/${r.id}/edit?from=${encodeURIComponent(dari)}`} className={kelas}>
              <Pencil className="size-[18px]" aria-hidden /> Ubah Laporan
            </Link>
          )}
          {batalDiMenu && (
            <button
              type="button"
              className={`${kelas} text-brand-strong`}
              onClick={() => {
                setBuka(false);
                onBatal(ref.current?.querySelector<HTMLElement>('button[aria-controls]') ?? null);
              }}
            >
              <Ban className="size-[18px]" aria-hidden /> Batalkan Laporan
            </button>
          )}
        </div>
      )}
    </div>
  );
}

