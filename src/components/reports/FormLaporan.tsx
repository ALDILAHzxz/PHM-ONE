'use client';

import { Check, ChevronDown, CircleAlert, CircleCheck, FilePlus2, History, Lock, Pencil, Save, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { panggilAksi } from '@/lib/client/api';
import { DAMPAK_LABEL, DAMPAKS, JENIS_LABEL, KATEGORI_LAINNYA, PRIORITIES, SHIFT_LABEL, SHIFTS, SLA_HARI_KERJA } from '@/lib/constants';
import { useDraf } from '@/lib/client/draf';
import { fmtJam, fmtTanggal, fmtTanggalPendek, hm, ymd } from '@/lib/format';
import { aturanSimpan, deskripsiKurangJelas, PESAN_DESKRIPSI_KURANG_JELAS, type AturanGagal } from '@/lib/report/aturan-form';
import { targetDariPriority } from '@/lib/report/status';
import { kalimatKurang, kolomKurang, skemaLaporanBaru, skemaLaporanUbah, type FormLaporan as Isi } from '@/lib/report/validation';
import type { Opsi } from '@/lib/data/repositories/master';
import type { Dampak, Priority, Shift } from '@/lib/types';
import { UnggahMedia, useUnggah } from '../media/UnggahMedia';
import { ChipTerkunci, PriorityBadge } from '../ui/Badge';
import { TandaPrioritas } from '../ui/PriorityBadge';
import { BarAksiBawah } from '../ui/BarAksiBawah';
import { AlasanNonaktif, Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { BantuanKontekstual, Field } from '../ui/Field';
import { Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

export interface DataForm {
  departemen: { id: string; name: string };
  /** Identitas pelapor dari sesi (FRM-02); form tidak memintanya lagi. */
  pelapor: { nama: string; nik: string; peran: string };
  section: Opsi[];
  lokasi: Opsi[];
  mesin: Opsi[];
  kategori: Opsi[];
  departemenPic: Opsi[];
  pic: Opsi[];
  /** Anggota tim untuk "lapor atas nama"; null bila pengguna tidak berhak. */
  anggota?: Opsi[] | null;
}

export interface AwalForm extends Partial<Isi> {
  id?: string;
  /** `version` laporan saat form dibuka; hanya dipakai mode ubah. */
  versi?: number;
}

export function isiAwal(awal: AwalForm = {}): Isi {
  const kini = new Date();
  return {
    tanggal: ymd(kini), jam: hm(kini), section: '', locationId: null, machineId: '', categoryId: '', categoryNote: '', dampak: [], description: '', priority: '',
    jenis: 'MASALAH', dueDate: '', picDepartmentIds: [], picUserIds: [], temporaryAction: '', reportedForId: null, jarwoId: null,
    shift: '', partNumber: '', customerImpact: '', ngQty: '', downtimeMin: '', lineStopped: false, ...awal,
  };
}

/**
 * Revisi tahap 2, no. 6: target dianggap "diubah manual" bila berbeda dari
 * hasil hitung otomatis priority-nya. Dipakai untuk laporan yang dibuka di
 * Ubah Laporan dan untuk draf yang dilanjutkan, karena keduanya tidak
 * menyimpan penanda manual (asumsi, dicatat di changelog).
 */
export function targetTampakManual(isi: Pick<Isi, 'tanggal' | 'priority' | 'dueDate'>, hariIni: string): boolean {
  if (!isi.priority || !isi.dueDate) return false;
  return isi.dueDate !== targetDariPriority(isi.tanggal || hariIni, isi.priority);
}

const BAGIAN = ['Informasi Dasar', 'Detail Masalah', 'Penanganan & PIC', 'Bukti Foto/Video', 'Periksa & Simpan'];
/** Bagian tempat tiap kolom wajib berada. */
const LETAK: Record<string, number> = {
  tanggal: 0, jam: 0, machineId: 0, locationId: 0, shift: 0, partNumber: 0, customerImpact: 0,
  description: 1, priority: 1, jenis: 1, categoryId: 1, categoryNote: 1, ngQty: 1, downtimeMin: 1,
  dueDate: 2, picDepartmentIds: 2, picUserIds: 2, media: 3,
};

/** New Problem & Ubah laporan (DPR-FORM-01, 03, 05). Skema zod sama dengan server. */
export function FormLaporan({ data, awal, mode = 'baru', kembali, kunciDraf, fotoBeforeTersimpan = 0 }: {
  data: DataForm; awal?: AwalForm; mode?: 'baru' | 'ubah'; kembali?: string; kunciDraf?: string;
  /** Mode ubah: jumlah Foto Before yang sudah tersimpan (foto diubah dari halaman detail). */
  fotoBeforeTersimpan?: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState<Isi>(() => isiAwal(awal));
  const [buka, setBuka] = useState([true, true, true, true, true]);
  const [sentuh, setSentuh] = useState<Record<string, boolean>>({});
  const [galatServer, setGalatServer] = useState<Record<string, string>>({});
  const [simpan, setSimpan] = useState(false);
  const unggah = useUnggah();
  const [atasNama, setAtasNama] = useState(Boolean(awal?.reportedForId));
  const draf = useDraf(kunciDraf, v, Object.keys(sentuh).length > 0);
  // FRM-02: data yang sudah diketahui dari akun tampil ringkas; "Ubah" membukanya.
  const [bukaDasar, setBukaDasar] = useState(false);
  // FRM-01: batas atas tanggal kejadian. Dihitung sekali saat form dibuka;
  // server tetap memeriksa ulang dengan jamnya sendiri saat menyimpan.
  const [hariIni] = useState(() => ymd(new Date()));
  // Revisi 6: target yang diubah sendiri tidak ditimpa saat priority diganti.
  const [targetManual, setTargetManual] = useState(() => mode === 'ubah' && targetTampakManual(isiAwal(awal), ymd(new Date())));
  /** Usulan target baru yang menunggu jawaban Ya/Tidak. */
  const [tawarTarget, setTawarTarget] = useState<string | null>(null);
  // Revisi 8: peringatan deskripsi dinilai ±300 ms setelah berhenti mengetik,
  // supaya tidak berkedip di tiap ketukan. Hanya peringatan; Simpan tetap aktif.
  const [deskripsiTunda, setDeskripsiTunda] = useState(v.description);
  useEffect(() => {
    const t = setTimeout(() => setDeskripsiTunda(v.description), 300);
    return () => clearTimeout(t);
  }, [v.description]);
  const deskripsiLemah = deskripsiKurangJelas(deskripsiTunda);

  const set = <K extends keyof Isi>(k: K, nilai: Isi[K]) => {
    setV((x) => ({ ...x, [k]: nilai }));
    setSentuh((s) => (s[k] ? s : { ...s, [k]: true }));
    setGalatServer((g) => (g[k] ? { ...g, [k]: '' } : g));
  };

  /**
   * ALR-04: memilih priority mengisi Target selesai dari SLA. Revisi 6: bila
   * target sudah diubah sendiri, target dipertahankan dan pengguna ditanya
   * "Sesuaikan target ke …?". "Tidak" membiarkannya; pertanyaan muncul lagi
   * pada penggantian priority berikutnya.
   */
  const pilihPriority = (p: Priority) => {
    const baru = targetDariPriority(v.tanggal || hariIni, p);
    const tahan = targetManual && Boolean(v.dueDate);
    setV((x) => ({ ...x, priority: p, dueDate: tahan ? x.dueDate : baru }));
    setTawarTarget(tahan && baru !== v.dueDate ? baru : null);
    setSentuh((s) => ({ ...s, priority: true }));
    setGalatServer((g) => (g.priority || g.dueDate ? { ...g, priority: '', dueDate: '' } : g));
  };
  const jawabTarget = (ya: boolean) => {
    if (ya && tawarTarget) {
      set('dueDate', tawarTarget);
      setTargetManual(false);
    }
    setTawarTarget(null);
  };

  const kirim = useMemo(
    () => (mode === 'baru' ? { ...v, media: unggah.media } : { ...v, id: awal?.id ?? '', versi: awal?.versi ?? 0 }),
    [v, unggah.media, mode, awal?.id, awal?.versi],
  );
  const kurang = useMemo(() => kolomKurang(mode === 'baru' ? skemaLaporanBaru : skemaLaporanUbah, kirim), [kirim, mode]);
  const galat = (f: string): string | undefined => galatServer[f] || (sentuh[f] ? kurang.find((k) => k.field === f)?.pesan : undefined) || undefined;

  /**
   * Revisi 9: aturan yang dulu baru ketahuan saat Simpan ikut dinilai di
   * ringkasan, memakai validator yang sama dengan pemeriksaan simpan. "Sekarang"
   * = jam perangkat (WIB lewat `isoWib`), dinilai ulang saat isian berubah dan
   * tiap 30 detik. Baru dinilai setelah terpasang, supaya HTML server dan klien
   * sama (tanpa hydration mismatch).
   */
  const [detak, setDetak] = useState(0);
  useEffect(() => {
    setDetak(1);
    const t = setInterval(() => setDetak((d) => d + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const jumlahFotoBefore = mode === 'baru' ? unggah.media.filter((m) => m.kind === 'FOTO_BEFORE').length : fotoBeforeTersimpan;
  const aturan = useMemo<AturanGagal[]>(
    () => (detak === 0 ? [] : aturanSimpan({ tanggal: v.tanggal, jam: v.jam, priority: v.priority, jumlahFotoBefore }, Date.now())),
    [detak, v.tanggal, v.jam, v.priority, jumlahFotoBefore],
  );
  const aturanJam = aturan.find((a) => a.field === 'jam');
  const lengkapSendiri = (b: number) =>
    !kurang.some((k) => (LETAK[k.field] ?? 4) === b) && !aturan.some((a) => LETAK[a.field] === b) && (b !== 3 || !unggah.sibuk);
  /** "Periksa & Simpan" (bagian 5) baru dicentang bila SELURUH bagian lengkap. */
  const lengkap = (b: number) => (b === 4 ? [0, 1, 2, 3, 4].every(lengkapSendiri) : lengkapSendiri(b));
  /**
   * Centang = bagian sudah DIISI dan sah. "Bukti Foto/Video" opsional (kecuali
   * CRITICAL), jadi saat kosong ia tidak kurang apa-apa — tetapi juga belum
   * diisi: nomornya tetap tampil, bukan centang. Kesiapan simpan (nomor 5)
   * tetap memakai `lengkap`, sehingga bukti kosong tidak menghalangi simpan.
   */
  const centang = (b: number) => lengkap(b) && (b !== 3 || (mode === 'baru' && unggah.media.length > 0));

  const mesin = useMemo(() => data.mesin.filter((m) => !v.locationId || m.induk === v.locationId), [data.mesin, v.locationId]);
  const pic = useMemo(() => data.pic.filter((p) => p.induk && v.picDepartmentIds.includes(p.induk)), [data.pic, v.picDepartmentIds]);
  const nama = (arr: Opsi[], id: string | null) => arr.find((o) => o.value === id)?.label ?? '';
  const namaBanyak = (arr: Opsi[], ids: string[]) => ids.map((i) => nama(arr, i)).join(', ');

  function gulirKe(field: string) {
    const b = LETAK[field] ?? 0;
    setBuka((x) => x.map((y, i) => (i === b ? true : y)));
    setSentuh((s) => ({ ...s, [field]: true }));
    requestAnimationFrame(() => {
      const el = document.getElementById(field === 'media' ? 'f-FOTO_BEFORE' : `f-${field}`);
      el?.scrollIntoView({ block: 'center' });
      el?.querySelector<HTMLElement>('input,select,textarea,button')?.focus({ preventScroll: true });
    });
  }

  async function submit() {
    setSimpan(true);
    const h = await panggilAksi<{ id: string; reportNumber: string } | null>(mode === 'baru' ? 'report.create' : 'report.update', kirim);
    if (!h.ok) {
      setSimpan(false);
      setGalatServer(h.fields ?? {});
      toast(h.error, 'galat');
      const f = Object.keys(h.fields ?? {})[0];
      if (f) gulirKe(f);
      return;
    }
    draf.hapus();
    if (mode === 'baru' && h.data) {
      toast(`${h.data.reportNumber} berhasil dibuat`);
      router.push(`/reports/${h.data.id}`);
    } else {
      toast('Perubahan disimpan');
      router.push(kembali ?? `/reports/${awal?.id}`);
    }
    router.refresh();
  }

  const butuhNama = atasNama && !v.reportedForId;
  const nonaktif = kurang.length > 0 || Boolean(unggah.sibuk) || butuhNama;
  const alasan = unggah.sibuk
    ? `Menunggu ${unggah.sibuk.video ? 'video' : 'foto'} selesai diunggah (${unggah.sibuk.persen}%)…`
    : kurang.length
      ? kalimatKurang(kurang)
      : butuhNama
        ? 'Pilih nama anggota tim, atau pilih "Saya".'
        : null;

  /**
   * FRM-04: di bar bawah HP alasannya dipangkas satu baris. Teks lengkapnya
   * tetap ada di bagian "Periksa & Simpan" dan di `title`, jadi tidak ada
   * keterangan yang hilang — yang hilang hanya tinggi bar yang dulu memakan
   * sepertiga layar.
   */
  const tombolSimpan = (ringkas = false) => (
    <>
      <Button size="lg" full icon={Save} loading={simpan} loadingText="Menyimpan…" disabled={nonaktif} aria-describedby={alasan && !ringkas ? 'alasan-simpan' : undefined} onClick={submit}>
        {mode === 'baru' ? 'Simpan Problem Report' : 'Simpan Perubahan'}
      </Button>
      {alasan && (
        <div className="mt-1.5" aria-live="polite">
          <AlasanNonaktif
            id={ringkas ? undefined : 'alasan-simpan'}
            satuBaris={ringkas}
            judul={ringkas ? alasan : undefined}
            onClick={kurang.length && !unggah.sibuk ? () => gulirKe(kurang[0].field) : undefined}
          >
            {alasan}
          </AlasanNonaktif>
        </div>
      )}
    </>
  );

  const ringkasan: [string, ReactNode][] = [
    ['Waktu', v.tanggal && `${fmtTanggal(v.tanggal)}, ${v.jam.replace(':', '.')}`],
    ['Department', data.departemen.name],
    ['Atas laporan', data.anggota ? nama(data.anggota, v.reportedForId) : ''],
    ['Line / Area', nama(data.lokasi, v.locationId)],
    ['Mesin', nama(data.mesin, v.machineId)],
    ['Kategori', [nama(data.kategori, v.categoryId), v.categoryNote?.trim()].filter(Boolean).join(' · ')],
    ['Shift', v.shift ? SHIFT_LABEL[v.shift as Shift] : ''],
    ['Part number', v.partNumber],
    ['Customer terdampak', v.customerImpact],
    ['NG / Downtime', [v.ngQty !== '' && v.ngQty !== undefined ? `${v.ngQty} pcs NG` : '', v.downtimeMin !== '' && v.downtimeMin !== undefined ? `${v.downtimeMin} menit berhenti` : ''].filter(Boolean).join(' · ')],
    ['Lini berhenti', v.lineStopped ? 'Ya' : ''],
    ['Dampak', v.dampak.map((d) => DAMPAK_LABEL[d]).join(', ')],
    ['Deskripsi', v.description],
    ['Priority', v.priority && <PriorityBadge priority={v.priority} />],
    ['Jenis', JENIS_LABEL[v.jenis]],
    ['Target selesai', v.dueDate && fmtTanggal(v.dueDate)],
    ['PIC', [namaBanyak(data.departemenPic, v.picDepartmentIds), namaBanyak(data.pic, v.picUserIds)].filter(Boolean).join(' · ')],
    ['Bukti', mode === 'baru' ? `${unggah.media.length} berkas` : ''],
  ];

  const bagian = (i: number, isi: ReactNode) => (
    <section key={i} className="kartu p-0 desktop:p-0" aria-labelledby={`bagian-${i}`} data-tour={i === 0 ? 'form-wajib' : undefined}>
      <h2 id={`bagian-${i}`} className="text-h3 font-semibold">
        <button
          type="button"
          aria-expanded={buka[i]}
          onClick={() => setBuka((x) => x.map((y, j) => (j === i ? !y : y)))}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left desktop:pointer-events-none desktop:px-5"
        >
          <span
            className={cn(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-pil text-meta font-bold',
              centang(i) ? 'bg-status-completed-soft text-status-completed-strong' : 'bg-accent text-primary',
            )}
          >
            {centang(i) ? <Check className="size-[18px]" aria-label="Lengkap" /> : i + 1}
          </span>
          <span className="flex-1">{BAGIAN[i]}</span>
          <ChevronDown className={cn('size-5 transition-transform desktop:hidden', buka[i] && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      <div className={cn('border-t border-border px-4 pb-5 pt-4 desktop:block desktop:px-5', !buka[i] && 'hidden')}>{isi}</div>
    </section>
  );

  return (
    <div className="grid items-start gap-6 desktop:grid-cols-[minmax(0,45rem)_minmax(16rem,1fr)]">
      <div className="space-y-4">
        {draf.tawaran && (
          <div role="region" aria-label="Draf tersimpan" className="kartu flex flex-wrap items-center justify-between gap-3 border-primary bg-accent">
            <p className="text-body font-semibold">Lanjutkan draf terakhir ({waktuDraf(draf.tawaran.waktu)})?</p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                icon={History}
                onClick={() => {
                  const isi = draf.tawaran!.isi;
                  const pulih = { ...isiAwal(awal), ...isi };
                  setV(pulih);
                  setTargetManual(targetTampakManual(pulih, hariIni));
                  setTawarTarget(null);
                  setAtasNama(Boolean(isi.reportedForId));
                  setSentuh({ draf: true });
                  draf.tutupTawaran();
                }}
              >
                Lanjutkan
              </Button>
              <Button size="sm" variant="secondary" icon={FilePlus2} onClick={draf.hapus}>
                Mulai baru
              </Button>
            </div>
          </div>
        )}
        {bagian(
          0,
          <div className="grid gap-4 sm:grid-cols-2">
            {data.anggota && mode === 'baru' && (
              <fieldset className="sm:col-span-2" data-tour="lapor-atas-nama" id="f-dilaporkan">
                <legend className="mb-1.5 text-formlabel font-semibold">Dilaporkan oleh</legend>
                <div className="flex flex-wrap gap-2">
                  <Pil
                    on={!atasNama}
                    onClick={() => {
                      setAtasNama(false);
                      set('reportedForId', null);
                    }}
                  >
                    Saya sendiri
                  </Pil>
                  <Pil on={atasNama} onClick={() => setAtasNama(true)}>
                    Anggota tim
                  </Pil>
                </div>
                {atasNama && (
                  <Field
                    id="reportedForId"
                    label="Nama anggota tim"
                    wajib
                    className="mt-3"
                    galat={galat('reportedForId')}
                    bantuan={data.anggota.length ? 'Anggota aktif di departemen Anda. Ia akan diberi tahu bahwa laporannya sudah dicatat.' : 'Belum ada anggota aktif lain di departemen Anda.'}
                  >
                    <Combobox id="reportedForId" options={data.anggota} value={v.reportedForId ?? ''} placeholder="Cari nama…" onChange={(x) => set('reportedForId', x || null)} />
                  </Field>
                )}
              </fieldset>
            )}
            <DataDasar
              pelapor={data.pelapor}
              departemen={data.departemen.name}
              section={v.section ?? ''}
              buka={bukaDasar}
              onToggle={() => setBukaDasar((b) => !b)}
            >
              <Field id="section" label="Section" bantuan="Terisi dari profil Anda. Ubah bila masalahnya terjadi di section lain.">
                <select id="section" className="kontrol" value={v.section ?? ''} onChange={(e) => set('section', e.target.value)}>
                  <option value="">Pilih section…</option>
                  {data.section.map((s) => (
                    <option key={s.value} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
            </DataDasar>
            <Field id="tanggal" label="Tanggal" wajib galat={galat('tanggal')} bantuan="Kapan masalahnya terjadi. Tidak bisa diisi tanggal yang belum tiba.">
              <input id="tanggal" type="date" max={hariIni} className="kontrol" aria-invalid={Boolean(galat('tanggal')) || undefined} value={v.tanggal} onChange={(e) => set('tanggal', e.target.value)} />
            </Field>
            <Field id="jam" label="Jam" wajib galat={galat('jam') || (aturanJam && `${aturanJam.pesan}.`)}>
              <input
                id="jam"
                type="time"
                className="kontrol"
                aria-invalid={Boolean(galat('jam') || aturanJam) || undefined}
                aria-describedby={galat('jam') || aturanJam ? 'jam-ket' : undefined}
                value={v.jam}
                onChange={(e) => set('jam', e.target.value)}
              />
            </Field>
            <Field id="shift" label="Shift" bantuan="Shift saat masalah terjadi.">
              <select id="shift" className="kontrol" value={v.shift ?? ''} onChange={(e) => set('shift', e.target.value as Isi['shift'])}>
                <option value="">Tidak dicatat</option>
                {SHIFTS.map((x) => (
                  <option key={x} value={x}>
                    {SHIFT_LABEL[x]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="locationId" label="Line / Area" galat={galat('locationId')}>
              <Combobox
                id="locationId"
                options={data.lokasi}
                value={v.locationId ?? ''}
                placeholder="Cari line atau area…"
                onChange={(x) => {
                  set('locationId', x || null);
                  if (x && v.machineId && data.mesin.find((m) => m.value === v.machineId)?.induk !== x) set('machineId', '');
                }}
              />
            </Field>
            <Field id="machineId" label="Mesin / Equipment" wajib galat={galat('machineId')} bantuan={v.locationId ? 'Hanya mesin di Line/Area terpilih.' : undefined}>
              <Combobox
                id="machineId"
                options={mesin}
                value={v.machineId}
                invalid={Boolean(galat('machineId'))}
                placeholder="Cari mesin…"
                onChange={(x) => {
                  set('machineId', x);
                  const area = data.mesin.find((m) => m.value === x)?.induk;
                  if (area && !v.locationId) set('locationId', area);
                }}
              />
            </Field>
            <Field id="partNumber" label="Part number / nama item" bantuan="Opsional. Nomor part yang terdampak.">
              <input id="partNumber" className="kontrol" value={v.partNumber ?? ''} onChange={(e) => set('partNumber', e.target.value)} />
            </Field>
            <Field id="customerImpact" label="Customer terdampak" bantuan="Opsional. Isi bila kiriman ke pelanggan ikut terpengaruh.">
              <input id="customerImpact" className="kontrol" value={v.customerImpact ?? ''} onChange={(e) => set('customerImpact', e.target.value)} />
            </Field>
          </div>,
        )}

        {bagian(
          1,
          <div className="space-y-4">
            <Field
              id="categoryId"
              label="Kategori penyebab"
              wajib
              galat={galat('categoryId')}
              bantuan="Dipakai Pareto penyebab di MPR dan Analysis. Pilih yang paling mendekati; bila tidak ada, pilih Lainnya lalu jelaskan."
            >
              <Combobox
                id="categoryId"
                options={data.kategori}
                value={v.categoryId ?? ''}
                invalid={Boolean(galat('categoryId'))}
                placeholder="Cari kategori…"
                onChange={(x) => set('categoryId', x)}
              />
            </Field>
            {v.categoryId === KATEGORI_LAINNYA && (
              <Field id="categoryNote" label="Keterangan kategori" wajib galat={galat('categoryNote')} bantuan="Sebut penyebabnya singkat, agar kategori baru bisa disusulkan ke Admin.">
                <input
                  id="categoryNote"
                  className="kontrol"
                  aria-invalid={Boolean(galat('categoryNote')) || undefined}
                  value={v.categoryNote ?? ''}
                  onChange={(e) => set('categoryNote', e.target.value)}
                />
              </Field>
            )}
            <fieldset>
              <LegendaBantuan label="Dampak">Boleh lebih dari satu. Quality: part cacat. Cost: boros biaya. Delivery: kiriman terlambat. Productivity: lini melambat. Safety: membahayakan orang. Lingkungan: limbah atau kebocoran.</LegendaBantuan>
              <div className="flex flex-wrap gap-2">
                {DAMPAKS.map((d: Dampak) => (
                  <Pil key={d} on={v.dampak.includes(d)} onClick={() => set('dampak', v.dampak.includes(d) ? v.dampak.filter((x) => x !== d) : [...v.dampak, d])}>
                    {DAMPAK_LABEL[d]}
                  </Pil>
                ))}
              </div>
            </fieldset>
            <Field
              id="description"
              label="Deskripsi"
              wajib
              galat={galat('description')}
              bantuan={`Apa yang terjadi, di mana, sejak kapan. Minimal 10 karakter${v.description.trim().length ? ` (${v.description.trim().length})` : ''}.`}
            >
              <textarea
                id="description"
                rows={4}
                className="kontrol min-h-28"
                aria-invalid={Boolean(galat('description')) || undefined}
                aria-describedby={['description-ket', deskripsiLemah && 'description-peringatan'].filter(Boolean).join(' ')}
                value={v.description}
                onChange={(e) => set('description', e.target.value)}
                onBlur={() => v.description && setSentuh((s) => ({ ...s, description: true }))}
              />
              <div role="status" aria-live="polite" data-testid="peringatan-deskripsi">
                {deskripsiLemah && (
                  <div id="description-peringatan" className="mt-2">
                    <Catatan icon={TriangleAlert} nada="progress">
                      {PESAN_DESKRIPSI_KURANG_JELAS}
                    </Catatan>
                  </div>
                )}
              </div>
            </Field>
            <fieldset id="f-priority">
              <LegendaBantuan label="Priority" wajib>
                CRITICAL: lini berhenti, risiko keselamatan, atau cacat sampai pelanggan. HIGH: mengganggu target hari ini. MEDIUM: bisa dijadwalkan. LOW: tidak mendesak.
              </LegendaBantuan>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => (
                  <Pil key={p} on={v.priority === p} onClick={() => pilihPriority(p)}>
                    <TandaPrioritas priority={p} />
                    {p}
                  </Pil>
                ))}
              </div>
              {v.priority && (
                <p className="mt-1 text-meta text-muted-foreground">
                  {v.priority === 'CRITICAL' && 'CRITICAL wajib disertai minimal 1 Foto Before. '}
                  {targetManual
                    ? 'Target selesai sudah diubah sendiri, jadi tidak ikut berubah otomatis.'
                    : `Target selesai terisi otomatis ${SLA_HARI_KERJA[v.priority]} hari kerja (aturan demo, masih bisa diubah).`}
                </p>
              )}
              <div role="status" aria-live="polite" data-testid="tawar-target">
                {tawarTarget && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-kontrol border border-border bg-accent px-3 py-2">
                    <p className="min-w-0 flex-1 text-meta">
                      <span className="font-semibold">Sesuaikan target ke {fmtTanggal(tawarTarget)}?</span>{' '}
                      <span className="text-muted-foreground">Target sekarang {fmtTanggal(v.dueDate)}, diisi sendiri.</span>
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => jawabTarget(true)}>
                        Ya
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => jawabTarget(false)}>
                        Tidak
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
            <fieldset id="f-jenis">
              <LegendaBantuan label="Jenis Laporan" wajib>
                Masalah: ada yang tidak sesuai standar, contoh burr melebihi batas. Improvement: ide perbaikan, contoh membuat tutup chip.
              </LegendaBantuan>
              <div className="flex flex-wrap gap-2">
                {(['MASALAH', 'IMPROVEMENT'] as const).map((j) => (
                  <Pil key={j} on={v.jenis === j} onClick={() => set('jenis', j)}>
                    {JENIS_LABEL[j]}
                  </Pil>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <LegendaBantuan label="Akibat di lini">
                Angka yang biasa ditanyakan saat rapat pagi. Semuanya opsional: kosongkan bila belum terhitung, jangan diisi nol asal.
              </LegendaBantuan>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="ngQty" label="NG (pcs)" galat={galat('ngQty')}>
                  <input
                    id="ngQty"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="kontrol"
                    aria-invalid={Boolean(galat('ngQty')) || undefined}
                    value={v.ngQty ?? ''}
                    onChange={(e) => set('ngQty', e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </Field>
                <Field id="downtimeMin" label="Downtime (menit)" galat={galat('downtimeMin')}>
                  <input
                    id="downtimeMin"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    className="kontrol"
                    aria-invalid={Boolean(galat('downtimeMin')) || undefined}
                    value={v.downtimeMin ?? ''}
                    onChange={(e) => set('downtimeMin', e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </Field>
              </div>
              <div className="mt-3">
                <Pil on={Boolean(v.lineStopped)} onClick={() => set('lineStopped', !v.lineStopped)}>
                  Lini sempat berhenti
                </Pil>
              </div>
            </fieldset>
          </div>,
        )}

        {bagian(
          2,
          <div className="space-y-4">
            <Field
              id="dueDate"
              label="Target selesai"
              wajib
              galat={galat('dueDate')}
              className="sm:max-w-xs"
              bantuan="Terisi otomatis dari priority (aturan demo). Boleh diubah; tanggal ke depan memang wajar di sini."
            >
              <input
                id="dueDate"
                type="date"
                className="kontrol"
                min={v.tanggal}
                aria-invalid={Boolean(galat('dueDate')) || undefined}
                value={v.dueDate}
                onChange={(e) => {
                  set('dueDate', e.target.value);
                  setTargetManual(true);
                  setTawarTarget(null);
                }}
              />
            </Field>
            <Field id="picDepartmentIds" label="PIC Department" wajib galat={galat('picDepartmentIds')} bantuan="Departemen yang harus menangani. Boleh lebih dari satu.">
              <Combobox
                id="picDepartmentIds"
                multi
                options={data.departemenPic}
                value={v.picDepartmentIds}
                placeholder="Cari departemen…"
                onChange={(x) => {
                  set('picDepartmentIds', x);
                  set('picUserIds', v.picUserIds.filter((id) => x.includes(data.pic.find((p) => p.value === id)?.induk ?? '')));
                }}
              />
            </Field>
            <Field id="picUserIds" label="Nama PIC" galat={galat('picUserIds')} bantuan={v.picDepartmentIds.length ? 'Opsional. Hanya anggota PIC Department.' : 'Pilih PIC Department dulu.'}>
              <Combobox id="picUserIds" multi options={pic} value={v.picUserIds} disabled={!v.picDepartmentIds.length} placeholder="Cari nama…" onChange={(x) => set('picUserIds', x)} />
            </Field>
            <Field id="temporaryAction" label="Tindakan sementara" bantuan="Opsional. Apa yang sudah dilakukan agar masalah tidak meluas.">
              <textarea id="temporaryAction" rows={2} className="kontrol" value={v.temporaryAction ?? ''} onChange={(e) => set('temporaryAction', e.target.value)} />
            </Field>
          </div>,
        )}

        {bagian(
          3,
          mode === 'baru' ? (
            <div className="space-y-6">
              <UnggahMedia kind="FOTO_BEFORE" unggah={unggah} wajib={v.priority === 'CRITICAL'} />
              <UnggahMedia kind="VIDEO_BEFORE" unggah={unggah} />
            </div>
          ) : (
            <Catatan icon={CircleCheck}>Foto dan video diubah dari halaman detail laporan.</Catatan>
          ),
        )}

        {bagian(
          4,
          <div className="space-y-4">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 desktop:hidden">
              {ringkasan.map(([l, n]) => (
                <Ringkas key={l} label={l}>
                  {n}
                </Ringkas>
              ))}
            </dl>
            <p className="hidden text-body text-muted-foreground desktop:block">Periksa ringkasan di kanan, lalu simpan.</p>
            <div className="hidden desktop:block">{tombolSimpan()}</div>
            <div role="status" aria-live="polite" data-testid="aturan-simpan">
              {aturan.length > 0 && (
                <Catatan icon={CircleAlert} nada="rejected">
                  <p className="font-semibold">Perlu dibetulkan sebelum disimpan:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {aturan.map((a) => (
                      <li key={a.kode}>
                        {a.field === 'jam' || mode === 'baru' ? (
                          <button type="button" className="text-left font-medium underline underline-offset-2" onClick={() => gulirKe(a.field)}>
                            {a.pesan}
                          </button>
                        ) : (
                          <>{a.pesan}. Tambahkan Foto Before dari halaman detail laporan.</>
                        )}
                      </li>
                    ))}
                  </ul>
                </Catatan>
              )}
            </div>
            {kurang.length === 0 && aturan.length === 0 && !unggah.sibuk && (
              <Catatan icon={CircleCheck}>Semua kolom wajib sudah lengkap.</Catatan>
            )}
            {draf.tersimpan && (
              <p className="text-meta text-muted-foreground" data-testid="draf-tersimpan">
                Draf tersimpan di perangkat ini pukul {waktuDraf(draf.tersimpan)}. Foto dan video tidak ikut tersimpan.
              </p>
            )}
          </div>,
        )}
      </div>

      <aside className="sticky top-6 hidden desktop:block" aria-label="Ringkasan laporan">
        <div className="kartu">
          <h2 className="mb-3 text-h3 font-semibold">Ringkasan</h2>
          <dl className="space-y-2.5">
            {ringkasan.map(([l, n]) => (
              <Ringkas key={l} label={l}>
                {n}
              </Ringkas>
            ))}
          </dl>
        </div>
      </aside>

      <BarAksiBawah testId="simpan-bawah">{tombolSimpan(true)}</BarAksiBawah>
    </div>
  );
}

const waktuDraf = (iso: string) => (ymd(iso) === ymd(new Date()) ? fmtJam(iso) : `${fmtTanggalPendek(iso)}, ${fmtJam(iso)}`);

function LegendaBantuan({ label, wajib, children }: { label: string; wajib?: boolean; children: ReactNode }) {
  return (
    <legend className="mb-1.5 flex min-h-6 items-center gap-1 text-formlabel font-semibold">
      <span>
        {label} {wajib && <span className="text-brand-strong">(wajib)</span>}
      </span>
      <BantuanKontekstual label={label}>{children}</BantuanKontekstual>
    </legend>
  );
}

/**
 * FRM-02: apa yang sudah diketahui dari akun tidak diminta lagi — ia tampil
 * ringkas dan terlipat. Tombol "Ubah" membuka kolom yang memang boleh berbeda
 * per laporan (Section). Department tetap terkunci karena Admin yang
 * menetapkannya (master data, audit §B), jadi ia ditandai gembok, bukan
 * disembunyikan.
 */
function DataDasar({ pelapor, departemen, section, buka, onToggle, children }: {
  pelapor: DataForm['pelapor']; departemen: string; section: string; buka: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <section className="rounded-kartu border border-border bg-muted/50 p-3 sm:col-span-2" aria-labelledby="dasar-judul">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="dasar-judul" className="text-formlabel font-semibold">
            Data pelapor
          </h3>
          <p className="mt-0.5 text-meta text-muted-foreground">
            {pelapor.nama} · {pelapor.nik} · {pelapor.peran}
          </p>
          <p className="text-meta text-muted-foreground">
            {departemen}
            {section && ` · ${section}`}
          </p>
        </div>
        <Button size="sm" variant="secondary" icon={buka ? ChevronDown : Pencil} aria-expanded={buka} aria-controls="dasar-isi" onClick={onToggle}>
          {buka ? 'Tutup' : 'Ubah'}
        </Button>
      </div>
      <div id="dasar-isi" className={cn('mt-3 space-y-3', !buka && 'hidden')}>
        <p className="flex items-center gap-2 text-meta text-muted-foreground">
          <Lock className="size-4 shrink-0" aria-hidden />
          Nama dan department diambil dari akun Anda dan ditetapkan Admin. Perubahan di sini hanya berlaku untuk laporan ini.
        </p>
        <div className="flex min-h-12 items-center">
          <ChipTerkunci>{departemen}</ChipTerkunci>
        </div>
        {children}
      </div>
    </section>
  );
}

function Pil({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-pil border-[1.5px] px-4 text-meta font-semibold',
        on ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
      )}
    >
      {on && <Check className="size-4" aria-hidden />}
      {children}
    </button>
  );
}

function Ringkas({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className={cn('break-words text-body font-medium', typeof children === 'string' && 'line-clamp-4')}>{children || <span className="text-muted-foreground">–</span>}</dd>
    </div>
  );
}
