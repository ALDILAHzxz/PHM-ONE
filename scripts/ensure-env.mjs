// Memastikan SESSION_SECRET tersedia tanpa pernah menaruhnya di repositori.
// Dijalankan sebelum dev/build (bukan lewat hook npm, karena .npmrc mengaktifkan
// ignore-scripts). Tidak menimpa nilai yang sudah ada.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const FILE = '.env.local';
const isi = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
const ada = (kunci) => Boolean(process.env[kunci]) || new RegExp(`^${kunci}=.+`, 'm').test(isi);

let tambahan = '';
if (!ada('SESSION_SECRET')) tambahan += `SESSION_SECRET=${randomBytes(32).toString('hex')}\n`;

// DEMO_MODE hanya dinyalakan otomatis di komputer pengembang. Di CI/Vercel
// nilainya harus ditetapkan secara eksplisit; bila tidak, mode demo mati.
const lokal = !process.env.CI && !process.env.VERCEL;
if (lokal && process.env.DEMO_MODE === undefined && !/^DEMO_MODE=/m.test(isi)) {
  tambahan += 'DEMO_MODE=true\nNEXT_PUBLIC_FEATURE_MANUFAKTUR=false\n';
}

if (tambahan) {
  appendFileSync(FILE, (isi && !isi.endsWith('\n') ? '\n' : '') + tambahan);
  console.log(`[ensure-env] ${FILE} dilengkapi.`);
}
