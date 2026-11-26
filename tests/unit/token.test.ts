import { beforeAll, describe, expect, it } from 'vitest';
import { BATAS_DIAM_SEC, tandaTangani, verifikasi, type Klaim } from '@/lib/auth/token';

const NOW = 1_800_000_000;
const klaim = (l: Partial<Klaim> = {}): Klaim => ({
  uid: 'u1', role: 'KARYAWAN', canManagePo: false, mcp: false, ver: 1, ingat: false, exp: NOW + 8 * 3600, seen: NOW, ...l,
});

beforeAll(() => {
  process.env.SESSION_SECRET = 'x'.repeat(40);
});

describe('token sesi AUTH-01', () => {
  it('sah dan utuh', async () => expect(await verifikasi(await tandaTangani(klaim()), NOW + 60)).toEqual(klaim()));
  it('kedaluwarsa mutlak', async () => expect(await verifikasi(await tandaTangani(klaim({ ingat: true })), NOW + 8 * 3600)).toBeNull());
  it('diam > 30 menit tanpa "Ingat saya" ditolak', async () => {
    const t = await tandaTangani(klaim());
    expect(await verifikasi(t, NOW + BATAS_DIAM_SEC)).not.toBeNull();
    expect(await verifikasi(t, NOW + BATAS_DIAM_SEC + 1)).toBeNull();
  });
  it('"Ingat saya" tidak terkena batas diam', async () =>
    expect(await verifikasi(await tandaTangani(klaim({ ingat: true, exp: NOW + 7 * 86400 })), NOW + 3 * 86400)).not.toBeNull());
  it('isi yang diubah ditolak', async () => {
    const [, sig] = (await tandaTangani(klaim())).split('.');
    const palsu = Buffer.from(JSON.stringify(klaim({ role: 'ADMIN' }))).toString('base64url');
    expect(await verifikasi(`${palsu}.${sig}`, NOW)).toBeNull();
  });
  it('kunci berbeda ditolak', async () => {
    const t = await tandaTangani(klaim());
    process.env.SESSION_SECRET = 'y'.repeat(40);
    expect(await verifikasi(t, NOW)).toBeNull();
    process.env.SESSION_SECRET = 'x'.repeat(40);
  });
  it('tanpa SESSION_SECRET menolak jalan, bukan memakai kunci bawaan', async () => {
    process.env.SESSION_SECRET = '';
    await expect(tandaTangani(klaim())).rejects.toThrow('SESSION_SECRET');
    process.env.SESSION_SECRET = 'x'.repeat(40);
  });
  it('sampah', async () => {
    for (const t of [undefined, '', 'a', 'a.b', '!!!.???']) expect(await verifikasi(t, NOW)).toBeNull();
  });
});
