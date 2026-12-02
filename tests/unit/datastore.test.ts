import { describe, expect, it } from 'vitest';
import { kosong, type DataStore } from '@/lib/data/store/driver';
import { keObjek, StoreKv, type Antrean, type KlienRedis } from '@/lib/data/store/kv';
import { StoreMemory } from '@/lib/data/store/memory';
import { dariMentah, Instans, keEntri, seedDb, selisih, VERSI_SEED } from '@/lib/data/store';
import type { Db } from '@/lib/data/store';
import { laporan } from './bantu';

/** Tiruan Redis REST yang cukup untuk perintah yang dipakai driver kv. */
class RedisPalsu implements KlienRedis {
  str = new Map<string, string>();
  hash = new Map<string, Map<string, string>>();
  perintah = 0;
  private h(k: string) {
    let m = this.hash.get(k);
    if (!m) this.hash.set(k, (m = new Map()));
    return m;
  }
  async get(k: string) {
    this.perintah++;
    return this.str.get(k) ?? null;
  }
  async set(k: string, v: string, o?: { nx?: boolean; ex?: number }) {
    this.perintah++;
    if (o?.nx && this.str.has(k)) return null;
    this.str.set(k, v);
    return 'OK';
  }
  async incr(k: string) {
    this.perintah++;
    const n = Number(this.str.get(k) ?? 0) + 1;
    this.str.set(k, String(n));
    return n;
  }
  async del(...ks: string[]) {
    this.perintah++;
    for (const k of ks) {
      this.str.delete(k);
      this.hash.delete(k);
    }
    return ks.length;
  }
  async hget(k: string, f: string) {
    this.perintah++;
    return this.hash.get(k)?.get(f) ?? null;
  }
  async hsetnx(k: string, f: string, v: string) {
    this.perintah++;
    if (this.h(k).has(f)) return 0;
    this.h(k).set(f, v);
    return 1;
  }
  async hdel(k: string, ...fs: string[]) {
    this.perintah++;
    let n = 0;
    for (const f of fs) if (this.h(k).delete(f)) n++;
    return n;
  }
  multi(): Antrean {
    const antre: (() => unknown)[] = [];
    const a: Antrean = {
      get: (k) => (antre.push(() => this.str.get(k) ?? null), a),
      incr: (k) => (antre.push(() => { const n = Number(this.str.get(k) ?? 0) + 1; this.str.set(k, String(n)); return n; }), a),
      set: (k, v) => (antre.push(() => (this.str.set(k, v), 'OK')), a),
      del: (...ks) => (antre.push(() => ks.forEach((k) => (this.str.delete(k), this.hash.delete(k)))), a),
      // Seperti klien Upstash asli tanpa deserialisasi: larik datar [field, nilai, …].
      hgetall: (k) => (antre.push(() => (this.hash.has(k) && this.hash.get(k)!.size ? [...this.hash.get(k)!].flat() : null)), a),
      hset: (k, kv) => (antre.push(() => Object.entries(kv).forEach(([f, v]) => this.h(k).set(f, v))), a),
      hdel: (k, ...fs) => (antre.push(() => fs.forEach((f) => this.h(k).delete(f))), a),
      // Satu transaksi = satu perintah HTTP; semua langkah dijalankan berurutan tanpa disela.
      exec: async <T extends unknown[]>() => (this.perintah++, antre.map((f) => f()) as T),
    };
    return a;
  }
}

function seedKecil(): Db {
  const d = dariMentah(kosong());
  d.departments.push({ id: 'engineering', name: 'Engineering', status: 'ACTIVE' });
  d.reports.push(laporan({ id: 'r1' }));
  d.settings = { webhookUrl: '', groupTarget: 'x', baseUrl: '', kritisH2Jarwo: true };
  return d;
}

const drivers: [string, () => DataStore][] = [
  ['memory', () => new StoreMemory()],
  ['kv (tiruan)', () => new StoreKv(new RedisPalsu())],
];

describe.each(drivers)('DataStore %s', (_, buat) => {
  it('isi ulang, baca, tulis per entitas, revisi naik', async () => {
    const s = buat();
    expect(await s.bacaRev()).toBe(0);
    expect(await s.versiSeed()).toBeNull();
    const data = kosong();
    data.reports = { r1: '{"a":1}', r2: '{"a":2}' };
    await s.isiUlang(data, 'v1');
    expect(await s.versiSeed()).toBe('v1');
    const rev = await s.bacaRev();
    const baru = await s.tulis([
      { koleksi: 'reports', id: 'r2', nilai: '{"a":3}' },
      { koleksi: 'reports', id: 'r1', nilai: null },
      { koleksi: 'thumbs', id: 'm1', nilai: 'data:image/png;base64,AA==' },
    ]);
    expect(baru).toBe(rev + 1);
    const { data: isi } = await s.bacaSemua();
    expect(isi.reports).toEqual({ r2: '{"a":3}' });
    expect(Object.keys(isi)).not.toContain('thumbs');
    expect(await s.bacaThumb('m1')).toBe('data:image/png;base64,AA==');
  });
  it('kunci hanya didapat satu pihak', async () => {
    const s = buat();
    expect(await s.kunci('x', 30)).toBe(true);
    expect(await s.kunci('x', 30)).toBe(false);
    await s.lepas('x');
    expect(await s.kunci('x', 30)).toBe(true);
  });
});

