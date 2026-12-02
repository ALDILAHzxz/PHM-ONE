/**
 * Tiruan Redis REST yang cukup untuk perintah yang dipakai driver kv.
 * Dipakai dua suite: datastore.test.ts dan kontrak-store.test.ts.
 */
import type { Antrean, KlienRedis } from '@/lib/data/store/kv';

export class RedisPalsu implements KlienRedis {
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
