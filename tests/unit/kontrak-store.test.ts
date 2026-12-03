/**
 * Uji kontrak store (Fase 5.1). Dijalankan untuk **dua** driver:
 *
 * - `memory` dan `kv (tiruan)` selalu jalan, tanpa jaringan.
 * - `kv (sungguhan)` hanya jalan bila diminta eksplisit:
 *     KV_TEST=1 + kredensial Upstash.
 *   Tanpa itu suite-nya dilewati dengan pesan, bukan gagal.
 *
 * Hanya ada satu database Upstash (paket Free) yang dipakai bersama production,
 * preview, dan development, jadi uji terhadap KV sungguhan WAJIB memakai prefiks
 * di bawah `phm:test:` — satu prefiks acak per proses — dan membersihkannya
 * sendiri setelah selesai. Tidak ada satu pun uji di berkas ini yang menyentuh
 * prefiks data sungguhan (`phm:v1:`).
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { kosong, type DataStore } from '@/lib/data/store/driver';
import { AWALAN_UJI, prefiksUji, StoreKv, type KlienRedis } from '@/lib/data/store/kv';
import { StoreMemory } from '@/lib/data/store/memory';
import { dariMentah, Instans, keEntri, type Db } from '@/lib/data/store';
import { laporan, user } from './bantu';
import { RedisPalsu } from './redis-palsu';

// --- Pemilihan driver ------------------------------------------------------------

/**
 * Vitest tidak memuat `.env.local` ke `process.env`, jadi kredensial dibaca
 * sendiri — **hanya kunci KV**. Sengaja tidak memuat seluruh berkas: `DEMO_MODE`
 * dan kawan-kawannya mengubah hasil `seedDb()` dan bisa menggagalkan uji lain.
 */
