import webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = { id: string; endpoint: string; p256dh: string; auth: string };

// Envoie une notification (avec vibration) à tous les livreurs validés et « en ligne ».
export async function notifyCouriers(
  db: SupabaseClient,
  msg: { title: string; body: string; url?: string }
): Promise<{ sent: number; simulated?: boolean }> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return { sent: 0, simulated: true };

  const { data } = await db
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth, couriers!inner(is_online, status)')
    .not('courier_id', 'is', null)
    .eq('couriers.is_online', true)
    .eq('couriers.status', 'valide');
  const subs = (data as unknown as Row[] | null) ?? [];
  if (subs.length === 0) return { sent: 0 };

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:contact@odienne-sejour.ci', publicKey, privateKey);
  const payload = JSON.stringify({
    title: msg.title,
    body: msg.body,
    url: msg.url || '/livreur',
    tag: 'course-livreur',
    urgent: true,
    vibrate: [500, 200, 500, 200, 500, 200, 500],
  });

  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 30,
          urgency: 'high',
        });
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) dead.push(s.id);
      }
    })
  );
  if (dead.length > 0) await db.from('push_subscriptions').delete().in('id', dead);
  return { sent };
}
