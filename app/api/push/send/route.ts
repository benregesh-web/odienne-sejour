import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

// Envoie une promo en notification à tous les abonnés.
// - Réservé à l'admin (jeton de connexion vérifié + table admins).
// - Sans clés VAPID : MODE TEST, rien n'est envoyé, on compte seulement les abonnés.
// - Avec clés VAPID : envoi réel, maximum 1 promo par jour pour ne pas spammer.
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return NextResponse.json({ error: "Supabase n'est pas configuré." }, { status: 500 });
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });

  // Client qui agit AVEC les droits de l'admin connecté (RLS appliquée)
  const db = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await db.auth.getUser(token);
  if (userError || !userData.user) {
    return NextResponse.json({ error: 'Session expirée. Reconnectez-vous.' }, { status: 401 });
  }

  const { data: admin } = await db.from('admins').select('id').eq('id', userData.user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { promoId?: string } | null;
  if (!body?.promoId || !UUID_RE.test(body.promoId)) {
    return NextResponse.json({ error: 'Promotion invalide.' }, { status: 400 });
  }

  const { data: promo } = await db
    .from('promotions')
    .select('id, title, message, link, image_url, property_id')
    .eq('id', body.promoId)
    .maybeSingle();
  if (!promo) return NextResponse.json({ error: 'Promotion introuvable.' }, { status: 404 });

  const { data: subsData, error: subsError } = await db
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .is('courier_id', null); // les livreurs ne reçoivent pas les promos
  if (subsError) return NextResponse.json({ error: subsError.message }, { status: 500 });
  const subs = (subsData as Sub[] | null) ?? [];

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  // MODE TEST : pas de clés VAPID
  if (!publicKey || !privateKey) {
    return NextResponse.json({ simulated: true, subscribers: subs.length, title: promo.title });
  }

  // 1 promo max par jour
  const since = new Date(Date.now() - 20 * 3600 * 1000).toISOString();
  const { data: recent } = await db
    .from('promotions')
    .select('id')
    .gte('last_pushed_at', since)
    .limit(1);
  if (recent && recent.length > 0) {
    return NextResponse.json(
      { error: "Une notification a déjà été envoyée aujourd'hui. Réessayez demain pour ne pas spammer." },
      { status: 429 }
    );
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:contact@odienne-sejour.ci',
    publicKey,
    privateKey
  );

  const cleanMessage = String(promo.message).replace(/\s*\[lien\]\.?/g, '').trim();
  const payload = JSON.stringify({
    title: promo.title,
    body: cleanMessage.length > 140 ? `${cleanMessage.slice(0, 137)}…` : cleanMessage,
    url: promo.link || (promo.property_id ? `/property/${promo.property_id}` : '/'),
    image: promo.image_url || undefined,
  });

  let sent = 0;
  let failed = 0;
  const dead: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24 }
        );
        sent++;
      } catch (err) {
        failed++;
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(s.id); // abonnement expiré
      }
    })
  );

  if (dead.length > 0) await db.from('push_subscriptions').delete().in('id', dead);
  if (sent > 0) {
    await db.from('promotions').update({ last_pushed_at: new Date().toISOString() }).eq('id', promo.id);
  }

  return NextResponse.json({ simulated: false, sent, failed, subscribers: subs.length });
}
