// kv:seed — periksa penanda seed di Upstash, tanpa pernah menimpa data (Fase 4.1).
//
// Catatan jujur soal lingkup: skrip ini TIDAK menyalin ulang data demo dari
// `seedDb()`. Modul itu ada di `src/lib/data/store/index.ts`, yang mengimpor
// `server-only` (tidak ter-resolve di luar Next) dan memakai parameter property
// TypeScript (tidak bisa dijalankan Node dengan strip-only). Menjalankannya dari
// skrip berarti menambah transpiler sebagai dependensi — dan hasilnya pun hanya
// menduplikasi apa yang aplikasi sudah lakukan dengan aman:
//
//   Permintaan pertama ke database yang masih kosong mengisi data demo sendiri,
//   dikunci `SET phm:v1:lock:seed NX EX 60` lalu diperiksa ulang terhadap
//   `phm:v1:seed:version`, sehingga seed tidak pernah jalan dua kali dan tidak
//   pernah menimpa data yang sudah ada (lihat Instans.isiSeedSekali()).
//
// Jadi skrip ini memverifikasi keadaan itu dan memberi tahu langkah berikutnya.
// Ia hanya membaca; tidak ada perintah tulis sama sekali.
//
// Pemakaian:
//   npm run kv:seed
//   npm run kv:seed -- --prefix phm:test:sim
import { klien, kredensial, muatEnv, nilaiBendera, punyaBendera, PERINGATAN_SATU_DB } from './kv-bantu.mjs';

muatEnv();

const prefiks = String(nilaiBendera('prefix', 'phm:v1')).replace(/:+$/, '');
const produksi = prefiks === 'phm:v1';

if (produksi && !punyaBendera('allow-production')) {
  console.error(
    `Prefiks "${prefiks}" adalah data sungguhan. ${PERINGATAN_SATU_DB}\n` +
      'Skrip ini hanya membaca, tetapi tetap meminta --allow-production agar\n' +
      'Anda sadar sedang melihat database yang dipakai production.\n' +
      'Untuk memeriksa data uji: npm run kv:seed -- --prefix phm:test:sim',
  );
  process.exit(1);
}

const k = klien(kredensial());
const versi = await k.get(`${prefiks}:seed:version`);
const rev = await k.get(`${prefiks}:rev`);

if (versi) {
  console.log(`Seed sudah ada pada "${prefiks}" (versi ${versi}, revisi ${rev ?? 0}). Tidak ada yang diubah.`);
  console.log('Untuk mengosongkan data uji: npm run kv:reset -- --confirm --prefix <prefiks-uji>');
} else {
  console.log(`Belum ada seed pada "${prefiks}".`);
  console.log('Aplikasi akan mengisinya sendiri pada permintaan pertama, dikunci SET NX,');
  console.log('jadi tidak perlu langkah manual dan data yang sudah ada tidak akan tertimpa.');
  console.log('Buka /api/health/storage di deployment terkait untuk memicu dan memastikan drivernya kv.');
}
