import { NextResponse } from 'next/server';
import { createPayment, getCinetpayConfig, plain, serviceClient, siteOrigin } from '@/lib/cinetpay';
import { UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Démarre le paiement CinetPay d'une course : le montant vient de la base, jamais du téléphone.
export async function POST(req: Request) {
  const cfg = getCinetpayConfig();
  if (!cfg) return NextResponse.json({ configured: false });

  const body = (await req.json().catch(() => null)) as { courseId?: string } | null;
  const courseId = body?.courseId ?? '';
  if (!UUID_RE.test(courseId)) return NextResponse.json({ error: 'Course invalide.' }, { status: 400 });

  const db = serviceClient(cfg);
  const { data: course } = await db
    .from('courses')
    .select('id, client_name, client_phone, fee, payment_status, status')
    .eq('id', courseId)
    .maybeSingle();

  if (!course) return NextResponse.json({ error: 'Course introuvable.' }, { status: 404 });
  if (course.payment_status === 'paye') return NextResponse.json({ error: 'Cette course est déjà payée.' }, { status: 409 });
  if (course.status === 'annulee') return NextResponse.json({ error: 'Cette course est annulée.' }, { status: 409 });

  const ref = `CO${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  await db.from('courses').update({ payment_ref: ref, payment_status: 'en_attente' }).eq('id', course.id);

  const origin = siteOrigin(req);
  const parts = plain(course.client_name, 'Client').split(' ');
  const amount = Math.ceil(Number(course.fee) / 5) * 5;

  const result = await createPayment(cfg, {
    transactionId: ref,
    amount,
    description: 'Course livraison Odienne Sejour',
    notifyUrl: `${origin}/api/payment/cinetpay/notify`,
    returnUrl: `${origin}/api/payment/cinetpay/course/return/${course.id}`,
    customerName: parts[0],
    customerSurname: parts.slice(1).join(' ') || parts[0],
    customerPhone: `+${course.client_phone}`,
  });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json({ paymentUrl: result.paymentUrl });
}
