'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

// Petit bouton flottant « Installer l'appli » (caché si l'appli est déjà installée).
export default function InstallPill({ area }: { area: 'admin' | 'proprietaire' | 'livreur' }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    setShow(!standalone);
  }, []);
  if (!show) return null;
  return (
    <Link
      href={`/installer/${area}`}
      className="fixed bottom-20 right-3 z-40 rounded-full bg-accent-500 px-4 py-3 text-sm font-bold text-white shadow-lg active:bg-accent-600"
    >
      📲 Installer l’appli
    </Link>
  );
}
