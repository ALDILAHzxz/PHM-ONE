'use client';

/**
 * Ambil teks dari PDF sederhana tanpa pustaka: buka stream FlateDecode lalu
 * kumpulkan operator Tj/TJ. PDF hasil pindai atau huruf ter-subset tidak terbaca.
 */
export async function teksPdf(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  const mentah = new TextDecoder('latin1').decode(buf);
  const hasil: string[] = [];
  const re = /(<<[^]*?>>)\s*stream\r?\n/g;
  for (let m = re.exec(mentah); m; m = re.exec(mentah)) {
    const awal = m.index + m[0].length;
    let akhir = mentah.indexOf('endstream', awal);
    if (akhir < 0) break;
    // /Length langsung lebih tepat; DecompressionStream menolak byte sisa.
    const panjang = Number(m[1].match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/)?.[1]);
    if (panjang && awal + panjang <= akhir) akhir = awal + panjang;
    let isi = mentah.slice(awal, akhir);
    if (/FlateDecode/.test(m[1])) {
      try {
        const aliran = new Blob([buf.slice(awal, akhir)]).stream().pipeThrough(new DecompressionStream('deflate'));
        isi = new TextDecoder('latin1').decode(await new Response(aliran).arrayBuffer());
      } catch {
        continue;
      }
    }
    if (!/\bT[jJ]\b/.test(isi)) continue;
    const baris = isi.split(/\bT\*|\bTd\b|\bTD\b|\bTm\b|\bET\b/);
    for (const b of baris) {
      const t = [...b.matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map((x) => x[1].replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' ')).join('');
      if (t.trim()) hasil.push(t.trim());
    }
  }
  return hasil.join('\n');
}
