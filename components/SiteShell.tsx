import Link from 'next/link';
import PromoLayer from '@/components/PromoLayer';
import { waLink } from '@/lib/whatsapp';

export default function SiteShell({ children }: { children: React.ReactNode }) {
  // Numéro WhatsApp général du site (facultatif, voir README)
  const contact = waLink(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    'Bonjour, je vous contacte depuis Odienné Séjour.'
  );

  return (
    <div className="flex min-h-screen flex-col">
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
          Hôtels · Résidences · Restaurants · Pressing · Supermarché · Immobilier · Services à Odienné
        </p>
        <Link href="/livreur" className="mt-3 inline-block font-semibold text-orange-300 underline">
          🛵 Devenir livreur Odienné Séjour
        </Link>
        {contact && (
          <a
            href={contact}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex h-12 items-center rounded-xl bg-green-600 px-6 font-bold text-white active:bg-green-700"
          >
            💬 Nous écrire sur WhatsApp
          </a>
        )}
      </footer>

      <PromoLayer />
    </div>
  );
}
