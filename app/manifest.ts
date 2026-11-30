import type { MetadataRoute } from 'next';

// Permet d'installer le site sur l'écran d'accueil comme une appli.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Odienné Séjour',
    short_name: 'Odienné',
    description: 'Hôtels, résidences, restaurants, pressing, supermarché, immobilier et services à Odienné.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f9fafb',
    theme_color: '#15803d',
    lang: 'fr',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