describe('keObjek', () => {
  it('menerima larik datar maupun objek', () => {
    expect(keObjek(['a', '1', 'b', '2'])).toEqual({ a: '1', b: '2' });
    expect(keObjek({ a: '1' })).toEqual({ a: '1' });
    expect(keObjek(null)).toEqual({});
  });
});

describe('snapshot', () => {
  it('serialisasi seed bolak-balik tanpa kehilangan data', () => {
    const d = seedDb();
    const e = keEntri(d);
    const balik = dariMentah(Object.fromEntries(Object.entries(e).map(([k, m]) => [k, Object.fromEntries(m)])) as never);
    expect(selisih(e, keEntri(balik))).toEqual([]);
    expect(balik.reports.length).toBe(d.reports.length);
    expect(balik.reportIndex.get(d.reports[0].id)).toEqual(d.reports[0]);
  });
  it('selisih hanya entitas yang berubah', () => {
    const d = seedKecil();
    const a = keEntri(d);
    d.reports[0].status = 'ON_PROGRESS';
    d.reports.push(laporan({ id: 'r2' }));
    expect(selisih(a, keEntri(d)).map((o) => `${o.koleksi}:${o.id}`)).toEqual(['reports:r1', 'reports:r2']);
  });
});

describe('dua instance berbagi satu penyimpanan (FIX-01 AC-1)', () => {
  const dua = () => {
    const redis = new RedisPalsu();
    return { redis, A: new Instans(new StoreKv(redis), seedKecil), B: new Instans(new StoreKv(redis), seedKecil) };
  };

  it('seed hanya diisi sekali walau dua instance mulai bersamaan', async () => {
    const { redis, A, B } = dua();
    await Promise.all([A.pastikan(), B.pastikan()]);
    expect(redis.str.get('phm:v1:seed:version')).toBe(VERSI_SEED);
    expect(redis.str.get('phm:v1:rev')).toBe('1');
  });

  it('laporan yang dibuat di A terlihat di B; tanpa perubahan B tidak memuat ulang', async () => {
    const { redis, A, B } = dua();
    await A.pastikan();
    await B.pastikan();
    await A.tulis(() => {
      A.db!.reports.push(laporan({ id: 'r-baru' }));
      A.db!.reportIndex.set('r-baru', A.db!.reports.at(-1)!);
    });
    const d = await B.pastikan();
    expect(d.reportIndex.has('r-baru')).toBe(true);
    const sebelum = redis.perintah;
    await B.pastikan();
    expect(redis.perintah - sebelum).toBe(1); // hanya GET rev
  });

  it('penulisan bersamaan pada entitas berbeda tidak saling menimpa', async () => {
    const { A, B } = dua();
    await A.pastikan();
    await B.pastikan();
    await Promise.all([
      A.tulis(() => void (A.db!.reports[0].status = 'ON_PROGRESS')),
      B.tulis(() => void B.db!.departments.push({ id: 'qc', name: 'QC', status: 'ACTIVE' })),
    ]);
    const C = new Instans(A.store, seedKecil);
    const d = await C.pastikan();
    expect(d.reports[0].status).toBe('ON_PROGRESS');
    expect(d.departments.map((x) => x.id)).toContain('qc');
    // A tahu ada penulis lain di sela-selanya, jadi memuat ulang.
    expect((await A.pastikan()).departments.map((x) => x.id)).toContain('qc');
  });

  it('aksi yang gagal tidak menulis setengah jadi', async () => {
    const { A } = dua();
    await A.pastikan();
    await expect(
      A.tulis(() => {
        A.db!.reports[0].status = 'CANCELLED';
        throw new Error('gagal');
      }),
    ).rejects.toThrow('gagal');
    expect((await A.pastikan()).reports[0].status).toBe('OPEN');
  });

  it('pratinjau foto ditulis terpisah dan tidak ikut dimuat', async () => {
    const { redis, A } = dua();
    await A.pastikan();
    await A.tulis(() => void A.db!.thumbs.set('m1', 'data:image/jpeg;base64,AA=='));
    expect(await A.store.bacaThumb('m1')).toBe('data:image/jpeg;base64,AA==');
    expect(redis.hash.get('phm:v1:k:thumbs')?.size).toBe(1);
    expect(A.db!.thumbs.size).toBe(0);
  });

  it('reset mengembalikan seed untuk semua instance', async () => {
    const { A, B } = dua();
    await A.pastikan();
    await A.tulis(() => void (A.db!.reports[0].status = 'CANCELLED'));
    await B.reset();
    expect((await A.pastikan()).reports[0].status).toBe('OPEN');
  });
});
