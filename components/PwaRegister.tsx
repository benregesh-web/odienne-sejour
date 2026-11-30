'use client';

import { useEffect } from 'react';

// Enregistre le service worker (installation de l'appli + notifications).
export default function PwaRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* sans importance : le site marche quand même */
      });
    }
  }, []);
  return null;
}
