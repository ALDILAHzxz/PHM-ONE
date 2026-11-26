/**
 * Pembaca isi email PO berbasis pola (PO-02). Fungsi murni; hasilnya SELALU
 * harus diperiksa pengguna. Tidak ada kotak masuk sungguhan yang dibaca.
 */
export interface ItemPo {
  name: string;
  partNumber?: string;
  qty: number;
  unit: string;
  price?: number;
}

export interface HasilParse {
  nomorMitra: string | null;
  mitra: string | null;
  items: ItemPo[];
  tanggal: string | null;
}

export interface Email {
  from: string;
  subject: string;
  receivedAt: string | null;
  bodyText: string;
}

const SATUAN = 'pcs|pc|buah|unit|kg|ton|gram|roll|rol|set|box|boks|dus|lembar|sheet|meter|mtr|m|liter|ltr|pack|pak';
const BULAN: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, ags: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};

function angka(s: string): number {
  // 1.500 atau 1,500 = ribuan; 1,5 atau 1.5 = desimal.
  const t = s.replace(/\s/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  return Number(t.replace(',', '.'));
}

const iso = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

export function bacaTanggal(s: string): string | null {
  let m = s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(20\d{2})\b/);
  const b = m && BULAN[m[2].slice(0, 3).toLowerCase()];
  return m && b ? iso(+m[3], b, +m[1]) : null;
}

function bersihNama(s: string): { name: string; partNumber?: string } {
  let t = s.trim().replace(/^[-–•*:]+|[-–:;,]+$/g, '').trim();
  let partNumber: string | undefined;
  const p = t.match(/[([]\s*(?:p\/?n[:\s]*)?([A-Z0-9]{2,}-[A-Z0-9-]{2,})\s*[)\]]/i) ?? t.match(/\b(?:p\/?n|part\s*no\.?)[:\s]*([A-Z0-9]{2,}-[A-Z0-9-]{2,})\b/i);
  if (p) {
    partNumber = p[1].toUpperCase();
    t = t.replace(p[0], '').replace(/\s{2,}/g, ' ').trim();
  }
  return { name: t.replace(/[-–:;,]+$/g, '').trim(), partNumber };
}

function bacaItem(baris: string): ItemPo | null {
  let t = baris.trim();
  if (!t || t.length > 160) return null;
  let price: number | undefined;
  const h = t.match(/(?:@|harga(?:\s*satuan)?[:\s]*)\s*(?:rp\.?\s*)?([\d.,]+)/i);
  if (h) {
    const n = angka(h[1].replace(/[.,]$/, ''));
    if (Number.isFinite(n)) price = n;
    t = t.replace(h[0], '').trim();
  }
  t = t.replace(/^(?:[-–•*]|\d{1,2}[.)])\s+/, '');
  const S = `(${SATUAN})`;
  const pola: [RegExp, number, number | null, number][] = [
    [new RegExp(`^([\\d.,]+)\\s*${S}\\.?\\s*(?:x|×)?\\s+(.+)$`, 'i'), 1, 2, 3], // 100 kg Coil
    [new RegExp(`^(.+?)\\s*[-–:|;,\\t]?\\s*(?:qty|jumlah)?[:\\s]*([\\d.,]+)\\s*${S}\\.?$`, 'i'), 2, 3, 1], // Coil - 100 kg
    [/^([\d.,]+)\s*(?:x|×)\s*(.+)$/i, 1, null, 2], // 100 x Coil
    [/^(.+?)\s*(?:x|×)\s*([\d.,]+)$/i, 2, null, 1], // Coil x 100
  ];
  for (const [re, iq, iu, inama] of pola) {
    const m = t.match(re);
    if (!m) continue;
    const qty = angka(m[iq].replace(/[.,]$/, ''));
    const n = bersihNama(m[inama]);
    if (!(qty > 0) || n.name.length < 3 || /^\d+$/.test(n.name) || bacaTanggal(t)) return null;
    return { ...n, qty, unit: iu ? m[iu].toLowerCase() : 'pcs', ...(price !== undefined ? { price } : {}) };
  }
  return null;
}

export function parseEmail(e: Pick<Email, 'from' | 'subject' | 'bodyText'>): HasilParse {
  const teks = `${e.subject}\n${e.bodyText}`;
  const po = teks.match(/(?:\bno(?:mor)?\.?\s*)?\b(?:purchase\s*order|p\.?o\.?)\b\s*(?:no(?:mor)?\.?)?\s*[:#]?\s*([A-Z0-9][A-Z0-9/.-]*\d[A-Z0-9/.-]*)/i);
  const mitra =
    e.bodyText.match(/\b((?:PT|CV|UD)\.?\s+(?!Putra Hatim)[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4})/)?.[1] ??
    e.from.match(/\b((?:PT|CV|UD)\.?\s+[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4})/)?.[1] ??
    null;
  const baris = e.bodyText.split(/\r?\n/);
  const kunciTanggal = /(tenggat|deadline|dead line|due|kirim|delivery|paling lambat|dibutuhkan|eta)/i;
  let tanggal: string | null = null;
  for (const b of baris) if (kunciTanggal.test(b) && (tanggal = bacaTanggal(b))) break;
  if (!tanggal) for (const b of baris) if ((tanggal = bacaTanggal(b))) break;
  return {
    nomorMitra: po ? po[1].replace(/[.,;]+$/, '') : null,
    mitra: mitra ? mitra.replace(/[.,;]+$/, '').trim() : null,
    items: baris.map(bacaItem).filter((x): x is ItemPo => x !== null).slice(0, 30),
    tanggal,
  };
}

// --- Berkas .eml -------------------------------------------------------------

function qp(s: string): string {
  const byte: number[] = [];
  const t = s.replace(/=\r?\n/g, '');
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '=' && /^[0-9A-F]{2}$/i.test(t.slice(i + 1, i + 3))) {
      byte.push(parseInt(t.slice(i + 1, i + 3), 16));
      i += 2;
    } else byte.push(...new TextEncoder().encode(t[i]));
  }
  return new TextDecoder().decode(new Uint8Array(byte));
}