function dariEnvLocal(nama: string[]): Record<string, string> {
  const keluar: Record<string, string> = {};
  try {
    const isi = readFileSync('.env.local', 'utf8');
    for (const baris of isi.split('\n')) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(baris);
      if (m && nama.includes(m[1])) keluar[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch {
    /* tidak ada .env.local: biarkan kosong */
  }
  return keluar;
}

const kredensial = () => {
  const lokal = dariEnvLocal(['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']);
  const ambil = (k: string) => process.env[k] || lokal[k];
  const url = ambil('KV_REST_API_URL') || ambil('UPSTASH_REDIS_REST_URL');
  const token = ambil('KV_REST_API_TOKEN') || ambil('UPSTASH_REDIS_REST_TOKEN');
  return url && token ? { url, token } : null;
};

const kvSungguhan = process.env.KV_TEST === '1' ? kredensial() : null;
/** Prefiks acak per proses; dibuang di akhir. */
const AWALAN_PROSES = `${AWALAN_UJI}:${randomUUID()}`;
const bersihkan: (() => Promise<void>)[] = [];

function klienAsli(k: { url: string; token: string }): KlienRedis {
  const jalan = async (...cmd: string[]) => {
    const r = await fetch(k.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    const { result, error } = (await r.json()) as { result?: unknown; error?: string };
    if (error) throw new Error(error);
    return result;
  };
  const antre: (() => Promise<unknown>)[] = [];
  const buatAntrean = () => {
    const a = {
      get: (key: string) => (antre.push(() => jalan('GET', key)), a),
      incr: (key: string) => (antre.push(() => jalan('INCR', key)), a),
      set: (key: string, v: string) => (antre.push(() => jalan('SET', key, v)), a),
      del: (...keys: string[]) => (antre.push(() => jalan('DEL', ...keys)), a),
      hgetall: (key: string) => (antre.push(() => jalan('HGETALL', key)), a),
      hset: (key: string, kv: Record<string, string>) => (antre.push(() => jalan('HSET', key, ...Object.entries(kv).flat())), a),
      hdel: (key: string, ...f: string[]) => (antre.push(() => jalan('HDEL', key, ...f)), a),
      exec: async <T extends unknown[]>() => {
        const ops = antre.splice(0);
        const hasil: unknown[] = [];
        for (const op of ops) hasil.push(await op());
        return hasil as T;
      },
    };
    return a;
  };
  return {
    get: (key) => jalan('GET', key) as Promise<string | number | null>,
    set: (key, v, o) =>
      jalan('SET', key, v, ...(o?.nx ? ['NX'] : []), ...(o?.ex ? ['EX', String(o.ex)] : [])) as Promise<string | null>,
    incr: (key) => jalan('INCR', key) as Promise<number>,
    del: (...keys) => jalan('DEL', ...keys) as Promise<number>,
    hget: (key, f) => jalan('HGET', key, f) as Promise<string | null>,
    hsetnx: (key, f, v) => jalan('HSETNX', key, f, v) as Promise<number>,
    hdel: (key, ...f) => jalan('HDEL', key, ...f) as Promise<number>,
    multi: buatAntrean,
  };
}

/** Setiap uji memakai prefiks sendiri agar tidak saling mengganggu. */
function storeKvAsli(nama: string): StoreKv {
  const k = kvSungguhan!;
  const awalan = `${AWALAN_PROSES}:${nama}`;
  expect(prefiksUji(awalan)).toBe(true); // penjaga: jangan pernah keluar dari phm:test:
  const r = klienAsli(k);

  const scan = async (kursor: string) =>
    (
      await (
        await fetch(k.url, {
          method: 'POST',
          headers: { authorization: `Bearer ${k.token}`, 'content-type': 'application/json' },
          body: JSON.stringify(['SCAN', kursor, 'MATCH', `${awalan}:*`, 'COUNT', '200']),
        })
      ).json()
    ).result as [string, string[]];

  bersihkan.push(async () => {
    // Kumpulkan dulu, hapus kemudian: menghapus selagi SCAN berjalan bisa
    // membuat kursor melewati key lain sehingga ada sisa yang lolos. Diulang
    // sampai satu lintasan bersih.
    for (let lintasan = 0; lintasan < 5; lintasan++) {
      const kunci = new Set<string>();
      let kursor = '0';
      do {
        const [berikut, ketemu] = await scan(kursor);
        kursor = String(berikut);
        for (const x of ketemu ?? []) kunci.add(x);
      } while (kursor !== '0');
      if (!kunci.size) return;
      await r.del(...kunci);
    }
  });
  return new StoreKv(r, awalan);
}

afterAll(async () => {
  // Satu pembersihan yang gagal tidak boleh membatalkan sisanya.
  const galat: unknown[] = [];
  for (const f of bersihkan) await f().catch((e) => galat.push(e));
  if (galat.length) throw new Error(`${galat.length} pembersihan gagal: ${galat.map(String).join('; ')}`);
});

type Buat = (nama: string) => DataStore;
const drivers: [string, Buat][] = [
  ['memory', () => new StoreMemory()],
  ['kv (tiruan)', () => new StoreKv(new RedisPalsu(), `${AWALAN_UJI}:tiruan`)],
];
if (kvSungguhan) drivers.push(['kv (sungguhan)', (nama) => storeKvAsli(nama)]);
else
  describe.skip('kontrak store — kv (sungguhan)', () => {
    it('dilewati: butuh KV_TEST=1 dan kredensial Upstash', () => undefined);
  });

/** Instance baru yang berbagi penyimpanan yang sama persis. */
const lagi = (s: DataStore, seed: () => Db) => new Instans(s, seed);

function seedKecil(): Db {
  const d = dariMentah(kosong());
  d.departments.push({ id: 'produksi', name: 'Produksi', status: 'ACTIVE' });
  d.departments.push({ id: 'engineering', name: 'Engineering', status: 'ACTIVE' });
  d.settings = { webhookUrl: '', groupTarget: 'x', baseUrl: '', kritisH2Jarwo: true };
  return d;
}

// --- Suite -----------------------------------------------------------------------

describe.each(drivers)('kontrak store — %s', (nama, buat) => {
  const bisaDibagi = nama !== 'memory';

  it('pengguna baru terbaca dari instance store yang baru', async () => {
    const s = buat('user-persist');
    const A = lagi(s, seedKecil);
    await A.pastikan();
    await A.tulis(() => void A.db!.users.push(user('u-baru', 'KARYAWAN', 'produksi')));

    // Instance kedua: snapshot sendiri, penyimpanan sama.
    const B = lagi(s, seedKecil);
    expect((await B.pastikan()).users.map((x) => x.id)).toContain('u-baru');
  });

  it('dua klaim NIK bersamaan: hanya satu yang berhasil', async () => {
    const s = buat('nik-bersamaan');
    const hasil = await Promise.all([s.klaimUnik('nik', 'phm-001', 'u-a'), s.klaimUnik('nik', 'phm-001', 'u-b')]);
    // Satu mendapat null (berhasil), satu mendapat id pemegangnya.
    expect(hasil.filter((x) => x === null)).toHaveLength(1);
    const kalah = hasil.find((x) => x !== null);
    expect(['u-a', 'u-b']).toContain(kalah);
  });

  it('klaim ulang oleh pemegang yang sama bukan konflik', async () => {
    const s = buat('nik-idempoten');
    expect(await s.klaimUnik('nik', 'phm-002', 'u-a')).toBeNull();
    expect(await s.klaimUnik('nik', 'phm-002', 'u-a')).toBeNull();
    expect(await s.klaimUnik('nik', 'phm-002', 'u-lain')).toBe('u-a');
  });

  it('laporan yang dibuat PIC A terbaca oleh instance lain (PIC B)', async () => {
    const s = buat('dpr-lintas');
    const A = lagi(s, seedKecil);
    await A.pastikan();
    await A.tulis(() => {
      const r = laporan({ id: 'r-lintas', reportNumber: 'DPR-202612-0099', createdById: 'u-a', picUserIds: ['u-b'] });
      A.db!.reports.push(r);
      A.db!.reportIndex.set(r.id, r);
    });

    const B = lagi(s, seedKecil);
    const d = await B.pastikan();
    expect(d.reportIndex.get('r-lintas')?.reportNumber).toBe('DPR-202612-0099');
    expect(d.reportIndex.get('r-lintas')?.picUserIds).toContain('u-b');
  });

  it('20 nomor urut bersamaan: 20 nomor unik, tidak ada yang hilang', async () => {
    const s = buat('urut-20');
    const nomor = await Promise.all(Array.from({ length: 20 }, () => s.nomorUrut('dpr:202612')));
    expect(new Set(nomor).size).toBe(20);
    expect([...nomor].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('nilai awal counter hanya dipasang sekali', async () => {
    const s = buat('urut-mulai');
    // Nomor terbesar yang sudah dipakai = 10, jadi nomor berikutnya 11 lalu 12.
    expect(await s.nomorUrut('dpr:202601', 10)).toBe(11);
    expect(await s.nomorUrut('dpr:202601', 10)).toBe(12);
    // Nilai `mulai` yang lebih kecil tidak boleh menurunkan counter.
    expect(await s.nomorUrut('dpr:202601', 5)).toBe(13);
  });

  it('semua notifikasi ditandai dibaca, terbaca dari instance baru', async () => {
    const s = buat('notif-dibaca');
    const seed = (): Db => {
      const d = seedKecil();
      d.notifications.push(
        { id: 'n1', userId: 'u-a', type: 'STATUS_CHANGED', reason: 'r', title: 't1', body: 'b', readAt: null, createdAt: '2026-12-01T01:00:00.000Z' },
        { id: 'n2', userId: 'u-a', type: 'STATUS_CHANGED', reason: 'r', title: 't2', body: 'b', readAt: null, createdAt: '2026-12-01T02:00:00.000Z' },
      );
      return d;
    };
    const A = lagi(s, seed);
    await A.pastikan();
    const now = '2026-12-02T03:00:00.000Z';
    await A.tulis(() => {
      for (const n of A.db!.notifications) if (n.userId === 'u-a') n.readAt = now;
    });

    const B = lagi(s, seed);
    const d = await B.pastikan();
    expect(d.notifications.filter((n) => n.userId === 'u-a')).toHaveLength(2);
    expect(d.notifications.every((n) => n.readAt === now)).toBe(true);
  });

  it('seed dijalankan dua kali: data tidak tertimpa', async () => {
    const s = buat('seed-sekali');
    const A = lagi(s, seedKecil);
    await A.pastikan();
    await A.tulis(() => void A.db!.users.push(user('u-sesudah-seed', 'KARYAWAN', 'produksi')));

    // Instance baru memuat; seed TIDAK boleh jalan lagi karena penanda sudah ada.
    const B = lagi(s, seedKecil);
    const d = await B.pastikan();
    expect(d.users.map((x) => x.id)).toContain('u-sesudah-seed');
    expect(await s.versiSeed()).not.toBeNull();
  });

  it('dua instance mulai bersamaan: seed tetap sekali', async () => {
    const s = buat('seed-balapan');
    const A = lagi(s, seedKecil);
    const B = lagi(s, seedKecil);
    await Promise.all([A.pastikan(), B.pastikan()]);
    // Dua departemen seed, bukan empat.
    expect((await lagi(s, seedKecil).pastikan()).departments).toHaveLength(2);
  });

  it(`penulisan pada entitas berbeda tidak saling menimpa${bisaDibagi ? '' : ' (satu proses)'}`, async () => {
    const s = buat('tulis-paralel');
    const A = lagi(s, seedKecil);
    const B = lagi(s, seedKecil);
    await A.pastikan();
    await B.pastikan();
    await Promise.all([
      A.tulis(() => void A.db!.users.push(user('u-dari-a', 'KARYAWAN', 'produksi'))),
      B.tulis(() => void B.db!.departments.push({ id: 'qc', name: 'QC', status: 'ACTIVE' })),
    ]);
    const d = await lagi(s, seedKecil).pastikan();
    expect(d.users.map((x) => x.id)).toContain('u-dari-a');
    expect(d.departments.map((x) => x.id)).toContain('qc');
  });

  it('snapshot bolak-balik tanpa kehilangan data', async () => {
    const s = buat('bolak-balik');
    const A = lagi(s, seedKecil);
    await A.pastikan();
    await A.tulis(() => {
      const r = laporan({ id: 'r-versi', version: 7 });
      A.db!.reports.push(r);
      A.db!.reportIndex.set(r.id, r);
    });
    const d = await lagi(s, seedKecil).pastikan();
    // `version` ikut tersimpan: dasar penolakan perubahan yang bertabrakan.
    expect(d.reportIndex.get('r-versi')?.version).toBe(7);
    expect(keEntri(d).reports.has('r-versi')).toBe(true);
  });
});
