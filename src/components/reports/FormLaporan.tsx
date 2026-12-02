'use client';

import { Check, ChevronDown, CircleCheck, FilePlus2, History, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { panggilAksi } from '@/lib/client/api';
import { DAMPAK_LABEL, DAMPAKS, JENIS_LABEL, PRIORITIES } from '@/lib/constants';
import { useDraf } from '@/lib/client/draf';
import { fmtJam, fmtTanggal, fmtTanggalPendek, hm, ymd } from '@/lib/format';
import { kalimatKurang, kolomKurang, skemaLaporanBaru, skemaLaporanUbah, type FormLaporan as Isi } from '@/lib/report/validation';
import type { Opsi } from '@/lib/data/repositories/master';
import type { Dampak } from '@/lib/types';
import { UnggahMedia, useUnggah } from '../media/UnggahMedia';
import { ChipTerkunci, PriorityBadge } from '../ui/Badge';
import { AlasanNonaktif, Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { BantuanKontekstual, Field } from '../ui/Field';
import { Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

export interface DataForm {
  departemen: { id: string; name: string };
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
    tanggal: ymd(kini), jam: hm(kini), section: '', locationId: null, machineId: '', categoryId: null, dampak: [], description: '', priority: '',
    jenis: 'MASALAH', dueDate: '', picDepartmentIds: [], picUserIds: [], temporaryAction: '', reportedForId: null, jarwoId: null, ...awal,
  };
}

const BAGIAN = ['Informasi Dasar', 'Detail Masalah', 'Penanganan & PIC', 'Bukti Foto/Video', 'Periksa & Simpan'];
/** Bagian tempat tiap kolom wajib berada. */
const LETAK: Record<string, number> = {
  tanggal: 0, jam: 0, machineId: 0, locationId: 0, description: 1, priority: 1, jenis: 1, categoryId: 1, dueDate: 2, picDepartmentIds: 2, picUserIds: 2, media: 3,
};

/** New Problem & Ubah laporan (DPR-FORM-01, 03, 05). Skema zod sama dengan server. */
export function FormLaporan({ data, awal, mode = 'baru', kembali, kunciDraf }: {
  data: DataForm; awal?: AwalForm; mode?: 'baru' | 'ubah'; kembali?: string; kunciDraf?: string;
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

  const set = <K extends keyof Isi>(k: K, nilai: Isi[K]) => {
    setV((x) => ({ ...x, [k]: nilai }));
    setSentuh((s) => (s[k] ? s : { ...s, [k]: true }));
    setGalatServer((g) => (g[k] ? { ...g, [k]: '' } : g));
  };

  const kirim = useMemo(
    () => (mode === 'baru' ? { ...v, media: unggah.media } : { ...v, id: awal?.id ?? '', versi: awal?.versi ?? 0 }),
    [v, unggah.media, mode, awal?.id, awal?.versi],
  );
  const kurang = useMemo(() => kolomKurang(mode === 'baru' ? skemaLaporanBaru : skemaLaporanUbah, kirim), [kirim, mode]);
  const galat = (f: string): string | undefined => galatServer[f] || (sentuh[f] ? kurang.find((k) => k.field === f)?.pesan : undefined) || undefined;
  const lengkap = (b: number) => !kurang.some((k) => (LETAK[k.field] ?? 4) === b) && (b !== 3 || !unggah.sibuk);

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

  const tombolSimpan = (
    <>
      <Button size="lg" full icon={Save} loading={simpan} loadingText="Menyimpan…" disabled={nonaktif} aria-describedby={alasan ? 'alasan-simpan' : undefined} onClick={submit}>
        {mode === 'baru' ? 'Simpan Problem Report' : 'Simpan Perubahan'}
      </Button>
      {alasan && (
        <div className="mt-1.5" aria-live="polite">
          <AlasanNonaktif id="alasan-simpan" onClick={kurang.length && !unggah.sibuk ? () => gulirKe(kurang[0].field) : undefined}>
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
    ['Kategori', nama(data.kategori, v.categoryId)],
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
              lengkap(i) ? 'bg-status-completed-soft text-status-completed-strong' : 'bg-accent text-primary',
            )}
          >
            {lengkap(i) && i < 4 ? <Check className="size-[18px]" aria-label="Lengkap" /> : i + 1}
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
                  setV({ ...isiAwal(awal), ...isi });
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
            <Field id="tanggal" label="Tanggal" wajib galat={galat('tanggal')}>
              <input id="tanggal" type="date" className="kontrol" value={v.tanggal} onChange={(e) => set('tanggal', e.target.value)} />
            </Field>
            <Field id="jam" label="Jam" wajib galat={galat('jam')}>
              <input id="jam" type="time" className="kontrol" value={v.jam} onChange={(e) => set('jam', e.target.value)} />
            </Field>
            <div>
              <p className="mb-1 min-h-6 text-formlabel font-semibold">Department pelapor</p>
              <div className="flex min-h-12 items-center">
                <ChipTerkunci>{data.departemen.name}</ChipTerkunci>
              </div>
              <p className="mt-1 text-meta text-muted-foreground">Dari profil Anda, ditetapkan Admin.</p>
            </div>
            <Field id="section" label="Section">
              <select id="section" className="kontrol" value={v.section ?? ''} onChange={(e) => set('section', e.target.value)}>
                <option value="">Pilih section…</option>
                {data.section.map((s) => (
                  <option key={s.value} value={s.label}>
                    {s.label}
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
          </div>,
        )}

        {bagian(
          1,
          <div className="space-y-4">
            <Field id="categoryId" label="Kategori" galat={galat('categoryId')}>
              <Combobox id="categoryId" options={data.kategori} value={v.categoryId ?? ''} placeholder="Cari kategori…" onChange={(x) => set('categoryId', x || null)} />
            </Field>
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
                value={v.description}
                onChange={(e) => set('description', e.target.value)}
                onBlur={() => v.description && setSentuh((s) => ({ ...s, description: true }))}
              />
            </Field>
            <fieldset id="f-priority">
              <LegendaBantuan label="Priority" wajib>
                CRITICAL: lini berhenti, risiko keselamatan, atau cacat sampai pelanggan. HIGH: mengganggu target hari ini. MEDIUM: bisa dijadwalkan. LOW: tidak mendesak.
              </LegendaBantuan>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => (
                  <Pil key={p} on={v.priority === p} onClick={() => set('priority', p)}>
                    {p}
                  </Pil>
                ))}
              </div>
              {v.priority === 'CRITICAL' && <p className="mt-1 text-meta text-muted-foreground">CRITICAL wajib disertai minimal 1 Foto Before.</p>}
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
          </div>,
        )}

        {bagian(
          2,
          <div className="space-y-4">
            <Field id="dueDate" label="Target selesai" wajib galat={galat('dueDate')} className="sm:max-w-xs">
              <input
                id="dueDate"
                type="date"
                className="kontrol"
                min={v.tanggal}
                aria-invalid={Boolean(galat('dueDate')) || undefined}
                value={v.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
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
            <div className="hidden desktop:block">{tombolSimpan}</div>
            {kurang.length === 0 && !unggah.sibuk && (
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

      <div className="fixed inset-x-0 bottom-[calc(var(--h-bottomnav)+env(safe-area-inset-bottom))] z-nav border-t border-border bg-card px-4 py-2.5 shadow-pop desktop:hidden">
        {tombolSimpan}
      </div>
      <div className="h-16 desktop:hidden" aria-hidden />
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
