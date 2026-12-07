/**
 * Renderer templat: hasil tool → blok jawaban. **Tanpa model bahasa.**
 *
 * Semua angka di sini sudah dihitung tool; berkas ini hanya memilih kalimat dan
 * menyusun blok. Itu sebabnya Bheesa berfungsi penuh tanpa kunci API apa pun,
 * dan kenapa tidak ada jalan bagi teks untuk mengubah angka.
 *
 * Fungsi murni: tidak membaca data, tidak `server-only`, bisa diuji langsung.
 */
import { PO_STATUS_LABEL, STATUS_LABEL } from '../../constants';
import { fmtAngka, fmtBulan, fmtDurasi, fmtPersen, fmtTanggal, fmtWaktu } from '../../format';
import type { ReportStatus } from '../../types';
import type { ToolResult } from '../amplop';
import type { BarisDprAman } from '../alat/dasar';
import type { DataAlat } from '../alat/registri';
import { urlAnalysis, urlDpr, urlJarwo, urlMpr, urlPo } from '../alat/tautan';
import { LENCANA_SIMULASI, isSumberFixture } from '../config';
import type { Blok, Nada } from '../jawaban';
import { catatanMetrik, DAFTAR_METRIK, sumberKodeMetrik, VERSI_METRIK, type NamaMetrik } from '../katalog-metrik';
import { banding, gabung, nadaOverdue, satuanAngka, uraianBatang, uraianTren } from './frasa';

export interface KonteksRender {
  /** Label lingkup berwenang, mis. "Semua departemen". */
  lingkup: string;
  /** Nama departemen bila pertanyaannya memfilter satu departemen. */
  dept: string | null;
  hariIni: string;
}

const NADA_STATUS: Partial<Record<ReportStatus, Nada>> = {
  OPEN: 'info',
  ON_PROGRESS: 'perhatian',
  WAITING: 'perhatian',
  PENDING_VALIDATION: 'info',
  COMPLETED: 'aman',
  CANCELLED: 'netral',
};

/** Catatan dan lokasi rumus dari katalog, dicari lewat nama metriknya. */
function infoMetrik(nama: string): { catatan?: string; sumberKode?: string } {
  for (const kunci of Object.keys(DAFTAR_METRIK) as NamaMetrik[]) {
    if (DAFTAR_METRIK[kunci].name !== nama) continue;
    const catatan = catatanMetrik(kunci);
    const sumberKode = sumberKodeMetrik(kunci);
    return { ...(catatan ? { catatan } : {}), ...(sumberKode ? { sumberKode } : {}) };
  }
  return {};
}

/**
 * Nama kunci filter apa adanya akan tampil sebagai "minCount" atau "nilaiUang"
 * di layar. Kunci yang tidak terdaftar di sini dilewati, supaya filter internal
 * baru tidak bocor ke antarmuka sebagai teks mentah.
 */
const LABEL_FILTER: Record<string, string> = {
  departemen: 'Departemen',
  status: 'Status',
  priority: 'Priority',
  overdue: 'Hanya overdue',
  nomor: 'Nomor',
  by: 'Dikelompokkan per',
  minCount: 'Minimal kejadian',
  bulan: 'Bulan',
  minimum: 'Minimal problem tervalidasi',
  kriteria: 'Kriteria',
  dipetakan: 'Pemetaan departemen',
  severity: 'Severity',
  vendor: 'Vendor',
  nilaiUang: 'Nilai uang',
  arsip: 'Arsip',
};

/** Lencana periode, lingkup dan filter. Selalu di atas angka (SPEC §6). */
export function blokFilter(h: ToolResult<unknown>, kr: KonteksRender): Blok {
  const chips: { label: string; nilai: string }[] = [
    { label: 'Periode', nilai: `${h.period.label} · ${fmtTanggal(h.period.from)} – ${fmtTanggal(h.period.to)}` },
    { label: 'Lingkup', nilai: kr.lingkup },
  ];
  if (kr.dept) chips.push({ label: 'Departemen', nilai: kr.dept });
  for (const [k, v] of Object.entries(h.filters)) {
    const label = LABEL_FILTER[k];
    if (!label || v === undefined || v === null || v === 'semua' || v === false) continue;
    const nilai = Array.isArray(v) ? v.join(', ') : v === true ? 'ya' : String(v);
    if (nilai) chips.push({ label, nilai });
  }
  return { type: 'filter', chips };
}

