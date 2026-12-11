import { Archive, Ban, FilePlus2, Undo2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LaporanTidakAda } from '@/components/reports/LaporanTidakAda';
import { Galeri } from '@/components/media/Galeri';
import { TambahBukti } from '@/components/media/TambahBukti';
import { AksiSosial } from '@/components/reports/AksiSosial';
import { PanelAksi } from '@/components/reports/PanelAksi';
import { BagianTab, TabDetail } from '@/components/reports/TabDetail';
import { Timeline } from '@/components/reports/Timeline';
import { TombolKembali } from '@/components/reports/TombolKembali';
import { JenisBadge, PoBadge, PriorityBadge, StatusLengkap } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Breadcrumb, Card, Catatan, Info } from '@/components/ui/Layout';
import { RelativeTime } from '@/components/ui/RelativeTime';
import { can, isLintasDepartemen } from '@/lib/auth/permissions';
import { pathAman } from '@/lib/auth/routes';
import { requireUser } from '@/lib/auth/session';
import { DAMPAK_LABEL, SHIFT_LABEL, STATUS_LABEL } from '@/lib/constants';
import { opsiKategori } from '@/lib/data/repositories/master';
import { pastikanDb } from '@/lib/data/store';
import { poTerkait } from '@/lib/data/repositories/po';
import { cariLaporan, hariIni, keBaris, mediaLaporan, namaUser, riwayat, sosialLaporan } from '@/lib/data/repositories/reports';
import { fmtAngka, fmtBulanPendek, fmtTanggal, fmtWaktu, ym } from '@/lib/format';
import { sp1, type SP } from '@/lib/report/query';
import type { MediaKind } from '@/lib/types';
import { aksiSah, bisaUnggah } from '@/lib/services/reports';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SP> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Judul tidak menyebut isi laporan: izin belum diperiksa di sini.
  return { title: (await params).id.startsWith('DPR-') ? (await params).id : 'Detail Problem' };
}

