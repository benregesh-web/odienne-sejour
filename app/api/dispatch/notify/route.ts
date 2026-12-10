import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { notifyCouriers } from '@/lib/dispatch';
import { formatPrice, UUID_RE } from '@/lib/format';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Appelée quand une commande devient « prête » : prévient les livreurs en ligne (une seule fois par commande).
// Réservé à l'admin ou au propriétaire de l'adresse concernée.
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return NextResponse.json({ error: 'Configuration incomplète.' }, { status: 500 });

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });

  const asUser = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: uErr } = await asUser.auth.getUser(token);
  if (uErr || !u.user) return NextResponse.json({ error: 'Session expirée.' }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { orderId?: string } | null;
  const orderId = body?.orderId ?? '';
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: 'Commande invalide.' }, { status: 400 });

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: order } = await db
    .from('orders')
    .select('id, property_id, status, courier_id, courier_fee, delivery_address, dispatch_notified_at, properties(title)')
    .eq('id', orderId)
    .maybeSingle();
  if (!order) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });

  const [{ data: admin }, { data: owner }] = await Promise.all([
    db.from('admins').select('id').eq('id', u.user.id).maybeSingle(),
    db.from('property_owners').select('user_id').eq('user_id', u.user.id).eq('property_id', order.property_id).maybeSingle(),
  ]);
  if (!admin && !owner) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });

  if (order.status !== 'prete' || order.courier_id) return NextResponse.json({ sent: 0, skipped: true });

  // Une seule notification par commande
  const { data: claimed } = await db
    .from('orders')
    .update({ dispatch_notified_at: new Date().toISOString() })
    .eq('id', order.id)
    .is('dispatch_notified_at', null)
    .select('id');
  if (!claimed || claimed.length === 0) return NextResponse.json({ sent: 0, skipped: true });

  const shop = (order.properties as unknown as { title?: string } | null)?.title ?? 'Un commerce';
  const result = await notifyCouriers(db, {
    title: '🛵 Nouvelle course !',
    body: `${shop} → ${order.delivery_address}. Vous gagnez ${formatPrice(order.courier_fee)}.`,
    url: '/livreur',
  });
  return NextResponse.json(result);
}
