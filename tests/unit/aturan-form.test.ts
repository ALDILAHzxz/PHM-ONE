import { describe, expect, it } from 'vitest';
import {
  aturanSimpan,
  criticalTanpaFoto,
  deskripsiKurangJelas,
  jamBelumLewat,
  PESAN_CRITICAL_TANPA_FOTO,
  PESAN_DESKRIPSI_KURANG_JELAS,
  PESAN_JAM_BELUM_LEWAT,
  waktuDiMasaDepan,
} from '@/lib/report/aturan-form';
import { kolomKurang, skemaLaporanBaru } from '@/lib/report/validation';

describe('Revisi 8 — deskripsi kurang jelas', () => {
  it.each(['aaaaaaaaaa', 'bkfjbsdfhosuefksjnfuer', '  aaaaaaaaaa  ', 'Mesin bunyi ngiiiiiing terus', 'AaAaAa rusak'])('memperingatkan "%s"', (t) => {
    expect(deskripsiKurangJelas(t)).toBe(true);
  });

  it.each([
    'Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00',
    'Part PHM-1126-0082 ditolak QC',
    'Dokumen 0412/WHS-IN/11/2026 belum diterima',
    'PHM-1126-0082',
    '0412/WHS-IN/11/2026',
    '0000000000',
    '',
    '   ',
    // Satu kata pendek: urusan aturan minimal 10 karakter, bukan peringatan ini.
    'rusak',
    'Kebocoran oli',
  ])('tidak memperingatkan "%s"', (t) => {
    expect(deskripsiKurangJelas(t)).toBe(false);
  });

  it('teks peringatan persis sesuai permintaan', () => {
    expect(PESAN_DESKRIPSI_KURANG_JELAS).toBe('Deskripsi kurang jelas. Contoh: Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00.');
  });
});

describe('Revisi 9 — validator bersama ringkasan & simpan', () => {
  const jam10 = Date.parse('2026-12-13T10:00:00+07:00');

  it('jam di masa depan pada tanggal hari ini (WIB)', () => {
    expect(jamBelumLewat('2026-12-13', '23:30', jam10)).toBe(true);
    expect(jamBelumLewat('2026-12-13', '10:06', jam10)).toBe(true);
    expect(jamBelumLewat('2026-12-13', '09:00', jam10)).toBe(false);
    expect(jamBelumLewat('2026-12-13', '10:00', jam10)).toBe(false);
  });

  it('kelonggaran 5 menit sama dengan pemeriksaan server', () => {
    expect(jamBelumLewat('2026-12-13', '10:05', jam10)).toBe(false);
    expect(waktuDiMasaDepan('2026-12-13T03:05:00.000Z', jam10)).toBe(false);
    expect(waktuDiMasaDepan('2026-12-13T03:06:00.000Z', jam10)).toBe(true);
  });

  it('hanya untuk tanggal hari ini; tanggal lain diurus aturan tanggal', () => {
    expect(jamBelumLewat('2026-12-12', '23:30', jam10)).toBe(false);
    expect(jamBelumLewat('2026-12-14', '01:00', jam10)).toBe(false);
    expect(jamBelumLewat('', '23:30', jam10)).toBe(false);
    expect(jamBelumLewat('2026-12-13', '', jam10)).toBe(false);
  });

  it('"hari ini" dihitung WIB, bukan UTC', () => {
    const dini = Date.parse('2026-12-13T18:00:00Z'); // 14 Des 01.00 WIB
    expect(jamBelumLewat('2026-12-14', '00:30', dini)).toBe(false);
    expect(jamBelumLewat('2026-12-14', '02:00', dini)).toBe(true);
    expect(jamBelumLewat('2026-12-13', '23:00', dini)).toBe(false);
  });

  it('CRITICAL tanpa Foto Before', () => {
    expect(criticalTanpaFoto('CRITICAL', 0)).toBe(true);
    expect(criticalTanpaFoto('CRITICAL', 1)).toBe(false);
    expect(criticalTanpaFoto('HIGH', 0)).toBe(false);
    expect(criticalTanpaFoto('', 0)).toBe(false);
  });

  it('aturanSimpan mengembalikan kedua pesan persis, berurutan', () => {
    expect(aturanSimpan({ tanggal: '2026-12-13', jam: '23:30', priority: 'CRITICAL', jumlahFotoBefore: 0 }, jam10)).toEqual([
      { kode: 'JAM_BELUM_LEWAT', field: 'jam', pesan: PESAN_JAM_BELUM_LEWAT },
      { kode: 'CRITICAL_TANPA_FOTO', field: 'media', pesan: PESAN_CRITICAL_TANPA_FOTO },
    ]);
    expect(PESAN_JAM_BELUM_LEWAT).toBe('Jam kejadian belum lewat');
    expect(PESAN_CRITICAL_TANPA_FOTO).toBe('CRITICAL wajib minimal 1 Foto Before');
    expect(aturanSimpan({ tanggal: '2026-12-13', jam: '08:00', priority: 'CRITICAL', jumlahFotoBefore: 1 }, jam10)).toEqual([]);
  });

  it('skema simpan memakai aturan CRITICAL yang sama, pesan lamanya tidak berubah', () => {
    const dasar = { priority: 'CRITICAL', media: [] };
    const k = kolomKurang(skemaLaporanBaru, dasar).find((x) => x.field === 'media');
    expect(k?.pesan).toBe('Priority CRITICAL wajib disertai minimal 1 Foto Before.');
    const foto = { id: '6f1c1f9e-1b2a-4c3d-8e4f-5a6b7c8d9e0f', kind: 'FOTO_BEFORE', mimeType: 'image/png', sizeBytes: 10 };
    expect(kolomKurang(skemaLaporanBaru, { ...dasar, media: [foto] }).some((x) => x.field === 'media')).toBe(false);
  });
});
