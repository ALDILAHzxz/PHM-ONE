import { describe, expect, it } from 'vitest';
import { deskripsiKurangJelas, PESAN_DESKRIPSI_KURANG_JELAS } from '@/lib/report/aturan-form';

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
