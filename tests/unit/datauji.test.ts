import { describe, expect, it } from 'vitest';
import { USERS } from '@/lib/data/seed/master';
import { buatLaporan } from '@/lib/data/seed/reports';
import { tambahDataUji } from '@/lib/data/seed/uji';
import { alasanEskalasi, syaratAjukanSelesai, validatorSah } from '@/lib/report/status';

// Rabu 25 Nov 2026, 17.00 WIB; juga diuji di hari Senin agar hitungan hari kerja aman.
for (const [nama, hari] of [['Rabu', '2026-11-25'], ['Senin', '2026-11-30']] as const) {
  describe(`data uji FIX-11 (${nama})`, () => {
    const acuan = new Date(`${hari}T17:00:00+07:00`);
    const seed = buatLaporan(hari, acuan);
    const sebelum = seed.reports.length;
    tambahDataUji(seed, hari, acuan);
    const uji = seed.reports.slice(sebelum);
    const fajar = USERS.find((u) => u.nik === 'PHM-KDP-003')!;
    const citra = USERS.find((u) => u.nik === 'PHM-LDR-005')!;

    it('≥ 3 laporan menunggu validasi yang sah divalidasi Fajar, diajukan Citra, tidak dieskalasi', () => {
      const sah = uji.filter(
        (r) => r.status === 'PENDING_VALIDATION' && r.submittedForValidationById === citra.id && validatorSah(r, USERS).some((u) => u.id === fajar.id) && !alasanEskalasi(r, USERS, acuan),
      );
      expect(sah.length).toBeGreaterThanOrEqual(3);
    });
    it('≥ 2 laporan dieskalasi ke Pimpinan dengan alasan berbeda', () => {
      const alasan = uji.map((r) => alasanEskalasi(r, USERS, acuan)).filter(Boolean);
      expect(alasan.length).toBeGreaterThanOrEqual(2);
      expect(new Set(alasan)).toEqual(new Set(['KADEPT_PELAPOR', 'LEWAT_BATAS']));
    });
    it('≥ 2 ON PROGRESS milik Citra yang belum memenuhi syarat Ajukan Selesai', () => {
      const t = uji.filter((r) => r.status === 'ON_PROGRESS' && r.picUserIds.includes(citra.id) && !r.wasRejected);
      expect(t.length).toBeGreaterThanOrEqual(2);
      for (const r of t) expect(syaratAjukanSelesai({ ...r, fotoAfter: 0 }, hari).length).toBeGreaterThan(0);
    });
    it('≥ 1 laporan pernah ditolak', () => {
      expect(uji.some((r) => r.wasRejected && r.verificationResult === 'DITOLAK' && r.status === 'ON_PROGRESS')).toBe(true);
    });
    it('nomor laporan tetap unik dan tidak ada waktu di masa depan', () => {
      expect(new Set(seed.reports.map((r) => r.reportNumber)).size).toBe(seed.reports.length);
      for (const h of seed.history) expect(Date.parse(h.createdAt)).toBeLessThanOrEqual(acuan.getTime());
      for (const r of uji) expect(seed.media.some((m) => m.reportId === r.id && m.kind === 'FOTO_BEFORE')).toBe(true);
    });
  });
}
