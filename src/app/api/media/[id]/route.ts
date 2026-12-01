import { NextResponse } from 'next/server';
import { dalamLingkup } from '@/lib/auth/permissions';
import { getUser } from '@/lib/auth/session';
import { db, instans } from '@/lib/data/store';

/** Pratinjau foto/video bukti, hanya untuk pengguna yang boleh melihat laporannya. */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { id } = await ctx.params;
  const m = [...db().media.values()].flat().find((x) => x.id === id);
  const r = m && db().reportIndex.get(m.reportId);
  if (!m || !r) return NextResponse.json({ ok: false }, { status: 404 });
  if (!dalamLingkup(user, r)) return NextResponse.json({ ok: false }, { status: 403 });
  const data = await instans().store.bacaThumb(id);
  const cocok = data?.match(/^data:(image\/(?:jpeg|webp|png));base64,(.+)$/);
  if (!cocok) return NextResponse.json({ ok: false }, { status: 404 });
  return new Response(Buffer.from(cocok[2], 'base64'), {
    headers: { 'Content-Type': cocok[1], 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  });
}
