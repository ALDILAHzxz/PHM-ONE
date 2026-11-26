import { describe, expect, it } from 'vitest';
import { bacaEml, bacaTanggal, CONTOH_EMAIL, parseEmail } from '@/lib/po/parse-email';
import { PO_TRANSISI, skemaPoBaru, totalPo } from '@/lib/po/validation';

describe('PO-02 parser', () => {
  it('contoh 1: satuan di depan, harga, part, tanggal Indonesia', () => {
    expect(parseEmail(CONTOH_EMAIL[0])).toEqual({
      nomorMitra: 'BPS/2026/1187',
      mitra: 'CV Baja Prima Sentosa',
      tanggal: '2026-12-10',
      items: [
        { name: 'Coil SPCC 1.2 mm', partNumber: 'MAT-1200', qty: 500, unit: 'kg', price: 14500 },
        { name: 'Coil SPHC 2.0 mm', partNumber: 'MAT-2000', qty: 200, unit: 'kg', price: 13800 },
      ],
    });
  });
  it('contoh 2: daftar bernomor, satuan di belakang, dd/mm/yyyy', () => {
    const h = parseEmail(CONTOH_EMAIL[1]);
    expect(h.nomorMitra).toBe('TAJ-00921');
    expect(h.tanggal).toBe('2026-12-05');
    expect(h.items).toEqual([
      { name: 'Punch Dies 8 mm', partNumber: 'PNC-0008', qty: 20, unit: 'pcs' },
      { name: 'Bearing 6204', partNumber: 'BRG-6204', qty: 12, unit: 'pcs' },
      { name: 'Spring Stripper 30 x 60', partNumber: 'SPR-3060', qty: 16, unit: 'pcs' },
    ]);
  });
  it('contoh 3: nama x qty, qty x nama, ribuan, mitra dari pengirim', () => {
    const h = parseEmail(CONTOH_EMAIL[2]);
    expect(h.mitra).toBe('PT Kemasan Nusa Indah');
    expect(h.nomorMitra).toBeNull();
    expect(h.items).toEqual([
      { name: 'Boks Karton K200', qty: 1000, unit: 'pcs' },
      { name: 'Pallet Kayu 110', qty: 300, unit: 'pcs' },
      { name: 'Plastik Wrap', qty: 40, unit: 'roll' },
    ]);
  });
  it('email tanpa data tidak mengarang', () => {
    expect(parseEmail({ from: 'a@b.example', subject: 'Halo', bodyText: 'Selamat pagi, besok kita rapat jam 9.' })).toEqual({ nomorMitra: null, mitra: null, items: [], tanggal: null });
  });
  it('tanggal tidak sah ditolak', () => {
    expect(bacaTanggal('31/02/2026')).toBeNull();
    expect(bacaTanggal('5 Agustus 2026')).toBe('2026-08-05');
  });
  it('.eml multipart quoted-printable', () => {
    const e = bacaEml(
      ['From: =?UTF-8?Q?CV_Contoh?= <a@b.example>', 'Subject: =?UTF-8?B?UE8gQUJDLTEyMw==?=', 'Date: Tue, 24 Nov 2026 08:30:00 +0700', 'Content-Type: multipart/alternative; boundary="X"', '', '--X', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: quoted-printable', '', '10 pcs Baut =E2=80=93 M8', '--X', 'Content-Type: text/html', '', '<p>10 pcs</p>', '--X--'].join('\r\n'),
    );
    expect(e).toEqual({ from: 'CV Contoh <a@b.example>', subject: 'PO ABC-123', receivedAt: '2026-11-24T01:30:00.000Z', bodyText: '10 pcs Baut – M8' });
  });
});

describe('PO lain', () => {
  it('transisi status', () => {
    expect(PO_TRANSISI.DRAFT).toContain('DIKIRIM');
    expect(PO_TRANSISI.DRAFT).not.toContain('SELESAI');
    expect(PO_TRANSISI.SELESAI).toEqual([]);
    expect(PO_TRANSISI.DIBATALKAN).toEqual([]);
  });
  it('validasi item', () => {
    const dasar = { sourceEmail: null, supplierOrCustomer: 'CV Contoh', dueDate: '2026-12-01', linkedReportIds: [], terbitkan: false };
    expect(skemaPoBaru.safeParse({ ...dasar, items: [] }).success).toBe(false);
    expect(skemaPoBaru.safeParse({ ...dasar, items: [{ name: 'Baut', qty: 0, unit: 'pcs' }] }).success).toBe(false);
    expect(skemaPoBaru.safeParse({ ...dasar, items: [{ name: 'Baut', qty: Number.NaN, unit: 'pcs' }] }).success).toBe(false);
    expect(skemaPoBaru.safeParse({ ...dasar, items: [{ name: 'Baut', qty: 2, unit: 'pcs' }] }).success).toBe(true);
  });
  it('total', () => expect(totalPo([{ qty: 2, price: 100 }, { qty: 5 }])).toBe(200));
});
