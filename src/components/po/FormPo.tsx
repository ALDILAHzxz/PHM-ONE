'use client';

import { ArrowLeft, ArrowRight, CircleAlert, FileUp, Info, Mail, Plus, Save, Send, Sparkles, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { cn } from '@/lib/cn';
import { fmtWaktu } from '@/lib/format';
import { bacaEml, CONTOH_EMAIL, parseEmail, type Email } from '@/lib/po/parse-email';
import { teksPdf } from '@/lib/po/pdf-teks';
import { skemaPoBaru } from '@/lib/po/validation';
import { Button, IconButton } from '../ui/Button';
import { Combobox, type OpsiCombo } from '../ui/Combobox';
import { Field } from '../ui/Field';
import { Card, Catatan } from '../ui/Layout';
import { TombolCetak } from '../ui/TombolCetak';
import { useToast } from '../ui/Toast';
import { SuratPo } from './SuratPo';

interface ItemForm {
  key: number;
  name: string;
  partNumber: string;
  qty: string;
  unit: string;
  price: string;
}

export interface AwalPo {
  id?: string;
  poNumber?: string;
  createdAt?: string;
  sourceEmail: { from: string; subject: string; receivedAt: string; bodyText: string } | null;
  supplierOrCustomer: string;
  items: { name: string; partNumber?: string; qty: number; unit: string; price?: number }[];
  dueDate: string;
  notes: string;
  linkedReportIds: string[];
}

let urut = 0;
const itemBaru = (i?: AwalPo['items'][number]): ItemForm => ({
  key: ++urut, name: i?.name ?? '', partNumber: i?.partNumber ?? '', qty: i ? String(i.qty) : '', unit: i?.unit ?? 'pcs', price: i?.price ? String(i.price) : '',
});

const LANGKAH = ['Sumber email', 'Data PO', 'Pratinjau surat'];

const NAMA_KOLOM: Record<string, string> = { supplierOrCustomer: 'Mitra', dueDate: 'Tenggat', items: 'Item' };

/** Nama kolom yang salah, tanpa duplikat ("Item 2: jumlah"). */
function ringkasGalat(g: Record<string, string>): string[] {
  const out = Object.keys(g).map((k) => {
    const [a, n, b] = k.split('.');
    if (a === 'items' && n !== undefined) return `Item ${Number(n) + 1}${b ? ` (${{ name: 'nama', qty: 'jumlah', unit: 'satuan', price: 'harga' }[b] ?? b})` : ''}`;
    return NAMA_KOLOM[a] ?? a;
  });
  return [...new Set(out)];
}

/**
 * Buat PO dari email (PO-02). Susunan kolom mengikuti form pesanan PHM One lama
 * (mitra → barang → jumlah → tenggat → catatan), PO-05.
 */
export function FormPo({ awal, opsiDpr, pembuat }: { awal: AwalPo; opsiDpr: OpsiCombo[]; pembuat: string }) {
  const router = useRouter();
  const toast = useToast();
  const [langkah, setLangkah] = useState(awal.id ? 1 : 0);
  const [email, setEmail] = useState<Email>({
    from: awal.sourceEmail?.from ?? '', subject: awal.sourceEmail?.subject ?? '', receivedAt: awal.sourceEmail?.receivedAt ?? null, bodyText: awal.sourceEmail?.bodyText ?? '',
  });
  const [mitra, setMitra] = useState(awal.supplierOrCustomer);
  const [items, setItems] = useState<ItemForm[]>(() => (awal.items.length ? awal.items.map(itemBaru) : [itemBaru()]));
  const [tenggat, setTenggat] = useState(awal.dueDate);
  const [catatan, setCatatan] = useState(awal.notes);
  const [dpr, setDpr] = useState(awal.linkedReportIds);
  const [otomatis, setOtomatis] = useState<Set<string>>(new Set());
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [galatBerkas, setGalatBerkas] = useState('');
  const [simpan, setSimpan] = useState<'draf' | 'terbit' | null>(null);
  const [tertahan, setTertahan] = useState(false);
  const [besar, setBesar] = useState(false);
  const berkas = useRef<HTMLInputElement>(null);
  const atas = useRef<HTMLDivElement>(null);

  const lepas = (k: string) =>
    setOtomatis((o) => {
      if (!o.has(k)) return o;
      const n = new Set(o);
      n.delete(k);
      return n;
    });
  const tanda = (k: string) => (otomatis.has(k) ? 'Diisi otomatis, periksa kembali' : undefined);

  function isiDariEmail(e: Email) {
    const h = parseEmail(e);
    const o = new Set<string>();
    if (h.mitra) {
      setMitra(h.mitra);
      o.add('mitra');
    }
    if (h.items.length) {
      setItems(h.items.map(itemBaru));
      o.add('items');
    }
    if (h.tanggal) {
      setTenggat(h.tanggal);
      o.add('tenggat');
    }
    if (h.nomorMitra) {
      setCatatan(`No. PO mitra: ${h.nomorMitra}`);
      o.add('catatan');
    }
    setOtomatis(o);
    ke(1);
    toast(o.size ? 'Data dibaca dari email, periksa kembali' : 'Tidak ada data yang dikenali, isi manual', o.size ? 'sukses' : 'galat');
  }

  async function unggah(f: File) {
    setGalatBerkas('');
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error('Berkas lebih dari 5 MB. Tempel isi emailnya saja.');
      const eks = f.name.split('.').pop()?.toLowerCase();
      if (eks === 'eml') setEmail(bacaEml(await f.text()));
      else if (eks === 'txt') setEmail((e) => ({ ...e, bodyText: '' }));
      if (eks === 'txt') {
        const t = await f.text();
        setEmail((e) => (/^(from|subject|date):/im.test(t.slice(0, 500)) ? bacaEml(t) : { ...e, bodyText: t }));
      } else if (eks === 'pdf') {
        const t = await teksPdf(f);
        if (t.length < 10) throw new Error('PDF ini tidak memuat teks yang bisa dibaca (mungkin hasil pindai). Tempel isi emailnya.');
        setEmail((e) => ({ ...e, bodyText: t }));
      } else if (eks !== 'eml') throw new Error('Pilih berkas .eml, .txt, atau PDF.');
    } catch (e) {
      setGalatBerkas(e instanceof Error ? e.message : 'Berkas tidak bisa dibaca.');
    }
  }

  const angka = (s: string) => Number(s.replace(',', '.'));
  const data = () => ({
    sourceEmail: email.bodyText.trim() ? { ...email, receivedAt: email.receivedAt ?? new Date().toISOString() } : null,
    supplierOrCustomer: mitra,
    items: items.map((i) => ({
      name: i.name, partNumber: i.partNumber || undefined, qty: i.qty ? angka(i.qty) : Number.NaN, unit: i.unit, price: i.price ? angka(i.price) : undefined,
    })),
    dueDate: tenggat,
    notes: catatan,
    linkedReportIds: dpr,
  });

  function periksa(): boolean {
    const h = skemaPoBaru.safeParse({ ...data(), terbitkan: false });
    const g: Record<string, string> = {};
    if (!h.success) for (const i of h.error.issues) g[i.path.join('.')] ??= i.message;
    setGalat(g);
    return h.success;
  }

  function ke(n: number) {
    if (n === 2 && !periksa()) {
      // FIX-12: tetap di langkah 2, tampilkan ringkasan dan arahkan ke kolom pertama.
      setLangkah(1);
      setTertahan(true);
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('[data-po-form] [aria-invalid="true"], [data-po-form] [role="alert"]');
        (document.getElementById('ringkasan-galat-po') ?? el)?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    setTertahan(false);
    setLangkah(n);
    requestAnimationFrame(() => atas.current?.scrollIntoView({ block: 'start' }));
  }

  async function kirim(terbitkan: boolean) {
    if (!periksa()) {
      setLangkah(1);
      return;
    }
    setSimpan(terbitkan ? 'terbit' : 'draf');
    const h = await panggilAksi<{ id: string; poNumber: string }>(awal.id ? 'po.update' : 'po.create', { ...data(), id: awal.id, terbitkan });
    if (!h.ok) {
      setSimpan(null);
      toast(h.error, 'galat');
      return;
    }
    toast(`${h.data.poNumber} ${terbitkan ? 'diterbitkan' : 'disimpan sebagai draf'}`);
    router.push(`/purchasing/po/${h.data.id}`);
    router.refresh();
  }

  const ubahItem = (key: number, p: Partial<ItemForm>) => {
    lepas('items');
    setItems((a) => a.map((i) => (i.key === key ? { ...i, ...p } : i)));
  };

  return (
    <div ref={atas} className="scroll-mt-20">
      <ol className="tanpa-cetak mb-4 grid grid-cols-3 gap-2" aria-label="Langkah">
        {LANGKAH.map((l, n) => (
          <li key={l}>
            <button
              type="button"
              aria-current={langkah === n ? 'step' : undefined}
              onClick={() => ke(n)}
              className={cn(
                'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-kontrol border px-1 text-center text-meta font-semibold sm:flex-row sm:gap-2',
                langkah === n ? 'border-primary bg-accent text-primary' : 'border-border bg-card text-muted-foreground',
              )}
            >
              <span className="angka-rata">{n + 1}</span> {l}
            </button>
          </li>
        ))}
      </ol>

      {langkah === 0 && (
        <div className="max-w-form space-y-4">
          <Catatan icon={Info}>
            Prototipe ini tidak membaca kotak masuk sungguhan. Tempel isi email, unggah berkas, atau pakai contoh.
          </Catatan>
          <Card title="Pakai contoh email">
            <div className="flex flex-wrap gap-2">
              {CONTOH_EMAIL.map((c) => (
                <Button key={c.label} variant="secondary" size="sm" icon={Mail} onClick={() => setEmail({ from: c.from, subject: c.subject, bodyText: c.bodyText, receivedAt: new Date().toISOString() })}>
                  {c.label}
                </Button>
              ))}
            </div>
          </Card>
          <Card title="Isi email">
            <div className="space-y-4">
              <Field id="e-from" label="Pengirim">
                <input id="e-from" className="kontrol" value={email.from} onChange={(e) => setEmail({ ...email, from: e.target.value })} />
              </Field>
              <Field id="e-subject" label="Subjek">
                <input id="e-subject" className="kontrol" value={email.subject} onChange={(e) => setEmail({ ...email, subject: e.target.value })} />
              </Field>
              <Field id="e-body" label="Isi" wajib bantuan={email.receivedAt ? `Diterima ${fmtWaktu(email.receivedAt)}` : 'Tulis satu barang per baris, contoh: 500 kg Coil SPCC 1.2 mm.'}>
                <textarea id="e-body" rows={10} className="kontrol font-mono text-meta" value={email.bodyText} onChange={(e) => setEmail({ ...email, bodyText: e.target.value })} />
              </Field>
              <div>
                <input
                  ref={berkas}
                  type="file"
                  hidden
                  data-testid="berkas-email"
                  accept=".eml,.txt,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void unggah(f);
                  }}
                />
                <Button variant="outline-primary" icon={FileUp} onClick={() => berkas.current?.click()}>
                  Unggah .eml, .txt, atau PDF
                </Button>
                {galatBerkas && (
                  <p role="alert" className="mt-2 text-meta font-medium text-status-overdue-strong">
                    {galatBerkas}
                  </p>
                )}
              </div>
            </div>
          </Card>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" icon={ArrowRight} onClick={() => ke(1)}>
              Lewati, isi manual
            </Button>
            <Button icon={Sparkles} disabled={!email.bodyText.trim()} onClick={() => isiDariEmail(email)}>
              Baca Email
            </Button>
          </div>
        </div>
      )}

      {langkah === 1 && (
        <div className="max-w-form space-y-4" data-po-form>
          {tertahan && Object.keys(galat).length > 0 && (
            <div id="ringkasan-galat-po" role="alert" className="scroll-mt-24">
              <Catatan icon={CircleAlert} nada="rejected">
                <strong>Pratinjau surat belum bisa dibuka.</strong> Lengkapi dulu: {ringkasGalat(galat).join(', ')}.
              </Catatan>
            </div>
          )}
          <Card title="Data PO">
            <div className="space-y-4">
              <Field id="po-mitra" label="Mitra" wajib galat={galat.supplierOrCustomer} bantuan={tanda('mitra')}>
                <input
                  id="po-mitra"
                  className="kontrol"
                  value={mitra}
                  onChange={(e) => {
                    setMitra(e.target.value);
                    lepas('mitra');
                  }}
                />
              </Field>
              <fieldset>
                <legend className="mb-1 text-formlabel font-semibold">
                  Item <span className="text-brand-strong">(wajib)</span>
                </legend>
                {otomatis.has('items') && <p className="mb-2 text-meta text-muted-foreground">Diisi otomatis, periksa kembali</p>}
                <ul className="space-y-3">
                  {items.map((i, n) => (
                    <li key={i.key} data-testid="baris-item" className="rounded-kontrol border border-border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-meta font-semibold text-muted-foreground">Item {n + 1}</p>
                        <IconButton icon={Trash2} label={`Hapus item ${n + 1}`} disabled={items.length === 1} onClick={() => setItems((a) => a.filter((x) => x.key !== i.key))} />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-6">
                        <Field id={`i-nama-${i.key}`} label="Nama / part" className="sm:col-span-4" galat={galat[`items.${n}.name`]}>
                          <input id={`i-nama-${i.key}`} className="kontrol" value={i.name} onChange={(e) => ubahItem(i.key, { name: e.target.value })} />
                        </Field>
                        <Field id={`i-pn-${i.key}`} label="No. part" className="sm:col-span-2">
                          <input id={`i-pn-${i.key}`} className="kontrol font-mono" value={i.partNumber} onChange={(e) => ubahItem(i.key, { partNumber: e.target.value })} />
                        </Field>
                        <Field id={`i-qty-${i.key}`} label="Jumlah" className="sm:col-span-2" galat={galat[`items.${n}.qty`]}>
                          <input id={`i-qty-${i.key}`} inputMode="decimal" className="kontrol" value={i.qty} onChange={(e) => ubahItem(i.key, { qty: e.target.value })} />
                        </Field>
                        <Field id={`i-unit-${i.key}`} label="Satuan" className="sm:col-span-2" galat={galat[`items.${n}.unit`]}>
                          <input id={`i-unit-${i.key}`} className="kontrol" value={i.unit} onChange={(e) => ubahItem(i.key, { unit: e.target.value })} />
                        </Field>
                        <Field id={`i-harga-${i.key}`} label="Harga satuan (Rp)" className="sm:col-span-2" galat={galat[`items.${n}.price`]}>
                          <input id={`i-harga-${i.key}`} inputMode="decimal" className="kontrol" value={i.price} onChange={(e) => ubahItem(i.key, { price: e.target.value })} />
                        </Field>
                      </div>
                    </li>
                  ))}
                </ul>
                <Button variant="outline-primary" size="sm" icon={Plus} className="mt-3" onClick={() => setItems((a) => [...a, itemBaru()])}>
                  Tambah Item
                </Button>
              </fieldset>
              <Field id="po-tenggat" label="Tenggat" wajib galat={galat.dueDate} bantuan={tanda('tenggat')} className="sm:max-w-xs">
                <input
                  id="po-tenggat"
                  type="date"
                  className="kontrol"
                  value={tenggat}
                  onChange={(e) => {
                    setTenggat(e.target.value);
                    lepas('tenggat');
                  }}
                />
              </Field>
              <Field id="po-catatan" label="Catatan" bantuan={tanda('catatan')}>
                <textarea
                  id="po-catatan"
                  rows={3}
                  className="kontrol"
                  value={catatan}
                  onChange={(e) => {
                    setCatatan(e.target.value);
                    lepas('catatan');
                  }}
                />
              </Field>
              <Field id="po-dpr" label="Tautkan DPR" bantuan="Opsional. Cari nomor DPR atau deskripsinya.">
                <Combobox id="po-dpr" multi options={opsiDpr} value={dpr} onChange={setDpr} placeholder="Cari nomor DPR…" />
              </Field>
            </div>
          </Card>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => ke(0)}>
              Sumber email
            </Button>
            <Button icon={ArrowRight} onClick={() => ke(2)}>
              Lihat Pratinjau
            </Button>
          </div>
        </div>
      )}

      {langkah === 2 && (
        <div className="max-w-form space-y-4">
          <div className="tanpa-cetak flex flex-wrap items-center justify-between gap-2">
            <p className="text-meta text-muted-foreground">Pratinjau surat. Nomor PO dibuat saat disimpan.</p>
            <Button variant="secondary" size="sm" icon={besar ? ZoomOut : ZoomIn} aria-pressed={besar} className="desktop:hidden" onClick={() => setBesar((b) => !b)}>
              {besar ? 'Perkecil' : 'Perbesar'}
            </Button>
          </div>
          {/* Di HP: gulir di dalam kotak saat diperbesar, tanpa menggulir halaman ke samping. */}
          <div className="overflow-x-auto overscroll-x-contain rounded-kartu print:overflow-visible" data-testid="pratinjau-po">
            <div className={besar ? 'min-w-[49.6rem] print:min-w-0' : undefined}>
              <SuratPo
                pembuat={pembuat}
                po={{
                  poNumber: awal.poNumber ?? 'PO-PHM-(nomor otomatis)', createdAt: awal.createdAt ?? new Date().toISOString(), supplierOrCustomer: mitra, dueDate: tenggat, notes: catatan,
                  items: data().items,
                }}
              />
            </div>
          </div>
          <div className="tanpa-cetak flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => ke(1)}>
              Kembali ubah data
            </Button>
            <TombolCetak variant="secondary">Cetak/PDF</TombolCetak>
            <Button variant="outline-primary" icon={Save} loading={simpan === 'draf'} loadingText="Menyimpan…" disabled={simpan !== null} onClick={() => kirim(false)}>
              Simpan Draf
            </Button>
            <Button icon={Send} loading={simpan === 'terbit'} loadingText="Menerbitkan…" disabled={simpan !== null} onClick={() => kirim(true)}>
              Terbitkan PO
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
