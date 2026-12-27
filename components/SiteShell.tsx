import Link from 'next/link';
import PromoLayer from '@/components/PromoLayer';
import VisitTracker from '@/components/VisitTracker';
import { formatPhone, normalizePhone, waLink } from '@/lib/whatsapp';

export default function SiteShell({ children }: { children: React.ReactNode }) {
  // Numéro WhatsApp général du site (facultatif, voir README)
  const contact = waLink(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    'Bonjour, je vous contacte depuis Odienné Séjour.'
  );

  const phoneDigits = normalizePhone(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
  const phone = phoneDigits.length >= 8 ? formatPhone(phoneDigits) : null;
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      {/* Anti-débordement : aucun élément ne peut élargir la page sur téléphone */}
      <style>{'html,body{overflow-x:clip;max-width:100%}'}</style>
      <header className="sticky top-0 z-30 bg-brand-600 text-white shadow">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="text-lg font-extrabold tracking-tight">
            Odienné <span className="text-orange-300">Séjour</span>
          </Link>
          <span className="text-xs text-brand-100">Réservation simple 📱</span>
        </div>
      </header>

      <VisitTracker />
      <main className="min-w-0 max-w-full flex-1 overflow-x-clip">{children}</main>

      <footer className="mt-10 bg-brand-900 px-4 py-6 text-center text-sm text-brand-100">
        <p className="font-semibold">Odienné Séjour</p>
        <p className="mt-1 text-brand-100/80">
          Hôtels · Résidences · Restaurants · Pressing · Supermarché · Immobilier · Services à Odienné
        </p>
        <Link href="/services" className="mt-3 block font-semibold text-orange-300 underline">
          🛠️ Nos services : application, site web, publier une annonce
        </Link>
        <Link href="/livreur" className="mt-3 inline-block font-semibold text-orange-300 underline">
          🛵 Devenir livreur Odienné Séjour
        </Link>
        <p className="mt-3 text-brand-100/90">Odienné, Côte d’Ivoire</p>
        {(phone || email) && (
          <p className="mt-1 text-brand-100/90">
            {phone && <a href={`tel:+${phoneDigits}`} className="underline">📞 {phone}</a>}
            {phone && email && ' · '}
            {email && <a href={`mailto:${email}`} className="underline">✉️ {email}</a>}
          </p>
        )}
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-brand-100">
          <Link href="/conditions" className="underline">Conditions générales</Link>
          <Link href="/remboursement" className="underline">Remboursement et annulation</Link>
          <Link href="/confidentialite" className="underline">Confidentialité</Link>
        </p>
        <p className="mt-3 text-xs text-brand-100/70">Paiements sécurisés par Paystack : Mobile Money et carte.</p>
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