export default async function DetailProblem({ params, searchParams }: Props) {
  const { id } = await params;
  await pastikanDb();
  const r = cariLaporan(id);
  if (!r) {
    await requireUser();
    return <LaporanTidakAda />;
  }
  const user = await requireUser();
  if (!can(user, 'report.view', { report: r })) redirect('/tidak-berwenang?jenis=laporan');
  const sp = await searchParams;
  const dari = pathAman(sp1(sp, 'from'), '/reports');
  const b = keBaris(r);
  const media = mediaLaporan(r.id);
  const aksi = aksiSah(user, r);
  const sosial = sosialLaporan(user, r.id);
  const bisaPo = can(user, 'po.view');
  const po = bisaPo ? poTerkait(r.id) : [];
  const jml = (k: MediaKind) => media.filter((m) => m.kind === k).length;
  // FRM-07: hak unggah Before tetap diputuskan server, per jenis media.
  const bisaTambahBefore = (['FOTO_BEFORE', 'VIDEO_BEFORE'] as const).filter((k) => bisaUnggah(user, r, k));
  const bulan = ym(r.reportedAt);
  const hrefKlasifikasi = `/reports?${isLintasDepartemen(user) ? `dept=${r.departmentId}&` : ''}periode=${bulan}`;

  return (
    <>
      <TombolKembali ke={dari} />
      <Breadcrumb
        items={[
          { label: 'Problem Report', href: '/reports' },
          { label: `${b.departmentName} · ${fmtBulanPendek(bulan)}`, href: hrefKlasifikasi },
          { label: r.reportNumber },
        ]}
      />
      <header className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-2 font-mono text-h1-hp font-bold desktop:text-h1">{r.reportNumber}</h1>
          <StatusLengkap status={r.status} overdue={b.overdue} ditolak={b.ditolak} />
          <PriorityBadge priority={r.priority} />
          <JenisBadge jenis={r.jenis} />
        </div>
      </header>

      <TabDetail>
        <div className="flex flex-col gap-4 desktop:grid desktop:grid-cols-[minmax(0,1fr)_24rem] desktop:items-start desktop:gap-6">
          <div className="contents desktop:block desktop:space-y-6">
            <BagianTab tab="informasi" className="space-y-4">
              {b.ditolak && (
                <Catatan icon={Undo2} nada="rejected">
                  <strong>Ditolak Kadept.</strong> {r.verificationComment}
                </Catatan>
              )}
              {r.archived && <Catatan icon={Archive}>Laporan ini sudah diarsipkan.</Catatan>}
              {r.status === 'CANCELLED' && (
                <Catatan icon={Ban}>
                  <strong>Dibatalkan.</strong> {r.cancelReason}
                </Catatan>
              )}
              <Card title="Informasi Masalah">
                <p className="mb-4 max-w-baca whitespace-pre-line text-body">{r.description}</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 desktop:grid-cols-3">
                  <Info label="Waktu kejadian">{fmtWaktu(r.reportedAt)}</Info>
                  <Info label="Department pelapor">{b.departmentName}</Info>
                  <Info label="Section">{r.section}</Info>
                  <Info label="Line / Area">{b.locationName}</Info>
                  <Info label="Mesin / Equipment">{b.machineName}</Info>
                  <Info label="Kategori">{r.categoryNote ? `${b.categoryName} — ${r.categoryNote}` : b.categoryName}</Info>
                  {r.shift && <Info label="Shift">{SHIFT_LABEL[r.shift]}</Info>}
                  {r.partNumber && <Info label="Part number">{r.partNumber}</Info>}
                  {r.customerImpact && <Info label="Customer terdampak">{r.customerImpact}</Info>}
                  <Info label="Dampak">{r.dampak.map((d) => DAMPAK_LABEL[d]).join(', ')}</Info>
                  <Info label="Dibuat oleh">{b.createdByName}</Info>
                  {b.reportedForName && <Info label="Atas laporan">{b.reportedForName}</Info>}
                  <Info label="PIC Department">{b.picDepartments.join(', ')}</Info>
                  <Info label="Nama PIC">{b.picUsers.map((u) => u.name).join(', ')}</Info>
                  <Info label="Target selesai">{r.dueDate && fmtTanggal(r.dueDate)}</Info>
                  <Info label="Aging">
                    <RelativeTime iso={r.reportedAt} nada="isi">{`${b.aging} hari`}</RelativeTime>
                  </Info>
                  {r.sourceId && <Info label="Sumber">Jarwo {r.sourceId}</Info>}
                  <Info label="Tindakan sementara" className="col-span-2 desktop:col-span-3">
                    {r.temporaryAction}
                  </Info>
                </dl>
                {/* FRM-06: akibat di lini dipisahkan supaya angkanya tidak hilang di antara data identitas. */}
                {(r.ngQty !== undefined || r.downtimeMin !== undefined || r.lineStopped) && (
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-4 desktop:grid-cols-3">
                    <Info label="Part NG">{r.ngQty === undefined ? '' : `${fmtAngka(r.ngQty)} pcs`}</Info>
                    <Info label="Downtime">{r.downtimeMin === undefined ? '' : `${fmtAngka(r.downtimeMin)} menit`}</Info>
                    <Info label="Lini produksi">{r.lineStopped ? 'Sempat berhenti' : 'Tidak berhenti'}</Info>
                  </dl>
                )}
              </Card>
              {(r.rootCause || r.actionDescription || r.correctiveAction || r.preventiveAction) && !aksi.isiPenanganan && (
                <Card title="Penanganan">
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Info label="Root cause" className="sm:col-span-2">
                      {r.rootCause}
                    </Info>
                    <Info label="Deskripsi tindakan" className="sm:col-span-2">
                      {r.actionDescription}
                    </Info>
                    {/* ALR-02: korektif dan preventif adalah dua tindakan berbeda untuk satu masalah. */}
                    <Info label="Tindakan korektif (menghentikan masalah)" className="sm:col-span-2">
                      {r.correctiveAction}
                    </Info>
                    <Info label="Tindakan preventif (mencegah terulang)" className="sm:col-span-2">
                      {r.preventiveAction}
                    </Info>
                    <Info label="Tanggal selesai">{r.completionDate && fmtTanggal(r.completionDate)}</Info>
                    <Info label="Diajukan oleh">{namaUser(r.submittedForValidationById)}</Info>
                    {r.status === 'COMPLETED' && (
                      <>
                        <Info label="Divalidasi oleh">{namaUser(r.verifiedById)}</Info>
                        <Info label="Waktu validasi">{r.verifiedAt && fmtWaktu(r.verifiedAt)}</Info>
                        {r.verificationComment && (
                          <Info label="Komentar validator" className="sm:col-span-2">
                            {r.verificationComment}
                          </Info>
                        )}
                      </>
                    )}
                  </dl>
                </Card>
              )}
            </BagianTab>
            <BagianTab tab="bukti">
              <Card title="Bukti">
                <div className="grid gap-5 sm:grid-cols-2">
                  {(['FOTO_BEFORE', 'FOTO_AFTER', 'VIDEO_BEFORE', 'VIDEO_AFTER'] as const).map((k) => (
                    <Galeri key={k} kind={k} media={media} nomor={r.reportNumber} bisaHapus={bisaUnggah(user, r, k)} />
                  ))}
                </div>
                {bisaTambahBefore.length > 0 && (
                  <TambahBukti
                    reportId={r.id}
                    kinds={bisaTambahBefore}
                    sudahAda={{ FOTO_BEFORE: jml('FOTO_BEFORE'), VIDEO_BEFORE: jml('VIDEO_BEFORE') }}
                  />
                )}
              </Card>
            </BagianTab>
          </div>
          <div className="contents desktop:block desktop:space-y-6">
            <PanelAksi
              key={`${r.status}-${r.submittedForValidationAt ?? ''}`}
              r={{
                id: r.id, reportNumber: r.reportNumber, jenis: r.jenis, status: r.status, description: r.description, rootCause: r.rootCause,
                actionDescription: r.actionDescription, correctiveAction: r.correctiveAction, preventiveAction: r.preventiveAction,
                completionDate: r.completionDate, waitingReason: r.waitingReason,
                version: r.version,
              }}
              aksi={aksi}
              hariIni={hariIni()}
              fotoAfter={media.filter((m) => m.kind === 'FOTO_AFTER').length}
              videoAfter={media.filter((m) => m.kind === 'VIDEO_AFTER').length}
              dari={dari}
            />
            <BagianTab tab="informasi" className="space-y-4 desktop:space-y-6">
              {bisaPo && (po.length > 0 || r.categoryId === 'material' || r.categoryId === 'delivery') && (
                <Card
                  title="PO terkait"
                  actions={
                    can(user, 'po.manage') && (
                      <ButtonLink href={`/purchasing/po/new?dpr=${r.id}`} size="sm" variant="outline-primary" icon={FilePlus2}>
                        Buat PO
                      </ButtonLink>
                    )
                  }
                >
                  {po.length === 0 ? (
                    <p className="text-meta text-muted-foreground">Belum ada PO yang ditautkan.</p>
                  ) : (
                    <ul className="space-y-2">
                      {po.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center gap-2">
                          <Link href={`/purchasing/po/${p.id}?from=${encodeURIComponent(`/reports/${r.id}`)}`} className="inline-flex min-h-11 items-center font-mono text-meta font-semibold text-primary hover:underline">
                            {p.poNumber}
                          </Link>
                          <PoBadge status={p.status} />
                          <span className="text-meta text-muted-foreground">{p.supplierOrCustomer}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
              <AksiSosial
                id={r.id}
                versi={r.version ?? 0}
                ringkasan={`${r.reportNumber} (${STATUS_LABEL[r.status]}${b.overdue ? ', OVERDUE' : ''})\n${r.description}\nPIC: ${[...b.picDepartments, ...b.picUsers.map((u) => u.name)].join(', ')}`}
                apresiasi={{ boleh: aksi.apresiasi, aktif: sosial.sudahApresiasi, n: b.apresiasi }}
                pic={b.picUsers.filter((u) => u.id !== user.id).map((u) => ({ ...u, aktif: sosial.langganan.includes(u.id) }))}
                arsip={aksi.arsip}
                koreksi={
                  aksi.koreksi
                    ? {
                        description: r.description,
                        rootCause: r.rootCause ?? '',
                        actionDescription: r.actionDescription ?? '',
                        correctiveAction: r.correctiveAction ?? '',
                        preventiveAction: r.preventiveAction ?? '',
                        priority: r.priority,
                        categoryId: r.categoryId,
                      }
                    : null
                }
                kategori={opsiKategori()}
              />
            </BagianTab>
            <BagianTab tab="riwayat">
              <Card title="Riwayat">
                <Timeline items={riwayat(r.id)} />
              </Card>
            </BagianTab>
          </div>
        </div>
      </TabDetail>
    </>
  );
}
