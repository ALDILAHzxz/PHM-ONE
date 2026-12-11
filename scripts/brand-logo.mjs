/**
 * Turunan ikon aplikasi dari logo PHM.
 *
 *   npm run brand:logo
 *
 * Sumber: `public/brand/logo-phm.svg` — logo asli berwarna. Berkas di
 * `public/brand/` TIDAK PERNAH ditulis oleh skrip ini; itu aset sumber yang
 * diganti manual (nama sama) bila PHM memberikan versi vektor resmi.
 *
 * Yang dihasilkan:
 *   src/app/icon.svg        ikon tab peramban (App Router), salinan logo tanpa
 *                           blok <metadata> supaya ikon tetap ringan
 *   src/app/apple-icon.png  ikon iOS 180×180, logo di atas kotak putih, margin ±12%
 *   public/favicon.ico      16/32/48 untuk peramban yang masih meminta /favicon.ico
 *
 * Kotak putih untuk apple-icon dan favicon: iOS tidak menghormati transparansi
 * ikon layar utama, dan tab peramban bisa berlatar gelap — biru logo akan
 * tenggelam tanpa latar terang.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...x) => path.join(akar, ...x);

const SUMBER = p('public', 'brand', 'logo-phm.svg');
const MARGIN = 0.12;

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
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(geser, 12);
    geser += buf.length;
    entri.push(e);
  }
  return Buffer.concat([kepala, ...entri, ...gambar.map((g) => g.buf)]);
}

async function main() {
  const svg = await readFile(SUMBER, 'utf8');

  // 1. icon.svg: logo yang sama persis, hanya blok metadata (manifest C2PA
  //    dari alat pembuatnya) yang dibuang. Path dan warnanya tidak disentuh.
  const ikonSvg = svg.replace(/<metadata[\s\S]*?<\/metadata>/g, '').replace(/\s*xmlns:c2pa="[^"]*"/, '');
  await writeFile(p('src', 'app', 'icon.svg'), ikonSvg);

  // Raster dari SVG dengan kerapatan tinggi supaya tepi tetap halus saat diperkecil.
  const logo = await sharp(Buffer.from(ikonSvg), { density: 384 }).png().toBuffer();

  const persegi = async (sisi) => {
    const isi = Math.round(sisi * (1 - MARGIN * 2));
    const dalam = await sharp(logo).resize({ width: isi, height: isi, fit: 'inside' }).toBuffer();
    return sharp({ create: { width: sisi, height: sisi, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } })
      .composite([{ input: dalam, gravity: 'center' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  };

  // 2. apple-icon.png 180×180.
  await writeFile(p('src', 'app', 'apple-icon.png'), await persegi(180));

  // 3. favicon.ico 16/32/48.
  const ico = [];
  for (const ukuran of [16, 32, 48]) ico.push({ ukuran, buf: await persegi(ukuran) });
  await writeFile(p('public', 'favicon.ico'), bungkusIco(ico));

  console.log('[brand] selesai: src/app/icon.svg, src/app/apple-icon.png, public/favicon.ico');
}

main().catch((e) => {
  console.error(`[brand] gagal: ${e.message}`);
  process.exit(1);
});
