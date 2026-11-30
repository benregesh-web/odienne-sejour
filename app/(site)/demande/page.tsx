import Link from 'next/link';
import { redirect } from 'next/navigation';
import Price from '@/components/Price';
import RequestForm from '@/components/RequestForm';
import { CATEGORIES } from '@/lib/categories';
import { UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { PropertyType } from '@/lib/types';

export const metadata = { title: 'Faire une demande — Odienné Séjour' };

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string }>;
}) {
  const sp = await searchParams;

  const property =
    isSupabaseConfigured && sp.property && UUID_RE.test(sp.property)
      ? (
          await supabase
            .from('properties')
            .select('id, title, type, phone, price_per_night, price_unit')
            .eq('id', sp.property)
            .eq('is_active', true)
            .maybeSingle()
        ).data
      : null;

  if (!property) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-5xl">🤔</p>
        <h1 className="mt-4 text-xl font-extrabold">Quelle adresse voulez-vous contacter ?</h1>
        <p className="mt-2 text-gray-600">Choisissez-en une depuis la liste.</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white"
        >
          Voir les adresses
        </Link>
      </div>
    );
  }

  const type = property.type as PropertyType;
  const cat = CATEGORIES[type];

  // Hôtels, résidences et restaurants se réservent avec le calendrier
  if (cat.mode !== 'request') redirect(`/booking?property=${property.id}`);

  return (
    <div className="mx-auto max-w-xl px-4 py-5">
      <Link href={`/property/${property.id}`} className="text-sm font-semibold text-brand-700">
        ← Retour à la fiche
      </Link>

      <div className="mb-5 mt-3 space-y-1">
        <h1 className="text-2xl font-extrabold leading-tight">{cat.cta}</h1>
        <p className="text-gray-600">
          {cat.emoji} {property.title}
        </p>
        <Price property={property} />
      </div>

      <RequestForm
        property={{ id: property.id, title: property.title, type, phone: property.phone }}
      />
    </div>
  );
}
