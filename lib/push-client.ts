// Outils navigateur pour les notifications (livreurs)
export function toKey(base64Url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return buffer;
}

// Autorise les notifications et renvoie l'abonnement (ou une raison d'échec)
export async function enablePush(): Promise<{ endpoint: string; p256dh: string; auth: string } | { error: string }> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
  if (!key) return { error: 'Les notifications ne sont pas encore configurées sur le site.' };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return { error: 'Ce téléphone ne permet pas les notifications ici. Installez le site sur l’écran d’accueil.' };
  }
  const result = await Notification.requestPermission();
  if (result !== 'granted') return { error: 'Notifications refusées : autorisez-les dans les réglages du navigateur.' };
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) return { error: 'Abonnement incomplet.' };
  return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth };
}
