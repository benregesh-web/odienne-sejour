import type { Metadata } from 'next';
import ServiceRequestForm from '@/components/ServiceRequestForm';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Services — Odienné Séjour' };

type Offer = { id: string; title: string; description: string | null; emoji: string | null; price_text: string };

export default async function ServicesPage() {
  const offers: Offer[] = isSupabaseConfigured
    ? (((
        await supabase
          .from('service_offers')
          .select('id, title, description, emoji, price_text')
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
      ).data as unknown as Offer[] | null) ?? [])
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-2xl font-extrabold">Nos services 🛠️</h1>
        <p className="mt-1 text-sm text-gray-600">
          Application, site web, publication d’annonces et d’événements… Choisissez un service et envoyez votre demande.
        </p>
      </div>

      <ul className="space-y-3">
        {offers.map((o) => (
          <li key={o.id} className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <span className="text-3xl">{o.emoji || '✨'}</span>
            <span className="flex-1">
              <b className="block">{o.title}</b>
              {o.description && <span className="text-sm text-gray-600">{o.description}</span>}
            </span>
            <span className="shrink-0 rounded-full bg-orange-100 px-3 py-1 text-sm font-bold text-orange-800">
              {o.price_text}
            </span>
          </li>
        ))}
      </ul>

      <ServiceRequestForm offers={offers.map((o) => o.title)} />
    </div>
  );
}
