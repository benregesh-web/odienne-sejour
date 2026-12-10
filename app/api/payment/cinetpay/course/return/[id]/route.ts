import { NextResponse } from 'next/server';
import { getCinetpayConfig, serviceClient, siteOrigin, syncCoursePayment } from '@/lib/cinetpay';
import { UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Retour du client après le paiement d'une course : on revérifie, puis page de confirmation.
async function handle(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const origin = siteOrigin(req);
  if (!UUID_RE.test(id)) return NextResponse.redirect(new URL('/', origin), 303);

  const cfg = getCinetpayConfig();
  if (cfg) {
    const db = serviceClient(cfg);
    const { data } = await db.from('courses').select('payment_ref').eq('id', id).maybeSingle();
    if (data?.payment_ref) await syncCoursePayment(cfg, db, data.payment_ref);
  }
  return NextResponse.redirect(new URL(`/course/merci?id=${id}`, origin), 303);
}

export const GET = handle;
export const POST = handle;