function b64(s: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
}

const kata = (s: string) =>
  s.replace(/=\?[^?]+\?([BQ])\?([^?]*)\?=/gi, (_, j: string, v: string) => {
    try {
      return j.toUpperCase() === 'B' ? b64(v) : qp(v.replace(/_/g, ' '));
    } catch {
      return v;
    }
  });

function bagi(raw: string): { header: Map<string, string>; isi: string } {
  const i = raw.search(/\r?\n\r?\n/);
  const kepala = (i < 0 ? raw : raw.slice(0, i)).replace(/\r?\n[ \t]+/g, ' ');
  const header = new Map<string, string>();
  for (const b of kepala.split(/\r?\n/)) {
    const m = b.match(/^([\w-]+):\s*(.*)$/);
    if (m && !header.has(m[1].toLowerCase())) header.set(m[1].toLowerCase(), m[2]);
  }
  return { header, isi: i < 0 ? '' : raw.slice(i).replace(/^(\r?\n){2}/, '') };
}

function teksBagian(header: Map<string, string>, isi: string): string {
  const tipe = header.get('content-type') ?? 'text/plain';
  const batas = tipe.match(/boundary="?([^";]+)"?/i)?.[1];
  if (/^multipart\//i.test(tipe) && batas) {
    const bagian = isi.split(`--${batas}`).slice(1, -1).map((x) => bagi(x.replace(/^\r?\n/, '')));
    const polos = bagian.find((b) => /text\/plain/i.test(b.header.get('content-type') ?? '')) ?? bagian[0];
    return polos ? teksBagian(polos.header, polos.isi) : '';
  }
  const enk = (header.get('content-transfer-encoding') ?? '').toLowerCase();
  const t = enk === 'base64' ? b64(isi) : enk === 'quoted-printable' ? qp(isi) : isi;
  return /text\/html/i.test(tipe) ? t.replace(/<br\s*\/?>|<\/(p|div|tr|li)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ') : t;
}

export function bacaEml(raw: string): Email {
  const { header, isi } = bagi(raw);
  const d = Date.parse(header.get('date') ?? '');
  return {
    from: kata(header.get('from') ?? ''),
    subject: kata(header.get('subject') ?? ''),
    receivedAt: Number.isNaN(d) ? null : new Date(d).toISOString(),
    bodyText: teksBagian(header, isi).trim(),
  };
}

/** Tiga contoh dummy untuk demo (fiktif). */
export const CONTOH_EMAIL: (Omit<Email, 'receivedAt'> & { label: string })[] = [
  {
    label: 'Permintaan material',
    from: 'Penjualan <penjualan@bajaprimasentosa.example>',
    subject: 'Konfirmasi PO No. BPS/2026/1187',
    bodyText:
      'Yth. Purchasing PHM,\n\nMenindaklanjuti kebutuhan Anda, berikut rinciannya:\n- 500 kg Coil SPCC 1.2 mm (MAT-1200) @ Rp 14.500\n- 200 kg Coil SPHC 2.0 mm (MAT-2000) @ Rp 13.800\n\nTenggat pengiriman: 10 Desember 2026\n\nHormat kami,\nCV Baja Prima Sentosa',
  },
  {
    label: 'Suku cadang dies',
    from: 'cs@teknikabadijaya.example',
    subject: 'Penawaran suku cadang, PO: TAJ-00921',
    bodyText:
      'Selamat pagi,\n\nSesuai pembicaraan telepon:\n1. Punch Dies 8 mm (PNC-0008) - 20 pcs\n2. Bearing 6204 (BRG-6204) - 12 pcs\n3. Spring Stripper 30 x 60 (SPR-3060) - 16 pcs\n\nPaling lambat dikirim 05/12/2026.\n\nTerima kasih,\nCV Teknik Abadi Jaya',
  },
  {
    label: 'Kemasan mendesak',
    from: 'PT Kemasan Nusa Indah <order@kemasannusaindah.example>',
    subject: 'Order kemasan Desember',
    bodyText: 'Dear Purchasing,\n\nMohon konfirmasi pesanan berikut:\nBoks Karton K200 x 1.000\n300 x Pallet Kayu 110\nPlastik Wrap: 40 roll\n\nDelivery: 2026-12-03\n\nSalam',
  },
];
