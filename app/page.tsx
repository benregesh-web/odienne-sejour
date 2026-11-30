import SiteShell from '@/components/SiteShell';
import AppActions from '@/components/AppActions';
import PropertyCard from '@/components/PropertyCard';
import SearchForm from '@/components/SearchForm';
import { isPropertyType, REQUEST_TYPES } from '@/lib/categories';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Property } from '@/lib/types';

type SearchParams = {
  type?: string;
  check_in?: string;
  check_out?: string;
  guests?: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function getProperties(sp: SearchParams): Promise<Property[]> {
  if (!isSupabaseConfigured) return [];

  let query = supabase
    .from('properties')
    .select('*, property_images(image_url, is_main)')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (isPropertyType(sp.type)) {
    query = query.eq('type', sp.type);
  }

  // Nombre de personnes : on garde les adresses qui peuvent accueillir le groupe
  // (les pressings, terrains, etc. n'ont pas de capacité : ils restent toujours visibles)
  const guests = Number.parseInt(sp.guests ?? '', 10);
  if (Number.isInteger(guests) && guests > 0) {
    query = query.or(`type.in.(${REQUEST_TYPES.join(',')}),max_guests.gte.${guests}`);
  }

  // Dates choisies : on retire les adresses déjà réservées sur cette période.
  const hasDates =
    sp.check_in && sp.check_out && DATE_RE.test(sp.check_in) && DATE_RE.test(sp.check_out);

  if (hasDates && sp.check_out! > sp.check_in!) {
    const { data: busy } = await supabase.rpc('unavailable_property_ids', {
      p_check_in: sp.check_in,
      p_check_out: sp.check_out,
    });
    const busyIds = ((busy as string[] | null) ?? []).filter(Boolean);
    if (busyIds.length > 0) {
      query = query.not('id', 'in', `(${busyIds.join(',')})`);
    }
  }

  const { data, error } = await query;
  if (error) {
    console.error('Erreur Supabase:', error.message);
    return [];
  }
  return (data as Property[]) ?? [];
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const properties = await getProperties(sp);
  const hasSearch = Boolean(sp.type || sp.check_in || sp.check_out);

  return (
    <SiteShell>
      {/* Bandeau d'accueil + recherche */}
      <section className="w-full max-w-full overflow-x-hidden bg-gradient-to-b from-brand-600 to-brand-700 px-4 pb-6 pt-6">
        <div className="mx-auto w-full min-w-0 max-w-5xl">
          <h1 className="mb-1 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
            Tout Odienné,
            <br />
            dans votre poche 🌿
          </h1>
          <p className="mb-4 text-sm text-brand-100">
            Séjours, restaurants, pressing, supermarché, immobilier et services. Sans compte, payez
            en espèces sur place.
          </p>

          <SearchForm
            type={sp.type ?? ''}
            checkIn={sp.check_in ?? ''}
            checkOut={sp.check_out ?? ''}
            guests={sp.guests ?? '2'}
          />
        </div>
      </section>

      {/* Installer l'appli + recevoir les promos (n'apparaît que si c'est possible) */}
      <AppActions />

      {/* Résultats */}
      <section className="mx-auto w-full min-w-0 max-w-5xl overflow-x-hidden px-4 pt-6">
        <h2 className="mb-4 text-xl font-bold">
          {hasSearch ? 'Résultats de votre recherche' : 'Nos adresses à Odienné'}
          <span className="ml-2 text-sm font-medium text-gray-500">({properties.length})</span>
        </h2>

        {!isSupabaseConfigured && (
          <div className="rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 p-4 text-sm text-orange-800">
            ⚙️ Supabase n&apos;est pas encore connecté. Ajoute tes clés dans le fichier{' '}
            <code className="font-mono">.env.local</code> (voir <code>.env.example</code>).
          </div>
        )}

        {isSupabaseConfigured && properties.length === 0 && (
          <div className="rounded-xl bg-white p-6 text-center shadow">
            <p className="text-4xl">🔎</p>
            <p className="mt-2 font-semibold">Aucun résultat pour ces critères.</p>
            <p className="mt-1 text-sm text-gray-500">
              Essayez d&apos;autres dates ou une autre catégorie.
            </p>
            <a
              href="/"
              className="mt-4 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white"
            >
              Voir toutes les adresses
            </a>
          </div>
        )}

        <div className="grid w-full min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <PropertyCard
              key={p.id}
              property={p}
              checkIn={sp.check_in}
              checkOut={sp.check_out}
              guests={sp.guests}
            />
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
