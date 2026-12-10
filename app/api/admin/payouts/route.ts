import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendToMobileMoney, transferConfigured } from '@/lib/cinetpay-transfer';
import { refreshPayout, settlePayout } from '@/lib/payouts';
import { UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Paiement automatique d'un livreur par CinetPay, ou revérification d'un virement en cours. Réservé à l'admin.
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return NextResponse.json({ error: 'Configuration incomplète.' }, { status: 500 });

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: uErr } = await asUser.auth.getUser(token);
  if (uErr || !u.user) return NextResponse.json({ error: 'Session expirée.' }, { status: 401 });
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: admin } = await db.from('admins').select('id').eq('id', u.user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { courierId?: string; payoutId?: string; action?: string } | null;

  if (body?.action === 'check') {
    if (!body.payoutId || !UUID_RE.test(body.payoutId)) return NextResponse.json({ error: 'Paiement invalide.' }, { status: 400 });
    return NextResponse.json({ status: await refreshPayout(db, body.payoutId) });
  }

  if (!body?.courierId || !UUID_RE.test(body.courierId)) return NextResponse.json({ error: 'Livreur invalide.' }, { status: 400 });
  if (!transferConfigured()) {
    return NextResponse.json(
      { error: 'Les virements CinetPay ne sont pas configurés (CINETPAY_TRANSFER_PASSWORD). Payez à la main.' },
      { status: 400 }
    );
  }

  // Crée le paiement (les courses sont réservées) avec les droits de l'admin connecté
  const { data, error } = await asUser.rpc('admin_create_payout', { p_courier_id: body.courierId, p_method: 'cinetpay' });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const p = ((data as { payout_id: string; amount: number; status: string; momo_phone: string | null; full_name: string }[] | null) ?? [])[0];
  if (!p) return NextResponse.json({ error: 'Paiement non créé.' }, { status: 500 });
  if (p.status === 'paye') return NextResponse.json({ status: 'paye', amount: p.amount, settled: true });

  const { data: row } = await db.from('courier_payouts').select('client_ref').eq('id', p.payout_id).maybeSingle();
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin).replace(/\/$/, '');
  const result = await sendToMobileMoney({
    fullName: p.full_name,
    phone: p.momo_phone ?? '',
    amount: p.amount,
    clientRef: row?.client_ref ?? p.payout_id,
    notifyUrl: `${origin}/api/payment/cinetpay/transfer/notify`,
  });

  if (!result.ok) {
    await settlePayout(db, p.payout_id, 'echoue', result.error);
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  await db.from('courier_payouts').update({ provider_ref: result.providerRef }).eq('id', p.payout_id);
  const status = await refreshPayout(db, p.payout_id);
  return NextResponse.json({ status, amount: p.amount });
}
