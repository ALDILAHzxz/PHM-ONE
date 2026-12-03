// Peluncur vitest yang menormalkan huruf drive pada Windows.
//
// Masalahnya: Node dan Vite memperlakukan `file:///c:/...` dan `file:///C:/...`
// sebagai dua URL modul berbeda. Bila direktori kerja memakai huruf drive kecil,
// paket `vitest` dimuat DUA KALI — satu salinan dipakai worker untuk memasang
// runner, satu lagi diimpor berkas uji, yang lalu melihat state kosong dan gagal
// dengan "Vitest failed to find the runner" sebelum satu tes pun berjalan.
//
// Beberapa shell POSIX di Windows (Git Bash, MSYS) memulai di `c:` huruf kecil,
// sementara PowerShell dan Explorer memakai `C:`. Akibatnya tes bisa "gagal
// total" atau "lulus semua" hanya karena terminal yang dipakai berbeda — galat
// yang sangat menyesatkan. Peluncur ini menghilangkan bedanya.
//
// Linux dan macOS tidak punya huruf drive, jadi di sana ini tidak berefek.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const akarProyek = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const akar = akarProyek.replace(/^([a-z]):/, (_, d) => `${d.toUpperCase()}:`);

const vitest = path.join(akar, 'node_modules', 'vitest', 'vitest.mjs');
if (!existsSync(vitest)) {
  console.error('vitest belum terpasang. Jalankan `npm ci` lebih dulu.');
  process.exit(1);
}

// Tanpa argumen berarti sekali jalan lalu keluar, bukan mode tonton.
const argumen = process.argv.slice(2);
const perintah = argumen.length ? argumen : ['run'];

const anak = spawn(process.execPath, [vitest, ...perintah], { cwd: akar, stdio: 'inherit' });
anak.on('exit', (kode, signal) => process.exit(signal ? 1 : (kode ?? 1)));
anak.on('error', (e) => {
  console.error(`Gagal menjalankan vitest: ${e.message}`);
  process.exit(1);
});