/** Entri katalog menjadi definisi metrik siap tampil. */
function dariKatalog(nama: NamaMetrik) {
  const e = DAFTAR_METRIK[nama];
  const catatan = catatanMetrik(nama);
  const sumberKode = sumberKodeMetrik(nama);
  return {
    nama: e.name,
    rumus: e.formula,
    versi: VERSI_METRIK,
    satuan: e.unit,
    ...('stage' in e && e.stage ? { tahap: e.stage as string } : {}),
    ...(catatan ? { catatan } : {}),
    ...(sumberKode ? { sumberKode } : {}),
  };
}

/**
 * Sumber, waktu pengambilan, mode data, dan definisi metrik yang dipakai.
 *
 * `tambahan` ada karena satu jawaban sering memakai lebih dari satu definisi —
 * ringkasan DPR menyebut jumlah DPR *dan* overdue, dan keduanya harus bisa
 * dibuka definisinya. Amplop tool hanya punya satu slot metrik utama.
 */
export function blokSumber(h: ToolResult<unknown>, kr: KonteksRender, tambahan: NamaMetrik[] = []): Blok {
  const m = h.metric;
  const ekstra = tambahan.map(dariKatalog).filter((x) => x.nama !== m?.name);
  return {
    type: 'sumber',
    sumber: h.source,
    diambil: h.data_as_of,
    demo: h.data_mode === 'demo',
    ...(h.synthetic || isSumberFixture(h.source) ? { sintetis: true } : {}),
    lingkup: kr.lingkup,
    periode: { label: h.period.label, from: h.period.from, to: h.period.to },
    metrik: m
      ? [
          {
            nama: m.name,
            rumus: m.formula,
            versi: m.version,
            satuan: m.unit,
            ...(m.numerator !== undefined ? { pembilang: m.numerator } : {}),
            ...(m.denominator !== undefined ? { penyebut: m.denominator } : {}),
            ...(m.denominator_label ? { penyebutLabel: m.denominator_label } : {}),
            ...(m.stage ? { tahap: m.stage } : {}),
            ...infoMetrik(m.name),
          },
          ...ekstra,
        ]
      : ekstra,
  };
}

const catatanDari = (h: ToolResult<unknown>): Blok[] =>
  (h.warnings ?? []).map((teks) => ({ type: 'catatan', teks, nada: 'perhatian' }) as Blok);

const lencanaSimulasi = (h: ToolResult<unknown>): Blok[] =>
  isSumberFixture(h.source) ? [{ type: 'catatan', teks: `${LENCANA_SIMULASI}: angka ini bukan data pabrik.`, nada: 'perhatian' }] : [];

/** Potong tren ke periode: `statDashboard` selalu mengembalikan 30 hari terakhir. */
const trenPeriode = (tren: readonly { tanggal: string; n: number }[], from: string, to: string) =>
  tren.filter((t) => t.tanggal >= from && t.tanggal <= to);

// --- Per tool --------------------------------------------------------------------

