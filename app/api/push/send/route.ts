import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

// Envoie une promo en notification à tous les abonnés.
// - Réservé à l'admin (jeton de connexion vérifié + table admins).
// - Envoi réel à TOUS les abonnés, sans limite quotidienne.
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

  const body = (await req.json().catch(() => null)) as {
    promoId?: string;
    announcementId?: string;
    title?: string;
    message?: string;
    url?: string;
  } | null;

  // Contenu à envoyer : une promo, une annonce « À la une », ou un message libre
  let title = '';
  let text = '';
  let target = '/';
  let image: string | undefined;
  let table: 'promotions' | 'announcements' | null = null;
  let rowId = '';

  if (body?.promoId) {
    if (!UUID_RE.test(body.promoId)) return NextResponse.json({ error: 'Promotion invalide.' }, { status: 400 });
    const { data: promo } = await db
      .from('promotions')
      .select('id, title, message, link, image_url, property_id')
      .eq('id', body.promoId)
      .maybeSingle();
    if (!promo) return NextResponse.json({ error: 'Promotion introuvable.' }, { status: 404 });
    title = promo.title;
    text = String(promo.message).replace(/\s*\[lien\]\.?/g, '').trim();
    target = promo.link || (promo.property_id ? `/property/${promo.property_id}` : '/');
    image = promo.image_url || undefined;
    table = 'promotions';
    rowId = promo.id;
  } else if (body?.announcementId) {
    if (!UUID_RE.test(body.announcementId)) return NextResponse.json({ error: 'Annonce invalide.' }, { status: 400 });
    const { data: ann } = await db
      .from('announcements')
      .select('id, title, body, link')
      .eq('id', body.announcementId)
      .maybeSingle();
    if (!ann) return NextResponse.json({ error: 'Annonce introuvable.' }, { status: 404 });
    title = ann.title;
    text = ann.body ?? '';
    target = ann.link || '/';
    table = 'announcements';
    rowId = ann.id;
  } else {
    return NextResponse.json({ error: 'Rien à envoyer.' }, { status: 400 });
  }

  // Tous les abonnés (aucune limite d'envoi : vous décidez quand envoyer)
  const { data: subsData, error: subsError } = await db
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth');
  if (subsError) return NextResponse.json({ error: subsError.message }, { status: 500 });
  const subs = (subsData as Sub[] | null) ?? [];

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    return NextResponse.json(
      { error: "La clé VAPID_PRIVATE_KEY manque dans Vercel : aucune notification n'a été envoyée." },
      { status: 500 }
    );
  }
  if (subs.length === 0) {
    return NextResponse.json(
      { error: "Aucun abonné pour l'instant : personne n'a activé les notifications." },
      { status: 400 }
    );
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:contact@odienne-sejour.ci',
    publicKey,
    privateKey
  );

  const payload = JSON.stringify({
    title,
    body: text.length > 140 ? `${text.slice(0, 137)}…` : text,
    url: target,
    image,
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
  if (sent > 0 && table) {
    await db.from(table).update({ last_pushed_at: new Date().toISOString() }).eq('id', rowId);
  }

  return NextResponse.json({ sent, failed, expired: dead.length, subscribers: subs.length });
}
