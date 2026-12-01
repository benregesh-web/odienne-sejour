'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Clé publique VAPID (voir README). Sans elle, le bouton de notifications est caché.
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

// base64url -> ArrayBuffer (format demandé par le navigateur)
function toKey(base64Url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return buffer;
}

export default function AppActions() {
  const [pushSupported, setPushSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true);
    setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushSupported(supported);

    if (supported) {
      setPermission(Notification.permission);
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.pushManager.getSubscription())
        .then((sub) => setSubscribed(Boolean(sub)))
        .catch(() => undefined);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function enablePush() {
    setBusy(true);
    setMessage('');
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        setMessage('Notifications refusées. Vous pouvez les autoriser dans les réglages du navigateur.');
        return;
      }

      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: toKey(VAPID_PUBLIC_KEY),
        }));

      const json = sub.toJSON();
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!json.endpoint || !p256dh || !auth) throw new Error('abonnement incomplet');

      const { error } = await supabase
        .from('push_subscriptions')
        .insert({ endpoint: json.endpoint, p256dh, auth });
      // 23505 = déjà abonné : parfait
      if (error && error.code !== '23505') throw new Error(error.message);

      setSubscribed(true);
      setMessage('✅ C’est fait ! Vous recevrez les bons plans d’Odienné.');
    } catch {
      setMessage("L'activation a échoué. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    setMessage('');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await supabase.rpc('unsubscribe_push', { p_endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMessage('Vous ne recevrez plus les notifications.');
    } catch {
      setMessage("La désactivation a échoué. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  }

  const showPush = Boolean(VAPID_PUBLIC_KEY) && pushSupported;
  const showIosPushHint = Boolean(VAPID_PUBLIC_KEY) && !pushSupported && isIOS && !standalone;
  const showInstall = Boolean(installEvent) && !standalone;
  const showIosInstall = isIOS && !standalone && !installEvent;

  if (!showPush && !showInstall && !showIosInstall && !showIosPushHint) return null;

  return (
    <section className="mx-auto w-full min-w-0 max-w-5xl space-y-3 px-4 pt-4">
      {showPush && (
        <div className="w-full min-w-0 max-w-full rounded-2xl bg-white p-4 shadow-sm ring-1 ring-brand-100">
          {subscribed && permission === 'granted' ? (
            <div className="flex w-full min-w-0 items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm font-semibold text-brand-700">✅ Vous recevez les promos d&apos;Odienné</p>
              <button
                type="button"
                disabled={busy}
                onClick={disablePush}
                className="h-10 shrink-0 rounded-xl border-2 border-gray-300 px-3 text-sm font-bold text-gray-700 active:bg-gray-100 disabled:opacity-60"
              >
                Ne plus recevoir
              </button>
            </div>
          ) : permission === 'denied' ? (
            <p className="text-sm text-gray-600">
              🔕 Les notifications sont bloquées. Autorisez-les dans les réglages du navigateur pour recevoir les
              promos.
            </p>
          ) : (
            <div className="flex w-full min-w-0 items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm font-semibold">🔔 Recevoir les promos d&apos;Odienné ?</p>
              <button
                type="button"
                disabled={busy}
                onClick={enablePush}
                className="h-11 shrink-0 rounded-xl bg-accent-500 px-4 text-sm font-bold text-white active:bg-accent-600 disabled:opacity-60"
              >
                {busy ? '…' : 'Oui, m’avertir'}
              </button>
            </div>
          )}
          {message && <p className="mt-2 text-sm text-gray-700">{message}</p>}
        </div>
      )}

      {showIosPushHint && (
        <p className="w-full min-w-0 max-w-full rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-sm ring-1 ring-brand-100">
          🔔 Sur iPhone, installez d&apos;abord l&apos;appli (bouton Partager, puis « Sur l&apos;écran d&apos;accueil »)
          pour pouvoir recevoir les promos.
        </p>
      )}

      {showInstall && (
        <button
          type="button"
          onClick={install}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-brand-600 font-bold text-white shadow-sm active:bg-brand-700"
        >
          📲 Installer l&apos;appli sur mon téléphone
        </button>
      )}

      {showIosInstall && !showIosPushHint && (
        <p className="w-full min-w-0 max-w-full rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-sm ring-1 ring-brand-100">
          📲 Pour installer l&apos;appli : touchez le bouton Partager, puis « Sur l&apos;écran d&apos;accueil ».
        </p>
      )}
    </section>
  );
}