function ringkasanDpr(h: ToolResult<Extract<DataAlat, { alat: 'ringkasan_dpr' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const terbuka = d.status.OPEN + d.status.ON_PROGRESS + d.status.WAITING;
  const kartu = [
    { label: 'Total DPR', nilai: fmtAngka(d.total), ket: `${p.label} · ${kr.lingkup}`, nada: 'netral' as Nada, href: urlDpr(p) },
    { label: 'Belum selesai', nilai: fmtAngka(terbuka), ket: 'OPEN + ON PROGRESS + WAITING', nada: 'info' as Nada, href: urlDpr(p, { status: ['OPEN', 'ON_PROGRESS', 'WAITING'] }) },
    { label: 'Menunggu validasi', nilai: fmtAngka(d.status.PENDING_VALIDATION), ket: 'Perlu keputusan Kadept', nada: 'info' as Nada, href: urlDpr(p, { status: ['PENDING_VALIDATION'] }) },
    { label: 'Overdue', nilai: fmtAngka(d.overdue), ket: 'Dimensi terpisah, bukan status', nada: nadaOverdue(d.overdue), href: urlDpr(p, { overdue: true }) },
  ];

  const kalimat =
    `Pada ${p.label.toLowerCase()} (${fmtTanggal(p.from)} – ${fmtTanggal(p.to)}) ada ${satuanAngka(d.total, 'DPR')} ` +
    `dalam ${kr.lingkup.toLowerCase()}: ${gabung([
      `${fmtAngka(terbuka)} belum selesai`,
      `${fmtAngka(d.status.PENDING_VALIDATION)} menunggu validasi`,
      `${fmtAngka(d.status.COMPLETED)} selesai`,
    ])}. ` +
    (d.overdue > 0
      ? `${fmtAngka(d.overdue)} di antaranya sudah melewati target — angka overdue dihitung terpisah dari status, jadi jangan dijumlahkan.`
      : 'Tidak ada yang melewati target pada periode ini.');

  const tren = trenPeriode(d.tren, p.from, p.to);
  const blok: Blok[] = [
    { type: 'ringkasan', teks: kalimat, nada: d.overdue > 0 ? 'perhatian' : 'netral' },
    blokFilter(h, kr),
    { type: 'kpi', kartu },
  ];

  if (tren.length >= 2)
    blok.push({ type: 'tren', judul: 'Laporan masuk per hari', satuan: 'laporan', titik: tren, uraian: uraianTren(tren, 'laporan') });

  const kategori = d.perKategori.slice(0, 7).map((x) => ({ key: x.id, label: x.name, n: x.n, href: urlDpr(p, { kategori: x.id }) }));
  if (kategori.length)
    blok.push({ type: 'batang', judul: 'Kategori terbanyak', satuan: 'laporan', data: kategori, uraian: uraianBatang(kategori, 'laporan') });

  const dept = d.perDept.slice(0, 7).map((x) => ({ key: x.id, label: x.name, n: x.n, href: urlDpr(p, { dept: x.id }) }));
  if (dept.length > 1)
    blok.push({ type: 'batang', judul: 'Departemen pelapor terbanyak', satuan: 'laporan', data: dept, uraian: uraianBatang(dept, 'laporan') });

  return [...blok, ...catatanDari(h), blokSumber(h, kr, ['dpr_total', 'dpr_overdue'])];
}

/**
 * Kartu DPR dikelompokkan per departemen, mengikuti pola "Item terbuka" yang
 * menjadi acuan: ringkasan kelompok lebih dulu, lalu kartunya.
 */
function kelompokDept(items: readonly BarisDprAman[]) {
  const peta = new Map<string, BarisDprAman[]>();
  for (const r of items) peta.set(r.departemen, [...(peta.get(r.departemen) ?? []), r]);
  return [...peta].map(([departemen, isi]) => ({
    label: departemen,
    ringkas: gabung([
      satuanAngka(isi.length, 'DPR'),
      isi.filter((r) => r.overdue).length ? `${fmtAngka(isi.filter((r) => r.overdue).length)} overdue` : '',
      isi.filter((r) => r.prioritas === 'CRITICAL').length ? `${fmtAngka(isi.filter((r) => r.prioritas === 'CRITICAL').length)} critical` : '',
    ]),
    items: isi.map((r) => ({
      id: r.nomor,
      judul: r.deskripsi,
      meta: `${r.nomor} · ${r.mesin} · lapor ${r.tanggal} · aging ${fmtAngka(r.aging)} hari`,
      status: `${STATUS_LABEL[r.status as ReportStatus] ?? r.status} · PIC ${r.pic}${r.tenggat ? ` · target ${r.tenggat}` : ''}`,
      nada: (r.overdue ? 'kritis' : (NADA_STATUS[r.status as ReportStatus] ?? 'netral')) as Nada,
      lencana: [...(r.overdue ? ['OVERDUE'] : []), ...(r.prioritas === 'CRITICAL' || r.prioritas === 'HIGH' ? [r.prioritas] : [])],
      href: r.href,
    })),
  }));
}

function daftarDpr(h: ToolResult<Extract<DataAlat, { alat: 'daftar_dpr' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const saring = gabung([
    d.terapan.overdue ? 'sudah melewati target' : '',
    d.terapan.status.length ? `status ${d.terapan.status.map((s) => STATUS_LABEL[s]).join('/')}` : '',
    d.terapan.priority.length ? `priority ${d.terapan.priority.join('/')}` : '',
    kr.dept ? `departemen ${kr.dept}` : '',
  ]);
  const kalimat =
    `${satuanAngka(d.total, 'DPR')}${saring ? ` yang ${saring}` : ''} pada ${p.label.toLowerCase()} ` +
    `(${fmtTanggal(p.from)} – ${fmtTanggal(p.to)}). ${d.items.length < d.total ? `${d.items.length} teratas ditampilkan di bawah.` : 'Semuanya ditampilkan di bawah.'}`;

  return [
    { type: 'ringkasan', teks: kalimat, nada: d.terapan.overdue && d.total > 0 ? 'kritis' : 'netral' },
    blokFilter(h, kr),
    {
      type: 'item',
      judul: 'DPR teratas',
      total: d.total,
      lihatSemua: { label: `Lihat semua ${fmtAngka(d.total)} DPR di halaman Problem Report`, href: urlDpr(p, d.terapan) },
      grup: kelompokDept(d.items),
    },
    ...catatanDari(h),
    blokSumber(h, kr, ['dpr_total', 'dpr_overdue']),
  ];
}

function detailDpr(h: ToolResult<Extract<DataAlat, { alat: 'detail_dpr' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  if (!d.ada)
    return [
      { type: 'ringkasan', teks: `${d.nomor || 'Nomor itu'} tidak ditemukan dalam ruang lingkup Anda.`, nada: 'perhatian' },
      blokSumber(h, kr, ['dpr_total']),
    ];
  const b = d.baris!;
  return [
    {
      type: 'ringkasan',
      teks: `${d.nomor} berstatus ${STATUS_LABEL[b.status as ReportStatus] ?? b.status}, priority ${b.prioritas}, departemen ${b.departemen}. Aging ${fmtAngka(b.aging)} hari${b.overdue ? ', sudah melewati target' : ''}.`,
      nada: b.overdue ? 'kritis' : (NADA_STATUS[b.status as ReportStatus] ?? 'netral'),
    },
    {
      type: 'tabel',
      judul: 'Rincian',
      kolom: [{ label: 'Keterangan' }, { label: 'Isi' }],
      baris: d.rincian.map((x) => ({ sel: [x.label, x.nilai] })),
      total: d.rincian.length,
    },
    ...(d.riwayat.length
      ? ([
          {
            type: 'tabel',
            judul: 'Riwayat terakhir',
            kolom: [{ label: 'Aksi' }, { label: 'Oleh' }, { label: 'Waktu' }],
            baris: d.riwayat.map((x) => ({ sel: [x.aksi, x.oleh, fmtWaktu(x.pada)] })),
            total: d.riwayat.length,
          },
        ] as Blok[])
      : []),
    { type: 'tautan', judul: 'Buka record', tautan: [{ id: d.nomor, url: b.href }] },
    ...catatanDari(h),
    blokSumber(h, kr, ['dpr_aging']),
  ];
}

function berulang(h: ToolResult<Extract<DataAlat, { alat: 'problem_berulang' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const data = d.items.slice(0, 10).map((x) => ({
    key: x.kunci,
    label: x.nama,
    n: x.n,
    ...(d.by === 'category' ? { href: urlDpr(p, { kategori: x.kunci }) } : {}),
  }));
  const label = d.by === 'category' ? 'kategori' : 'equipment';
  const kalimat = d.items.length
    ? `Pada ${p.label.toLowerCase()}, ${satuanAngka(d.nBerulang, 'laporan')} dari ${satuanAngka(d.total, 'laporan')} termasuk masalah berulang (minimal ${d.minCount} kejadian per ${label}). Teratas: ${d.items[0].nama} dengan ${satuanAngka(d.items[0].n, 'laporan')}.`
    : `Tidak ada ${label} dengan minimal ${d.minCount} kejadian pada ${p.label.toLowerCase()}.`;
  const blok: Blok[] = [
    { type: 'ringkasan', teks: kalimat, nada: d.items.length ? 'perhatian' : 'netral' },
    blokFilter(h, kr),
  ];
  if (data.length)
    blok.push({ type: 'batang', judul: `Berulang per ${label}`, satuan: 'laporan', data, uraian: uraianBatang(data, 'laporan') });
  if (d.mode) blok.push({ type: 'tautan', judul: 'Buka halaman', tautan: [{ id: 'Analysis', url: urlAnalysis(d.mode) }] });
  return [...blok, ...catatanDari(h), blokSumber(h, kr)];
}

function performa(h: ToolResult<Extract<DataAlat, { alat: 'performa_departemen' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const kalimat =
    `Pada ${p.label.toLowerCase()} ada ${satuanAngka(d.total, 'laporan')}, ${fmtAngka(d.selesai)} di antaranya selesai tervalidasi ` +
    `(${fmtPersen(d.completionRate)}). Rata-rata penyelesaian ${fmtDurasi(d.rataJam)}. ` +
    'Tervalidasi berarti divalidasi Kadept oleh orang yang tidak terlibat langsung pada laporan itu.';
  return [
    { type: 'ringkasan', teks: kalimat, nada: 'netral' },
    blokFilter(h, kr),
    {
      type: 'kpi',
      kartu: [
        { label: 'Total laporan', nilai: fmtAngka(d.total), nada: 'netral', href: urlDpr(p) },
        { label: 'Selesai tervalidasi', nilai: fmtAngka(d.selesai), ket: `dari ${fmtAngka(d.total)} laporan`, nada: 'aman' },
        { label: 'Completion rate', nilai: fmtPersen(d.completionRate), ket: 'Tanpa target resmi PHM', nada: 'netral' },
        { label: 'Rata-rata selesai', nilai: fmtDurasi(d.rataJam), ket: 'Hanya laporan tervalidasi', nada: 'netral' },
      ],
    },
    ...(d.perDept.length
      ? ([
          {
            type: 'tabel',
            judul: 'Per departemen',
            kolom: [{ label: 'Departemen' }, { label: 'Laporan', angka: true }, { label: 'Selesai', angka: true }, { label: 'Rate', angka: true }, { label: 'Rata-rata' }],
            baris: d.perDept.map((x) => ({
              sel: [x.departmentName, fmtAngka(x.n), fmtAngka(x.selesai), fmtPersen(x.rate), fmtDurasi(x.rataJam)],
              href: urlDpr(p, { dept: x.departmentId }),
            })),
            total: d.perDept.length,
          },
        ] as Blok[])
      : []),
    ...catatanDari(h),
    blokSumber(h, kr, ['analysis_rata_selesai']),
  ];
}

function mpr(h: ToolResult<Extract<DataAlat, { alat: 'laporan_bulanan_mpr' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const kalimat =
    `MPR ${fmtBulan(d.bulan)}: ${satuanAngka(d.kini.masuk, 'problem')} masuk (${banding(d.kini.masuk, d.lalu.masuk, 'problem')}), ` +
    `${fmtAngka(d.kini.selesai)} selesai tervalidasi, ${fmtAngka(d.kini.terbuka)} masih terbuka. ` +
    `Median waktu tanggap ${fmtDurasi(d.kini.medianTanggap)}, median penyelesaian ${fmtDurasi(d.kini.medianSelesai)}.`;
  return [
    { type: 'ringkasan', teks: kalimat, nada: 'netral' },
    blokFilter(h, kr),
    {
      type: 'kpi',
      kartu: [
        { label: 'Problem masuk', nilai: fmtAngka(d.kini.masuk), ket: banding(d.kini.masuk, d.lalu.masuk, 'problem'), nada: 'netral' },
        { label: 'Selesai tervalidasi', nilai: fmtAngka(d.kini.selesai), ket: banding(d.kini.selesai, d.lalu.selesai, 'problem'), nada: 'aman' },
        { label: 'Masih terbuka', nilai: fmtAngka(d.kini.terbuka), nada: d.kini.terbuka > 0 ? 'perhatian' : 'aman' },
        { label: 'Median penyelesaian', nilai: fmtDurasi(d.kini.medianSelesai), ket: `pembanding ${fmtDurasi(d.lalu.medianSelesai)}`, nada: 'netral' },
      ],
    },
    ...(d.perDept.length
      ? ([
          {
            type: 'tabel',
            judul: 'Per departemen',
            kolom: [{ label: 'Departemen' }, { label: 'Masuk', angka: true }, { label: 'Selesai', angka: true }, { label: 'Rasio', angka: true }, { label: 'Median' }],
            baris: d.perDept.map((x) => ({
              sel: [x.departmentName, fmtAngka(x.masuk), fmtAngka(x.selesai), fmtPersen(x.rasio), fmtDurasi(x.medianJam)],
              href: urlMpr(d.bulan, x.departmentId),
            })),
            total: d.perDept.length,
          },
        ] as Blok[])
      : []),
    { type: 'tautan', judul: 'Buka halaman', tautan: [{ id: `MPR ${fmtBulan(d.bulan)}`, url: urlMpr(d.bulan) }] },
    ...catatanDari(h),
    blokSumber(h, kr, ['mpr_median_tanggap', 'mpr_median_selesai']),
  ];
}

function peringkat(h: ToolResult<Extract<DataAlat, { alat: 'peringkat_mpr' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const kalimat = d.items.length
    ? `Peringkat MPR ${fmtBulan(d.bulan)} menurut problem tervalidasi, minimal ${d.minimum} problem agar masuk daftar. Teratas: ${d.items[0].nama}${d.items[0].departmentName ? ` (${d.items[0].departmentName})` : ''} dengan ${satuanAngka(d.items[0].n, 'problem')} dan median ${fmtDurasi(d.items[0].medianJam)}.`
    : `Belum ada yang memenuhi syarat peringkat MPR ${fmtBulan(d.bulan)} (minimal ${d.minimum} problem tervalidasi).`;
  return [
    { type: 'ringkasan', teks: kalimat, nada: 'netral' },
    blokFilter(h, kr),
    ...(d.items.length
      ? ([
          {
            type: 'tabel',
            judul: 'Peringkat',
            kolom: [{ label: 'Nama' }, { label: 'Departemen' }, { label: 'Problem', angka: true }, { label: 'Median' }, { label: 'Apresiasi', angka: true }],
            baris: d.items.map((x) => ({ sel: [x.nama, x.departmentName ?? '–', fmtAngka(x.n), fmtDurasi(x.medianJam), fmtAngka(x.apresiasi)] })),
            total: d.items.length,
          },
        ] as Blok[])
      : []),
    { type: 'catatan', teks: d.catatan, nada: 'perhatian' },
    { type: 'tautan', judul: 'Buka halaman', tautan: [{ id: `MPR ${fmtBulan(d.bulan)}`, url: urlMpr(d.bulan) }] },
    ...catatanDari(h),
    blokSumber(h, kr, ['mpr_tervalidasi']),
  ];
}

function jarwo(h: ToolResult<Extract<DataAlat, { alat: 'inbox_jarwo' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const kalimat =
    `Inbox Laporan Jarwo di Proto pada ${p.label.toLowerCase()}: ${satuanAngka(d.total, 'laporan')}, ` +
    `${fmtAngka(d.belumDipetakan)} belum dipetakan ke departemen dan ${fmtAngka(d.belumDitangani)} belum tertaut ke DPR. ` +
    'Angka ini dari inbox Proto sendiri, bukan dari situs Jarwo.';
  const sebaran = d.sebaran.slice(0, 8).map((x) => ({ key: x.id, label: x.name, n: x.n, href: urlJarwo(p, { dept: x.id }) }));
  return [
    { type: 'ringkasan', teks: kalimat, nada: d.belumDipetakan > 0 ? 'perhatian' : 'netral' },
    blokFilter(h, kr),
    {
      type: 'kpi',
      kartu: [
        { label: 'Laporan Jarwo', nilai: fmtAngka(d.total), nada: 'netral', href: urlJarwo(p) },
        { label: 'Belum dipetakan', nilai: fmtAngka(d.belumDipetakan), ket: 'Tanpa departemen', nada: d.belumDipetakan > 0 ? 'perhatian' : 'aman' },
        { label: 'Belum ditangani', nilai: fmtAngka(d.belumDitangani), ket: 'Terbuka dan belum tertaut DPR', nada: d.belumDitangani > 0 ? 'perhatian' : 'aman' },
      ],
    },
    ...(sebaran.length ? ([{ type: 'batang', judul: 'Sebaran per departemen', satuan: 'laporan', data: sebaran, uraian: uraianBatang(sebaran, 'laporan') }] as Blok[]) : []),
    ...(d.items.length
      ? ([
          {
            type: 'tabel',
            judul: 'Laporan terbaru',
            kolom: [{ label: 'Nomor' }, { label: 'Customer' }, { label: 'Part' }, { label: 'Severity' }, { label: 'Departemen' }, { label: 'DPR' }],
            baris: d.items.map((x) => ({ sel: [x.nomor, x.customer, x.part, x.severity, x.departemen, x.dpr?.nomor ?? '–'], href: x.dpr?.href ?? x.href })),
            total: d.total,
            lihatSemua: { label: `Lihat semua ${fmtAngka(d.total)} laporan`, href: urlJarwo(p) },
          },
        ] as Blok[])
      : []),
    ...catatanDari(h),
    blokSumber(h, kr, ['jarwo_belum_dipetakan']),
  ];
}

function po(h: ToolResult<Extract<DataAlat, { alat: 'ringkasan_po' }>>, kr: KonteksRender): Blok[] {
  const d = h.data;
  const p = h.period;
  const teratas = d.perStatus.slice(0, 3).map((s) => `${fmtAngka(s.n)} ${s.label}`);
  const kalimat =
    `${satuanAngka(d.total, 'Purchase Order')} pada ${p.label.toLowerCase()}${d.vendor ? ` untuk vendor yang cocok "${d.vendor}"` : ''}` +
    `${teratas.length ? `: ${gabung(teratas)}` : ''}. PO adalah pembelian, bukan penjualan, dan nilai uangnya tidak disajikan di sini.`;
  return [
    { type: 'ringkasan', teks: kalimat, nada: 'netral' },
    blokFilter(h, kr),
    {
      type: 'kpi',
      kartu: [
        { label: 'Total PO', nilai: fmtAngka(d.total), nada: 'netral', href: urlPo(p) },
        ...d.perStatus.slice(0, 3).map((s) => ({
          label: s.label,
          nilai: fmtAngka(s.n),
          nada: (s.key === 'SELESAI' ? 'aman' : s.key === 'DIBATALKAN' ? 'netral' : 'info') as Nada,
          href: urlPo(p, { status: [s.key] }),
        })),
      ],
    },
    ...(d.items.length
      ? ([
          {
            type: 'tabel',
            judul: 'Purchase Order terbaru',
            kolom: [{ label: 'Nomor' }, { label: 'Vendor' }, { label: 'Status' }, { label: 'Item', angka: true }, { label: 'Qty', angka: true }, { label: 'Tenggat' }],
            baris: d.items.map((x) => ({
              sel: [x.nomor, x.vendor, PO_STATUS_LABEL[x.status as keyof typeof PO_STATUS_LABEL] ?? x.status, fmtAngka(x.jumlahItem), fmtAngka(x.totalQty), x.tenggat],
              href: x.href,
            })),
            total: d.total,
            lihatSemua: { label: `Lihat semua ${fmtAngka(d.total)} PO`, href: urlPo(p) },
          },
        ] as Blok[])
      : []),
    ...catatanDari(h),
    blokSumber(h, kr),
  ];
}

/** Satu pintu: hasil tool mana pun → blok. */
export function blokUntuk(h: ToolResult<DataAlat>, kr: KonteksRender): Blok[] {
  const inti = ((): Blok[] => {
    switch (h.data.alat) {
      case 'ringkasan_dpr':
        return ringkasanDpr(h as ToolResult<Extract<DataAlat, { alat: 'ringkasan_dpr' }>>, kr);
      case 'daftar_dpr':
        return daftarDpr(h as ToolResult<Extract<DataAlat, { alat: 'daftar_dpr' }>>, kr);
      case 'detail_dpr':
        return detailDpr(h as ToolResult<Extract<DataAlat, { alat: 'detail_dpr' }>>, kr);
      case 'problem_berulang':
        return berulang(h as ToolResult<Extract<DataAlat, { alat: 'problem_berulang' }>>, kr);
      case 'performa_departemen':
        return performa(h as ToolResult<Extract<DataAlat, { alat: 'performa_departemen' }>>, kr);
      case 'laporan_bulanan_mpr':
        return mpr(h as ToolResult<Extract<DataAlat, { alat: 'laporan_bulanan_mpr' }>>, kr);
      case 'peringkat_mpr':
        return peringkat(h as ToolResult<Extract<DataAlat, { alat: 'peringkat_mpr' }>>, kr);
      case 'inbox_jarwo':
        return jarwo(h as ToolResult<Extract<DataAlat, { alat: 'inbox_jarwo' }>>, kr);
      case 'ringkasan_po':
        return po(h as ToolResult<Extract<DataAlat, { alat: 'ringkasan_po' }>>, kr);
    }
  })();
  return [...lencanaSimulasi(h), ...inti];
}
