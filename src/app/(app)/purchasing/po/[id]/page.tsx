import { Pencil } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AksiPo } from '@/components/po/AksiPo';
import { SuratPo } from '@/components/po/SuratPo';
import { hrefDetail } from '@/components/reports/ReportList';
import { TombolKembali } from '@/components/reports/TombolKembali';
import { PoBadge, StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Breadcrumb, Card, Info } from '@/components/ui/Layout';
import { TombolCetak } from '@/components/ui/TombolCetak';
import { can } from '@/lib/auth/permissions';
import { pathAman } from '@/lib/auth/routes';
import { requireUser } from '@/lib/auth/session';
import { auditEntitas } from '@/lib/data/repositories/audit';
import { cariPo } from '@/lib/data/repositories/po';
import { fmtTanggal, fmtWaktu } from '@/lib/format';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Detail Purchase Order' };

export default async function DetailPo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const user = await requireUser('po.view');
  const po = cariPo(user, (await params).id);
  if (!po) notFound();
  const dari = pathAman(sp1(await searchParams, 'from'), '/purchasing/po');
  const kelola = can(user, 'po.manage');
  const riwayat = auditEntitas('PurchaseOrder', po.id);
  return (
    <>
      <TombolKembali ke={dari} />
      <Breadcrumb items={[{ label: 'Purchase Order', href: '/purchasing/po' }, { label: po.poNumber }]} />
      <header className="tanpa-cetak mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-2 font-mono text-h1-hp font-bold desktop:text-h1">{po.poNumber}</h1>
          <PoBadge status={po.status} />
        </div>
        <TombolCetak>Cetak / PDF surat PO</TombolCetak>
      </header>
      <div className="grid items-start gap-4 desktop:grid-cols-[minmax(0,45rem)_minmax(16rem,1fr)] desktop:gap-6">
        <SuratPo po={po} pembuat={po.createdByName} />
        <div className="tanpa-cetak space-y-4 desktop:space-y-6">
          {kelola && po.status !== 'SELESAI' && po.status !== 'DIBATALKAN' && (
            <Card title="Ubah status">
              <div className="flex flex-wrap gap-2">
                {po.status === 'DRAFT' && (
                  <ButtonLink href={`/purchasing/po/new?ubah=${po.id}`} variant="secondary" icon={Pencil}>
                    Ubah Draf
                  </ButtonLink>
                )}
                <AksiPo id={po.id} nomor={po.poNumber} status={po.status} />
              </div>
            </Card>
          )}
          <Card title="Informasi">
            <dl className="grid grid-cols-2 gap-4">
              <Info label="Dibuat oleh">{po.createdByName}</Info>
              <Info label="Dibuat">{fmtTanggal(po.createdAt)}</Info>
              <Info label="Tenggat">{fmtTanggal(po.dueDate)}</Info>
            </dl>
          </Card>
          <Card title="DPR terkait">
            {po.dpr.length === 0 ? (
              <p className="text-meta text-muted-foreground">Belum ada DPR yang ditautkan.</p>
            ) : (
              <ul className="space-y-2">
                {po.dpr.map((d) => (
                  <li key={d.id} className="text-meta">
                    <span className="flex flex-wrap items-center gap-2">
                      {d.boleh ? (
                        <Link href={hrefDetail(d.id, `/purchasing/po/${po.id}`)} className="inline-flex min-h-11 items-center font-mono font-semibold text-primary hover:underline">
                          {d.reportNumber}
                        </Link>
                      ) : (
                        <span className="font-mono">{d.reportNumber}</span>
                      )}
                      <StatusBadge status={d.status} />
                    </span>
                    {d.description && <span className="block text-muted-foreground">{d.description}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {po.sourceEmail && (
            <details className="kartu">
              <summary className="min-h-11 cursor-pointer py-2 text-h3 font-semibold">Sumber email asli</summary>
              <dl className="mt-2 space-y-2 text-meta">
                <Info label="Pengirim">{po.sourceEmail.from}</Info>
                <Info label="Subjek">{po.sourceEmail.subject}</Info>
                <Info label="Diterima">{fmtWaktu(po.sourceEmail.receivedAt)}</Info>
              </dl>
              <pre className="mt-3 whitespace-pre-wrap break-words rounded-kontrol bg-muted p-3 font-mono text-meta">{po.sourceEmail.bodyText}</pre>
            </details>
          )}
          <Card title="Riwayat status">
            <ol className="space-y-3 border-l-2 border-border pl-4 text-meta">
              {riwayat.map((a) => (
                <li key={a.id} data-riwayat-po={a.action}>
                  <p className="font-semibold">{a.action === 'STATUS_PO' ? `${String(a.oldValue)} → ${String(a.newValue)}` : a.action === 'BUAT_PO' ? `Dibuat (${String(a.newValue)})` : 'Draf diubah'}</p>
                  <p className="text-muted-foreground">
                    {a.actorName} · {fmtWaktu(a.createdAt)}
                  </p>
                </li>
              ))}
              {!riwayat.some((a) => a.action === 'BUAT_PO') && (
                <li>
                  <p className="font-semibold">Dibuat</p>
                  <p className="text-muted-foreground">
                    {po.createdByName} · {fmtWaktu(po.createdAt)}
                  </p>
                </li>
              )}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
