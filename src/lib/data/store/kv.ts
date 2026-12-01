import { KOLEKSI, kosong, type DataMentah, type DataStore, type KoleksiTulis, type Operasi } from './driver';

/**
 * Bagian kecil dari klien `@upstash/redis` yang dipakai. Dipisah agar driver bisa
 * diuji dengan tiruan tanpa jaringan.
 */
export interface Antrean {
  get(key: string): Antrean;
  incr(key: string): Antrean;
  set(key: string, value: string): Antrean;
  del(...keys: string[]): Antrean;
  hgetall(key: string): Antrean;
  hset(key: string, kv: Record<string, string>): Antrean;
  hdel(key: string, ...fields: string[]): Antrean;
  exec<T extends unknown[] = unknown[]>(): Promise<T>;
}

export interface KlienRedis {
  get(key: string): Promise<string | number | null>;
  set(key: string, value: string, opts?: { nx?: boolean; ex?: number }): Promise<string | null>;
  del(...keys: string[]): Promise<number>;
  hget(key: string, field: string): Promise<string | null>;
  multi(): Antrean;
}

const AWALAN = 'phm:v1';
const K = {
  rev: `${AWALAN}:rev`,
  seed: `${AWALAN}:seed:version`,
  koleksi: (k: KoleksiTulis) => `${AWALAN}:k:${k}`,
  kunci: (n: string) => `${AWALAN}:lock:${n}`,
};

/** Batas kasar isi satu transaksi agar aman terhadap batas ukuran permintaan Upstash. */
const MAKS_BYTE = 700_000;

/** Driver Upstash Redis (REST). Satu hash per koleksi, satu field per entitas. */
export class StoreKv implements DataStore {
  readonly jenis = 'kv' as const;
  constructor(private r: KlienRedis) {}

  async bacaRev() {
    return Number((await this.r.get(K.rev)) ?? 0);
  }

  async bacaSemua() {
    const m = this.r.multi().get(K.rev);
    for (const k of KOLEKSI) m.hgetall(K.koleksi(k));
    const [rev, ...isi] = await m.exec<[string | number | null, ...unknown[]]>();
    const data = kosong();
    KOLEKSI.forEach((k, i) => (data[k] = keObjek(isi[i])));
    return { rev: Number(rev ?? 0), data };
  }

  /** Dikelompokkan per koleksi; dipecah bila terlalu besar, revisi naik di potongan terakhir. */
  async tulis(ops: Operasi[]) {
    const potongan: Operasi[][] = [[]];
    let ukuran = 0;
    for (const o of ops) {
      const n = o.id.length + (o.nilai?.length ?? 0);
      if (ukuran + n > MAKS_BYTE && potongan[potongan.length - 1].length) {
        potongan.push([]);
        ukuran = 0;
      }
      potongan[potongan.length - 1].push(o);
      ukuran += n;
    }
    let rev = 0;
    for (const [i, p] of potongan.entries()) {
      const m = this.r.multi();
      const set = new Map<KoleksiTulis, Record<string, string>>();
      const hapus = new Map<KoleksiTulis, string[]>();
      for (const o of p) {
        if (o.nilai === null) hapus.set(o.koleksi, [...(hapus.get(o.koleksi) ?? []), o.id]);
        else (set.get(o.koleksi) ?? set.set(o.koleksi, {}).get(o.koleksi)!)[o.id] = o.nilai;
      }
      for (const [k, kv] of set) m.hset(K.koleksi(k), kv);
      for (const [k, ids] of hapus) m.hdel(K.koleksi(k), ...ids);
      const akhir = i === potongan.length - 1;
      if (akhir) m.incr(K.rev);
      const hasil = await m.exec();
      if (akhir) rev = Number(hasil[hasil.length - 1]);
    }
    return rev;
  }

  async versiSeed() {
    const v = await this.r.get(K.seed);
    return v === null ? null : String(v);
  }

  async isiUlang(data: DataMentah, versi: string) {
    await this.r.del(...[...KOLEKSI, 'thumbs' as const].map(K.koleksi));
    const ops: Operasi[] = KOLEKSI.flatMap((k) => Object.entries(data[k]).map(([id, nilai]) => ({ koleksi: k, id, nilai })));
    const rev = await this.tulis(ops);
    await this.r.set(K.seed, versi);
    return rev;
  }

  async kunci(nama: string, detik: number) {
    return (await this.r.set(K.kunci(nama), String(Date.now()), { nx: true, ex: detik })) === 'OK';
  }

  async lepas(nama: string) {
    await this.r.del(K.kunci(nama));
  }

  async bacaThumb(id: string) {
    return this.r.hget(K.koleksi('thumbs'), id);
  }
}

/**
 * HGETALL dari klien Upstash dengan `automaticDeserialization: false` berupa
 * larik datar [field, nilai, …]; versi lain berupa objek. Terima keduanya.
 */
export function keObjek(v: unknown): Record<string, string> {
  if (!v) return {};
  if (Array.isArray(v)) {
    const o: Record<string, string> = {};
    for (let i = 0; i + 1 < v.length; i += 2) o[String(v[i])] = String(v[i + 1]);
    return o;
  }
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, String(x)]));
}

/** URL/token dari integrasi Vercel (KV_*) atau Upstash langsung (UPSTASH_*). */
export function kredensialKv(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}
