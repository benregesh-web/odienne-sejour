import { NextResponse } from 'next/server';
import { createPayment, getCinetpayConfig, plain, serviceClient, siteOrigin } from '@/lib/cinetpay';
import { UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Démarre le paiement CinetPay d'une commande de repas : 50 % ou 100 % selon le choix du client.
// Le montant vient de la base (calculé par create_order), jamais du téléphone.
export async function POST(req: Request) {
  const cfg = getCinetpayConfig();
  if (!cfg) return NextResponse.json({ configured: false });

  const body = (await req.json().catch(() => null)) as { orderId?: string } | null;
  const orderId = body?.orderId ?? '';
  if (!UUID_RE.test(orderId)) {
    return NextResponse.json({ error: 'Commande invalide.' }, { status: 400 });
  }

  const db = serviceClient(cfg);
  const { data: order } = await db
    .from('orders')
    .select('id, client_name, client_phone, amount_due_now, payment_status, status')
    .eq('id', orderId)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
  if (order.payment_status === 'acompte' || order.payment_status === 'paye') {
    return NextResponse.json({ error: 'Cette commande est déjà payée.' }, { status: 409 });
  }
  if (order.status === 'annulee') {
    return NextResponse.json({ error: 'Cette commande est annulée.' }, { status: 409 });
  }

  const ref = `OR${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  await db.from('orders').update({ payment_ref: ref, payment_status: 'en_attente' }).eq('id', order.id);

  const origin = siteOrigin(req);
  const parts = plain(order.client_name, 'Client').split(' ');
  const amount = Math.ceil(Number(order.amount_due_now) / 5) * 5;

  const result = await createPayment(cfg, {
    transactionId: ref,
    amount,
    description: 'Commande repas Odienne Sejour',
    notifyUrl: `${origin}/api/payment/cinetpay/notify`,
    returnUrl: `${origin}/api/payment/cinetpay/order/return/${order.id}`,
    customerName: parts[0],
    customerSurname: parts.slice(1).join(' ') || parts[0],
    customerPhone: `+${order.client_phone}`,
  });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json({ paymentUrl: result.paymentUrl });
}
