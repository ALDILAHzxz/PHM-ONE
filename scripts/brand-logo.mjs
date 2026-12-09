/**
 * Turunan berkas logo PHM dari SATU sumber.
 *
 *   node scripts/brand-logo.mjs
 *
 * Sumber: `public/brand/logo-phm-asli.png` — berkas logo asli apa adanya.
 * Semua berkas lain DIHASILKAN dari situ, tidak pernah digambar ulang, supaya
 * bentuk dan warnanya tidak mungkin melenceng dari aslinya. Mengganti logo
 * berarti menimpa satu berkas itu lalu menjalankan skrip ini lagi.
 *
 * Yang dihasilkan:
 *   public/brand/logo-phm.png        latar putih dibuang, dipangkas ke tepi logo
 *   public/brand/logo-phm-white.png  siluet putih (watermark halaman masuk)
 *   src/app/icon.png                 ikon aplikasi 512px
 *   src/app/apple-icon.png           ikon iOS 180px, di atas tile putih
 *   public/favicon.ico               16/32/48 dalam satu berkas
 *
 * Latar putih dibuang dengan *flood fill* dari tepi, bukan "semua piksel putih".
 * Bedanya penting: logo PHM punya putih DI DALAM bingkai birunya, dan aturan
 * "semua piksel putih" akan melubanginya.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...x) => path.join(akar, ...x);

const ASLI = p('public', 'brand', 'logo-phm-asli.png');
const CADANGAN = p('public', 'brand', 'logo-phm.png');

/** Piksel dianggap latar bila hampir putih dan nyaris tidak berwarna. */
const PUTIH_MIN = 232;
const BEDA_MAKS = 14;

function sumber() {
  if (existsSync(ASLI)) return { file: ASLI, asli: true };
  if (existsSync(CADANGAN)) return { file: CADANGAN, asli: false };
  throw new Error(`Tidak ada sumber logo. Letakkan berkas logo asli di ${ASLI}`);
}

/**
 * Membuat latar transparan dengan flood fill 4-arah dari seluruh tepi gambar.
 * Hanya putih yang TERHUBUNG ke tepi yang dibuang.
 */
function buangLatar(data, w, h) {
  const n = w * h;
  const latar = new Uint8Array(n);
  const antre = new Int32Array(n);
  let kepala = 0;
  let ekor = 0;

  const putih = (i) => {
    const o = i * 4;
    const [r, g, b, a] = [data[o], data[o + 1], data[o + 2], data[o + 3]];
    if (a < 24) return true; // sudah transparan
    const maks = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= PUTIH_MIN && maks - min <= BEDA_MAKS;
  };

  const dorong = (i) => {
    if (latar[i] || !putih(i)) return;
    latar[i] = 1;
    antre[ekor++] = i;
  };

  for (let x = 0; x < w; x++) {
    dorong(x);
    dorong((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    dorong(y * w);
    dorong(y * w + w - 1);
  }

  while (kepala < ekor) {
    const i = antre[kepala++];
    const x = i % w;
    const y = (i / w) | 0;
    if (x > 0) dorong(i - 1);
    if (x < w - 1) dorong(i + 1);
    if (y > 0) dorong(i - w);
    if (y < h - 1) dorong(i + w);
  }

  for (let i = 0; i < n; i++) if (latar[i]) data[i * 4 + 3] = 0;
  return data;
}

/** ICO berisi beberapa PNG. Didukung semua peramban yang masih dipakai. */
function bungkusIco(gambar) {
  const kepala = Buffer.alloc(6);
  kepala.writeUInt16LE(0, 0);
  kepala.writeUInt16LE(1, 2); // tipe: ikon
  kepala.writeUInt16LE(gambar.length, 4);

  const entri = [];
  let geser = 6 + gambar.length * 16;
  for (const { ukuran, buf } of gambar) {
    const e = Buffer.alloc(16);
    e.writeUInt8(ukuran >= 256 ? 0 : ukuran, 0);
    e.writeUInt8(ukuran >= 256 ? 0 : ukuran, 1);
    e.writeUInt8(0, 2); // jumlah warna palet
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); // bidang warna
    e.writeUInt16LE(32, 6); // bit per piksel
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(geser, 12);
    geser += buf.length;
    entri.push(e);
  }
  return Buffer.concat([kepala, ...entri, ...gambar.map((g) => g.buf)]);
}

async function main() {
  const { file, asli } = sumber();
  if (!asli)
    console.warn(
      `[brand] PERINGATAN: ${path.relative(akar, ASLI)} tidak ada.\n` +
        `[brand] Memakai ${path.relative(akar, CADANGAN)} sebagai sumber.\n` +
        `[brand] Letakkan berkas logo ASLI di jalur pertama lalu jalankan ulang;\n` +
        `[brand] seluruh turunan akan ikut benar tanpa mengubah satu baris kode.`,
    );

  const mentah = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = mentah.info;
  const data = buangLatar(mentah.data, w, h);

  // Dipangkas ke tepi logo, lalu dipakai apa adanya untuk semua turunan.
  const bersih = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toBuffer()
    .then((b) => sharp(b).trim({ threshold: 1 }).png().toBuffer());

  const meta = await sharp(bersih).metadata();
  console.log(`[brand] sumber ${path.relative(akar, file)} ${w}×${h} → dipangkas ${meta.width}×${meta.height}`);

  await mkdir(p('public', 'brand'), { recursive: true });

  // 1. Logo berwarna, sisi terpanjang 512. `fit: inside` menjaga proporsi.
  const logo = await sharp(bersih)
    .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: false })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(p('public', 'brand', 'logo-phm.png'), logo);

  // 2. Siluet putih: bentuk diambil dari kanal alpha, warnanya diganti putih.
  const a = await sharp(logo).extractChannel('alpha').toBuffer();
  const { width: lw, height: lh } = await sharp(logo).metadata();
  const putih = await sharp({ create: { width: lw, height: lh, channels: 3, background: '#ffffff' } })
    .joinChannel(a)
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(p('public', 'brand', 'logo-phm-white.png'), putih);

  // 3. Ikon aplikasi: logo di tengah kanvas persegi, dengan ruang napas 8%.
  const persegi = async (sisi, latar) => {
    const isi = Math.round(sisi * 0.84);
    const dalam = await sharp(logo).resize({ width: isi, height: isi, fit: 'inside' }).toBuffer();
    return sharp({ create: { width: sisi, height: sisi, channels: 4, background: latar } })
      .composite([{ input: dalam, gravity: 'center' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  };

  const bening = { r: 0, g: 0, b: 0, alpha: 0 };
  const putihPadat = { r: 255, g: 255, b: 255, alpha: 1 };

  await mkdir(p('src', 'app'), { recursive: true });
  await writeFile(p('src', 'app', 'icon.png'), await persegi(512, bening));
  // iOS tidak menghormati transparansi ikon layar utama: tanpa tile putih,
  // biru logo akan berdiri di atas hitam.
  await writeFile(p('src', 'app', 'apple-icon.png'), await persegi(180, putihPadat));

  // 4. favicon.ico — tab peramban berlatar terang maupun gelap, jadi tile putih.
  const ico = [];
  for (const ukuran of [16, 32, 48]) ico.push({ ukuran, buf: await persegi(ukuran, putihPadat) });
  await writeFile(p('public', 'favicon.ico'), bungkusIco(ico));

  console.log('[brand] selesai: logo-phm.png, logo-phm-white.png, icon.png, apple-icon.png, favicon.ico');
}

main().catch((e) => {
  console.error(`[brand] gagal: ${e.message}`);
  process.exit(1);
});
