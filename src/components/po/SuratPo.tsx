import { PhmLogo } from '../brand/PhmLogo';
import { fmtAngka, fmtTanggalPanjang } from '@/lib/format';
import { totalPo } from '@/lib/po/validation';
import type { PurchaseOrder } from '@/lib/types';

/** Surat PO (Q-07: kop sederhana). Dipakai pratinjau dan cetak A4. */
export function SuratPo({ po, pembuat }: {
  po: Pick<PurchaseOrder, 'poNumber' | 'supplierOrCustomer' | 'items' | 'dueDate' | 'notes' | 'createdAt'>; pembuat: string;
}) {
  const adaHarga = po.items.some((i) => i.price);
  const td = 'border border-border px-2 py-1.5 align-top';
  return (
    <article className="rounded-kartu border border-border bg-card p-4 text-meta sm:p-8 print:border-0 print:p-0" aria-label={`Surat ${po.poNumber}`} data-testid="surat-po">
      <header className="flex items-center gap-4 border-b-2 border-foreground pb-4">
        <PhmLogo className="w-16" />
        <div>
          <p className="text-h3 font-bold">PT PUTRA HATIM MANDIRI</p>
          <p className="text-muted-foreground">Departemen Purchasing</p>
        </div>
      </header>
      <h2 className="mt-5 text-center text-h2 font-bold">PURCHASE ORDER</h2>
      <p className="text-center font-mono">{po.poNumber}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-1 sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted-foreground">Kepada</dt>
          <dd className="font-semibold">{po.supplierOrCustomer || '–'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted-foreground">Tanggal</dt>
          <dd>{fmtTanggalPanjang(po.createdAt)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted-foreground">Tenggat</dt>
          <dd>{po.dueDate ? fmtTanggalPanjang(po.dueDate) : '–'}</dd>
        </div>
      </dl>
      <p className="mt-4">Dengan hormat, mohon disediakan barang berikut:</p>
      <table className="mt-2 hidden w-full border-collapse sm:table print:table">
        <thead>
          <tr className="bg-muted text-left">
            <th className={td}>No.</th>
            <th className={td}>Nama barang</th>
            <th className={td}>Part</th>
            <th className={`${td} text-right`}>Qty</th>
            {adaHarga && <th className={`${td} text-right`}>Harga</th>}
            {adaHarga && <th className={`${td} text-right`}>Jumlah</th>}
          </tr>
        </thead>
        <tbody>
          {po.items.map((i, n) => (
            <tr key={n}>
              <td className={td}>{n + 1}</td>
              <td className={td}>{i.name}</td>
              <td className={`${td} font-mono`}>{i.partNumber || '–'}</td>
              <td className={`${td} angka-rata text-right`}>
                {fmtAngka(i.qty)} {i.unit}
              </td>
              {adaHarga && <td className={`${td} angka-rata text-right`}>{i.price ? `Rp ${fmtAngka(i.price)}` : '–'}</td>}
              {adaHarga && <td className={`${td} angka-rata text-right`}>{i.price ? `Rp ${fmtAngka(i.price * i.qty)}` : '–'}</td>}
            </tr>
          ))}
        </tbody>
        {adaHarga && (
          <tfoot>
            <tr>
              <td className={`${td} text-right font-bold`} colSpan={5}>
                Total
              </td>
              <td className={`${td} angka-rata text-right font-bold`}>Rp {fmtAngka(totalPo(po.items))}</td>
            </tr>
          </tfoot>
        )}
      </table>
      <ol className="mt-2 divide-y divide-border border-y border-border sm:hidden print:hidden">
        {po.items.map((i, n) => (
          <li key={n} className="py-2">
            <p className="font-semibold">
              {n + 1}. {i.name} {i.partNumber && <span className="font-mono font-normal">({i.partNumber})</span>}
            </p>
            <p className="angka-rata text-muted-foreground">
              {fmtAngka(i.qty)} {i.unit}
              {i.price ? ` × Rp ${fmtAngka(i.price)} = Rp ${fmtAngka(i.price * i.qty)}` : ''}
            </p>
          </li>
        ))}
        {adaHarga && <li className="angka-rata py-2 text-right font-bold">Total Rp {fmtAngka(totalPo(po.items))}</li>}
      </ol>
      {po.notes && (
        <p className="mt-4 whitespace-pre-line">
          <strong>Catatan:</strong> {po.notes}
        </p>
      )}
      <div className="mt-10 grid grid-cols-2 gap-8 text-center">
        <div>
          <p>Disetujui pemasok,</p>
          <p className="mt-16 border-t border-foreground pt-1">( ........................ )</p>
        </div>
        <div>
          <p>Hormat kami,</p>
          <p className="mt-16 border-t border-foreground pt-1">{pembuat}</p>
        </div>
      </div>
    </article>
  );
}
