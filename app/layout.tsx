import type { Metadata, Viewport } from 'next';
import PwaRegister from '@/components/PwaRegister';
import './globals.css';

export const metadata: Metadata = {
  title: 'Odienné Séjour — Hôtels, résidences, restaurants, pressing, supermarché, immobilier et services à Odienné',
  description:
    'Réservez votre hôtel, votre résidence meublée ou votre table de restaurant à Odienné, simplement depuis votre téléphone.',
  applicationName: 'Odienné Séjour',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Odienné',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#15803d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="w-full max-w-full overflow-x-hidden">
      <body className="min-h-screen w-full min-w-0 max-w-full overflow-x-hidden">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
