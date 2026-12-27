'use client';

import { useEffect, useState } from 'react';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export default function InstallClient({ name, openHref }: { name: string; openHref: string }) {
  const [ev, setEv] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true);
    setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onBefore = (e: Event) => {
      e.preventDefault();
      setEv(e as InstallEvent);
    };
    const onInstalled = () => setDone(true);
    window.addEventListener('beforeinstallprompt', onBefore);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!ev) return;
    await ev.prompt();
    const choice = await ev.userChoice;
    if (choice.outcome === 'accepted') setDone(true);
    setEv(null);
  }

  return (
    <div className="space-y-4">
      {(done || standalone) && (
        <p className="rounded-xl bg-green-50 p-3 font-semibold text-green-800">
          ✅ L’appli {name} est installée. Cherchez-la sur l’écran d’accueil de votre téléphone.
        </p>
      )}

      {ev && !done && (
        <button
          type="button"
          onClick={install}
          className="h-14 w-full rounded-xl bg-accent-500 text-lg font-bold text-white shadow active:bg-accent-600"
        >
          📲 Installer {name}
        </button>
      )}

      {!ev && !done && !standalone && isIOS && (
        <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
          <b>Sur iPhone :</b> ouvrez cette page avec <b>Safari</b>, touchez le bouton <b>Partager</b> (le carré avec la
          flèche), puis <b>« Sur l’écran d’accueil »</b>.
        </div>
      )}

      {!ev && !done && !standalone && !isIOS && (
        <div className="rounded-xl bg-orange-50 p-4 text-sm text-orange-900">
          Le bouton d’installation n’est pas encore prêt. Ouvrez cette page avec <b>Chrome</b>, touchez les{' '}
          <b>3 points ⋮</b> en haut à droite, puis <b>« Installer l’application »</b> (ou « Ajouter à l’écran
          d’accueil »). Sur ordinateur : cliquez sur l’icône d’installation à droite de la barre d’adresse.
        </div>
      )}

      <a href={openHref} className="flex h-12 w-full items-center justify-center rounded-xl border-2 border-gray-300 bg-white font-bold text-gray-700">
        Ouvrir {name} dans le navigateur
      </a>
    </div>
  );
}
