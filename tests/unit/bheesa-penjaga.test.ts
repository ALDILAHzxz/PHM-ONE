/**
 * Penjaga struktural Bheesa. Uji di berkas ini memeriksa **kode**, bukan
 * perilaku, karena yang dijaga adalah hal-hal yang hanya bisa dilanggar dengan
 * menambah impor baru:
 *
 * - Bheesa tidak boleh punya jalan ke fungsi tulis mana pun.
 * - Fixture gaya Jarwo tidak boleh bisa dipanggil dari registri.
 * - Tidak ada permintaan ke situs Jarwo eksternal dari dalam aplikasi.
 *
 * Tanpa penjaga seperti ini, satu impor yang tampak tidak berbahaya bisa
 * mengubah asisten baca-saja menjadi asisten yang menulis.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROLES } from '@/lib/constants';
import { bolehRute } from '@/lib/auth/routes';
import { DOMAIN, DOMAIN as SEMUA_DOMAIN } from '@/lib/asisten/kebijakan';
import { ALAT, DOMAIN_ALAT } from '@/lib/asisten/niat/parse';
import { REGISTRI } from '@/lib/asisten/alat/registri';
import { PERINTAH } from '@/lib/asisten/perintah';

const AKAR = process.cwd();

function berkas(dir: string, hasil: string[] = []): string[] {
  const penuh = path.join(AKAR, dir);
  for (const nama of readdirSync(penuh)) {
    const p = path.join(penuh, nama);
    if (statSync(p).isDirectory()) berkas(path.join(dir, nama), hasil);
    else if (/[.](ts|tsx)$/.test(nama)) hasil.push(path.join(dir, nama).split(path.sep).join(String.fromCharCode(47)));
  }
  return hasil;
}

const baca = (f: string) => readFileSync(path.join(AKAR, f), 'utf8');

const BHEESA = [...berkas('src/lib/asisten'), ...berkas('src/components/asisten'), ...berkas('src/app/api/bheesa')];

describe('baca-saja', () => {
  /** Jalan ke penulisan data: layanan domain, antrean tulis, dan endpoint aksi. */
  const TERLARANG: [RegExp, string][] = [
    [/from\s+['"][^'"]*\/services\//, 'mengimpor layanan domain (lapisan tulis)'],
    [/\btulisDb\b/, 'memakai tulisDb()'],
    [/\bcekOverdueHarian\b/, 'memanggil pemeriksaan overdue harian yang menulis notifikasi'],
    [/\bberitahu\b/, 'membuat notifikasi'],
    [/\bcatatAudit\b|\bsimpanAudit\b/, 'menulis audit domain'],
    [/\/api\/aksi\//, 'memanggil endpoint aksi tulis'],
    [/\bpanggilAksi\b/, 'memakai pemanggil aksi tulis'],
    [/\bassertCan\b/, 'memakai penjaga khusus aksi tulis'],
  ];

  it('tidak ada berkas Bheesa yang mengimpor jalur tulis', () => {
    const pelanggaran: string[] = [];
    for (const f of BHEESA) {
      const isi = baca(f);
      for (const [re, alasan] of TERLARANG) if (re.test(isi)) pelanggaran.push(`${f}: ${alasan}`);
    }
    expect(pelanggaran).toEqual([]);
  });

  it('adapter tidak membaca koleksi domain langsung dari snapshot', () => {
    // db() memberi SELURUH snapshot tanpa filter: padanan "SQL bebas" di
    // arsitektur tanpa SQL. Ia hanya boleh dipakai untuk master data yang
    // memang publik bagi semua pengguna (nama departemen, mesin, kategori,
    // nama orang). Koleksi domain wajib lewat repository, karena di situlah
    // lingkup baris diterapkan.
    const isi = baca('src/lib/asisten/sumber/proto.ts');
    const domain = new RegExp(
      '\\bd[.](reports|reportIndex|pos|jarwo|notifications|notifPrefs|audit|credentials|history|media|reactions|subscriptions|settings|thumbs|attempts)\\b',
      'g',
    );
    expect([...isi.matchAll(domain)].map((m) => m[1])).toEqual([]);
    // Yang tersisa hanya master data.
    const dipakai = [...isi.matchAll(new RegExp('\\bd[.](\\w+)', 'g'))].map((m) => m[1]);
    expect(new Set(dipakai)).toEqual(new Set(['categories', 'machines', 'users']));
  });

  it('endpoint memakai jalur sesi tanpa efek tulis', () => {
    const isi = baca('src/app/api/bheesa/route.ts');
    expect(isi).toMatch(/getUserBaca\(\)/);
    expect(isi).not.toMatch(/\bgetUser\(\)/);
    expect(isi).toMatch(/no-store/);
  });

  it('jawaban tidak di-cache lintas pengguna', () => {
    expect(baca('src/app/api/bheesa/route.ts')).toMatch(/force-dynamic/);
  });
});

describe('sumber luar', () => {
  const DILARANG = ['phmjarwo-dasbor.netlify.app', 'phmlaporanharian.tech', 'netlify.app'];

  it('tidak ada rujukan ke situs Jarwo eksternal di seluruh src/', () => {
    const pelanggaran: string[] = [];
    for (const f of berkas('src')) {
      const isi = baca(f);
      for (const d of DILARANG) if (isi.includes(d)) pelanggaran.push(`${f}: ${d}`);
    }
    expect(pelanggaran).toEqual([]);
  });

  it('Bheesa hanya memanggil endpoint internalnya sendiri', () => {
    for (const f of BHEESA) {
      const url = [...baca(f).matchAll(/fetch\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const u of url) expect(u.startsWith('/api/bheesa'), `${f} memanggil ${u}`).toBe(true);
    }
  });
});

describe('registri', () => {
  it('fixture gaya Jarwo tidak bisa dipanggil dari registri', () => {
    // Komentar boleh menyebutnya; yang dilarang adalah mengimpornya, karena
    // impor itulah yang membuatnya bisa dipanggil.
    for (const f of BHEESA) {
      if (f.includes('sumber/jarwo-gaya')) continue;
      const impor = [...baca(f).matchAll(new RegExp('from\\s+[\'"]([^\'"]+)[\'"]', 'g'))].map((m) => m[1]);
      expect(impor.filter((x) => x.includes('jarwo-gaya')), `${f} mengimpor fixture gaya Jarwo`).toEqual([]);
    }
  });

  it('setiap tool terdaftar dan domainnya konsisten dengan pengenal niat', () => {
    expect(Object.keys(REGISTRI).sort()).toEqual([...ALAT].sort());
    for (const nama of ALAT) expect(REGISTRI[nama].domain).toBe(DOMAIN_ALAT[nama]);
  });

  it('setiap domain kebijakan punya setidaknya satu tool', () => {
    const terpakai = new Set(Object.values(REGISTRI).map((a) => a.domain));
    for (const d of SEMUA_DOMAIN) expect(terpakai.has(d), `domain ${d} tanpa tool`).toBe(true);
  });

  it('setiap perintah menu menunjuk domain yang dikenal', () => {
    for (const p of PERINTAH) if (p.domain) expect(DOMAIN).toContain(p.domain);
  });
});

describe('rute', () => {
  it('/bheesa terbuka untuk semua role; penyaringan terjadi di dalam jawabannya', () => {
    for (const role of ROLES) expect(bolehRute('/bheesa', { role, canManagePo: false })).toBe(true);
  });
});
