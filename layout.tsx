import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Odienné Séjour — Hôtels, résidences meublées et restaurants',
  description:
    'Réservez votre hôtel, votre résidence meublée ou votre table de restaurant à Odienné, simplement depuis votre téléphone.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#15803d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-brand-600 text-white shadow">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
            <Link href="/" className="text-lg font-extrabold tracking-tight">
              Odienné <span className="text-orange-300">Séjour</span>
            </Link>
            <span className="text-xs text-brand-100">Réservation simple 📱</span>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-10 bg-brand-900 px-4 py-6 text-center text-sm text-brand-100">
          <p className="font-semibold">Odienné Séjour</p>
          <p className="mt-1 text-brand-100/80">
            Hôtels · Résidences meublées · Restaurants à Odienné
          </p>
        </footer>
      </body>
    </html>
  );
}
