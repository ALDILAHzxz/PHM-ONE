/** Nilai audit → teks singkat yang bisa dibaca. */
export function nilaiAudit(v: unknown): string {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v !== 'object') return String(v);
  return Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${k}: ${x === undefined || x === null || x === '' ? '(kosong)' : typeof x === 'object' ? JSON.stringify(x) : String(x)}`)
    .join('; ');
}
