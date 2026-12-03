// Bantuan bersama untuk skrip kv:* (Fase 4).
// Tidak pernah mencetak URL, token, atau isi berkas .env ke mana pun.
import { existsSync, readFileSync } from 'node:fs';

/** Muat .env.local lalu .env.development.local tanpa menimpa env yang sudah ada. */
export function muatEnv(berkas = ['.env.local', '.env.development.local']) {
  for (const f of berkas) {
    if (!existsSync(f)) continue;
    for (const baris of readFileSync(f, 'utf8').split('\n')) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(baris);
      if (!m) continue;
      const [, k, mentah] = m;
      if (process.env[k] !== undefined) continue;
      process.env[k] = mentah.replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

export const AWALAN_UJI = 'phm:test';

/** Prefiks yang boleh dihapus: hanya di bawah phm:test:, kecuali diizinkan eksplisit. */
export const prefiksBuangan = (p) => p === AWALAN_UJI || p.startsWith(`${AWALAN_UJI}:`);

export function kredensial() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const dari = process.env.KV_REST_API_URL ? 'KV_REST_API_*' : 'UPSTASH_REDIS_REST_*';
  if (!url || !token) {
    console.error(
      'Kredensial Upstash tidak ditemukan.\n' +
        'Isi KV_REST_API_URL + KV_REST_API_TOKEN (atau UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)\n' +
        'di .env.local, misalnya lewat `vercel env pull .env.local`.',
    );
    process.exit(1);
  }
  return { url, token, dari };
}

/** Pemanggil REST Upstash langsung; tidak perlu mengimpor kode aplikasi. */
export function klien({ url, token }) {
  const jalan = async (...perintah) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(perintah),
    });
    if (!r.ok) throw new Error(`Upstash menjawab ${r.status} untuk ${perintah[0]}`);
    const { result, error } = await r.json();
    if (error) throw new Error(String(error));
    return result;
  };
  return {
    jalan,
    get: (k) => jalan('GET', k),
    /** SCAN, bukan KEYS: tidak memblokir server walau key-nya banyak. */
    async *telusuri(pola, batch = 200) {
      let kursor = '0';
      do {
        const [berikut, kunci] = await jalan('SCAN', kursor, 'MATCH', pola, 'COUNT', String(batch));
        kursor = String(berikut);
        if (kunci?.length) yield kunci;
      } while (kursor !== '0');
    },

    /** Semua key yang cocok, dikumpulkan lebih dulu (tanpa menghapus apa pun). */
    async kumpulkan(pola) {
      const semua = new Set();
      let kursor = '0';
      do {
        const [berikut, kunci] = await jalan('SCAN', kursor, 'MATCH', pola, 'COUNT', '200');
        kursor = String(berikut);
        for (const k of kunci ?? []) semua.add(k);
      } while (kursor !== '0');
      return [...semua];
    },

    /**
     * Hapus semua key yang cocok. Mengumpulkan dulu lalu menghapus, **tidak**
     * menghapus selagi SCAN berjalan: mengubah keyspace di tengah iterasi bisa
     * membuat kursor melewati key lain, sehingga ada sisa yang lolos. Diulang
     * sampai satu lintasan tidak menemukan apa pun lagi.
     */
    async hapusSemua(pola, maksLintasan = 5) {
      let total = 0;
      for (let i = 0; i < maksLintasan; i++) {
        const kunci = await this.kumpulkan(pola);
        if (!kunci.length) break;
        for (let j = 0; j < kunci.length; j += 100) total += Number(await jalan('DEL', ...kunci.slice(j, j + 100))) || 0;
      }
      return total;
    },
  };
}

export const punyaBendera = (nama) => process.argv.slice(2).includes(`--${nama}`);

export function nilaiBendera(nama, bawaan = null) {
  const arg = process.argv.slice(2);
  const i = arg.indexOf(`--${nama}`);
  if (i >= 0 && arg[i + 1] && !arg[i + 1].startsWith('--')) return arg[i + 1];
  const gabung = arg.find((a) => a.startsWith(`--${nama}=`));
  return gabung ? gabung.slice(nama.length + 3) : bawaan;
}

/**
 * Satu database Upstash dipakai production, preview, dan development sekaligus
 * (paket Free), jadi tidak ada cara membedakannya dari kredensial. Pemisahannya
 * hanya lewat prefiks key — itulah sebabnya skrip perusak dibatasi ke phm:test:.
 */
export const PERINGATAN_SATU_DB = 'Database Upstash ini dipakai bersama oleh production, preview, dan development.';
