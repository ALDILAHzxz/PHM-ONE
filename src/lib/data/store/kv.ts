import { KOLEKSI, kosong, RUANG_UNIK, type DataMentah, type DataStore, type KoleksiTulis, type Operasi } from './driver';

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
  incr(key: string): Promise<number>;
  del(...keys: string[]): Promise<number>;
  hget(key: string, field: string): Promise<string | null>;
  hsetnx(key: string, field: string, value: string): Promise<number>;
  hdel(key: string, ...fields: string[]): Promise<number>;
  multi(): Antrean;
}

/** Prefiks bawaan data sungguhan. Uji otomatis memakai `phm:test:…` (lihat `prefiksKv`). */
export const AWALAN_BAWAAN = 'phm:v1';

/** Semua key yang dipakai driver, diturunkan dari satu prefiks. */
export function kunciKv(awalan: string) {
  return {
    rev: `${awalan}:rev`,
    seed: `${awalan}:seed:version`,
    koleksi: (k: KoleksiTulis) => `${awalan}:k:${k}`,
    kunci: (n: string) => `${awalan}:lock:${n}`,
    urut: (n: string) => `${awalan}:seq:${n}`,
    unik: (r: string) => `${awalan}:uniq:${r}`,
  };
}

/** Batas kasar isi satu transaksi agar aman terhadap batas ukuran permintaan Upstash. */
const MAKS_BYTE = 700_000;

/** Driver Upstash Redis (REST). Satu hash per koleksi, satu field per entitas. */
export class StoreKv implements DataStore {
  readonly jenis = 'kv' as const;
  private readonly K: ReturnType<typeof kunciKv>;

  constructor(
    private r: KlienRedis,
    readonly awalan: string = AWALAN_BAWAAN,
  ) {
    this.K = kunciKv(awalan);
  }

  async bacaRev() {
    return Number((await this.r.get(this.K.rev)) ?? 0);
  }

  async bacaSemua() {
    const K = this.K;
    const m = this.r.multi().get(K.rev);
    for (const k of KOLEKSI) m.hgetall(K.koleksi(k));
    const [rev, ...isi] = await m.exec<[string | number | null, ...unknown[]]>();
    const data = kosong();
    KOLEKSI.forEach((k, i) => (data[k] = keObjek(isi[i])));
    return { rev: Number(rev ?? 0), data };
  }

  /** Dikelompokkan per koleksi; dipecah bila terlalu besar, revisi naik di potongan terakhir. */
  async tulis(ops: Operasi[]) {
    const K = this.K;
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
    const v = await this.r.get(this.K.seed);
    return v === null ? null : String(v);
  }

  async isiUlang(data: DataMentah, versi: string) {
    const K = this.K;
    // Klaim unik milik entitas lama tidak boleh bertahan setelah reset.
    await this.r.del(...[...KOLEKSI, 'thumbs' as const].map(K.koleksi), ...RUANG_UNIK.map(K.unik));
    const ops: Operasi[] = KOLEKSI.flatMap((k) => Object.entries(data[k]).map(([id, nilai]) => ({ koleksi: k, id, nilai })));
    const rev = await this.tulis(ops);
    await this.r.set(K.seed, versi);
    return rev;
  }

  async kunci(nama: string, detik: number) {
    return (await this.r.set(this.K.kunci(nama), String(Date.now()), { nx: true, ex: detik })) === 'OK';
  }

  async lepas(nama: string) {
    await this.r.del(this.K.kunci(nama));
  }

  async bacaThumb(id: string) {
    return this.r.hget(this.K.koleksi('thumbs'), id);
  }

  /**
   * Nomor urut lewat INCR, bukan `maks + 1` dari data yang dibaca (perintah §2.2).
   * `mulai` hanya dipakai sekali per counter, lewat SET NX, agar nomor tidak
   * bertabrakan dengan data seed yang sudah memakai nomor tertentu.
   */
  async nomorUrut(nama: string, mulai = 0) {
    const k = this.K.urut(nama);
    if (mulai > 0) await this.r.set(k, String(mulai), { nx: true });
    return Number(await this.r.incr(k));
  }

  /** HSETNX: pemenang pertama memegang kunci. Mengembalikan pemegang lama bila sudah terisi. */
  async klaimUnik(ruang: string, kunci: string, nilai: string) {
    const k = this.K.unik(ruang);
    if ((await this.r.hsetnx(k, kunci, nilai)) === 1) return null;
    const lama = await this.r.hget(k, kunci);
    // Pemegangnya ternyata dirinya sendiri (mis. permintaan diulang): bukan konflik.
    return lama === nilai ? null : lama;
  }

  async lepasUnik(ruang: string, kunci: string) {
    await this.r.hdel(this.K.unik(ruang), kunci);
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

/**
 * Pasangan nama env yang dikenali, berurutan. Integrasi Upstash di Vercel
 * Marketplace memakai salah satunya tergantung cara database dihubungkan, jadi
 * keduanya diterima dan tidak perlu diseragamkan di dashboard.
 */
export const NAMA_ENV_KV = [
  ['KV_REST_API_URL', 'KV_REST_API_TOKEN'],
  ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
] as const;

/**
 * URL/token Upstash beserta **nama** env yang terpakai. Nama itu dilaporkan
 * `/api/health/storage` untuk diagnosis; nilainya tidak pernah dikembalikan ke
 * luar modul ini.
 */
export function kredensialKv(): { url: string; token: string; dari: string } | null {
  for (const [namaUrl, namaToken] of NAMA_ENV_KV) {
    const url = process.env[namaUrl];
    const token = process.env[namaToken];
    if (url && token) return { url, token, dari: `${namaUrl} + ${namaToken}` };
  }
  return null;
}

/** Nama env KV yang terisi separuh — penyebab salah konfigurasi yang paling sering. */
export function kvSeparuh(): string[] {
  return NAMA_ENV_KV.flatMap(([u, t]) => {
    const adaU = Boolean(process.env[u]);
    const adaT = Boolean(process.env[t]);
    return adaU !== adaT ? [adaU ? `${u} ada tetapi ${t} kosong` : `${t} ada tetapi ${u} kosong`] : [];
  });
}

/**
 * Prefiks key. Uji dan simulasi multi-instance memakai `KV_PREFIX` agar tidak
 * menyentuh data sungguhan — satu database Upstash dipakai bersama (paket Free),
 * jadi pemisahan hanya lewat prefiks. Titik dua di ujung dibuang supaya
 * `phm:test:` dan `phm:test` menghasilkan key yang sama bentuknya.
 */
export function prefiksKv(): string {
  const p = (process.env.KV_PREFIX ?? '').trim().replace(/:+$/, '');
  return p || AWALAN_BAWAAN;
}

/** Prefiks yang disediakan untuk data buangan: boleh dihapus `kv:reset`. */
export const AWALAN_UJI = 'phm:test';
export const prefiksUji = (p: string) => p === AWALAN_UJI || p.startsWith(`${AWALAN_UJI}:`);
