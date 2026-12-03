// kv:reset — hapus key buangan di Upstash (Fase 4.2).
//
// Memakai SCAN, bukan KEYS, dan tidak pernah FLUSHDB. Secara bawaan hanya mau
// menghapus prefiks di bawah `phm:test:`, karena satu database Upstash dipakai
// bersama oleh production, preview, dan development: menghapus `phm:v1:` di sini
// berarti menghapus data production.
//
// Pemakaian:
//   npm run kv:reset -- --confirm                     hapus phm:test:*
//   npm run kv:reset -- --confirm --prefix phm:test:sim
//   npm run kv:reset -- --confirm --prefix phm:v1 --allow-production   (merusak)
import { klien, kredensial, muatEnv, nilaiBendera, punyaBendera, PERINGATAN_SATU_DB, prefiksBuangan, AWALAN_UJI } from './kv-bantu.mjs';

muatEnv();

const prefiks = String(nilaiBendera('prefix', AWALAN_UJI)).replace(/:+$/, '');
const izinProduksi = punyaBendera('allow-production');

if (!punyaBendera('confirm')) {
  console.error('Butuh --confirm. Contoh: npm run kv:reset -- --confirm');
  process.exit(1);
}

if (!prefiksBuangan(prefiks) && !izinProduksi) {
  console.error(
    `Menolak menghapus prefiks "${prefiks}:*".\n` +
      `${PERINGATAN_SATU_DB}\n` +
      `Skrip ini hanya menghapus di bawah "${AWALAN_UJI}:".\n` +
      'Bila Anda benar-benar ingin menghapus data sungguhan, tambahkan --allow-production.',
  );
  process.exit(1);
}

const k = klien(kredensial());
const pola = `${prefiks}:*`;

if (!prefiksBuangan(prefiks)) {
  console.warn(`PERINGATAN: menghapus DATA SUNGGUHAN pada "${pola}". ${PERINGATAN_SATU_DB}`);
}

const total = await k.hapusSemua(pola);
const sisa = await k.kumpulkan(pola);

console.log(total ? `Terhapus ${total} key pada "${pola}".` : `Tidak ada key yang cocok "${pola}". Tidak ada yang diubah.`);
if (sisa.length) {
  console.error(`Masih ada ${sisa.length} key pada "${pola}" setelah beberapa lintasan. Jalankan ulang perintah ini.`);
  process.exit(1);
}
