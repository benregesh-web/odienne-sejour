import { NextResponse } from 'next/server';
import { createPayment, getCinetpayConfig, plain, serviceClient, siteOrigin } from '@/lib/cinetpay';
import { UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Démarre un paiement CinetPay pour une réservation existante.
// Réponses :
//   { configured: false }          -> clés CinetPay pas encore ajoutées (le site continue normalement)
//   { paymentUrl: "https://..." }  -> envoyer le client sur cette page de paiement
//   { error: "..." }               -> problème
export async function POST(req: Request) {
  const cfg = getCinetpayConfig();
  if (!cfg) return NextResponse.json({ configured: false });

  const body = (await req.json().catch(() => null)) as { bookingId?: string } | null;
  const bookingId = body?.bookingId ?? '';
  if (!UUID_RE.test(bookingId)) {
    return NextResponse.json({ error: 'Réservation invalide.' }, { status: 400 });
  }

  const db = serviceClient(cfg);
  const { data: booking } = await db
    .from('bookings')
    .select('id, client_name, client_phone, total_price, amount_due_now, payment_method, payment_status, status')
    .eq('id', bookingId)
    .maybeSingle();

  if (!booking || booking.payment_method !== 'cinetpay') {
    return NextResponse.json({ error: 'Réservation introuvable.' }, { status: 404 });
  }
  if (booking.payment_status === 'paye' || booking.payment_status === 'acompte') {
    return NextResponse.json({ error: 'Cette réservation est déjà payée.' }, { status: 409 });
  }
  if (booking.status === 'annulee' || booking.amount_due_now < 100) {
    return NextResponse.json({ error: 'Paiement impossible pour cette réservation.' }, { status: 409 });
  }

  // Référence unique (lettres et chiffres, courte)
  const ref = `OS${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  await db.from('bookings').update({ payment_ref: ref, payment_status: 'en_attente' }).eq('id', booking.id);

  const origin = siteOrigin(req);
  const parts = plain(booking.client_name, 'Client').split(' ');
  const amount = Math.ceil(Number(booking.amount_due_now) / 5) * 5; // CinetPay : multiple de 5

  const result = await createPayment(cfg, {
    transactionId: ref,
    amount,
    description: 'Reservation Odienne Sejour',
    notifyUrl: `${origin}/api/payment/cinetpay/notify`,
    returnUrl: `${origin}/api/payment/cinetpay/return/${booking.id}`,
    customerName: parts[0],
    customerSurname: parts.slice(1).join(' ') || parts[0],
    customerPhone: `+${booking.client_phone}`,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  return NextResponse.json({ paymentUrl: result.paymentUrl });
}
