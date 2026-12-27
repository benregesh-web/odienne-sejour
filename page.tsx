import SiteShell from '@/components/SiteShell';
import AppActions from '@/components/AppActions';
import PropertyCard from '@/components/PropertyCard';
import SearchForm from '@/components/SearchForm';
import NewsTicker, { type NewsItem } from '@/components/NewsTicker';
import { isPropertyType, REQUEST_TYPES } from '@/lib/categories';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { PUBLIC_PROPERTY_COLUMNS, type Property } from '@/lib/types';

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
    .select(`${PUBLIC_PROPERTY_COLUMNS}, property_images(image_url, is_main)`)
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
  const discountRows = isSupabaseConfigured
    ? (((await supabase.rpc('active_discounts')).data as { property_id: string; percent: number }[] | null) ?? [])
    : [];
  const discounts = new Map<string, number>(discountRows.map((d) => [d.property_id, d.percent] as [string, number]));
  const news: NewsItem[] = isSupabaseConfigured
    ? (((
        await supabase
          .from('announcements')
          .select('id, title, body, kind, emoji, link, media_url, media_type')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(10)
      ).data as unknown as NewsItem[] | null) ?? [])
    : [];
  const hasSearch = Boolean(sp.type || sp.check_in || sp.check_out);

  return (
    <SiteShell>
      {/* Bandeau d'accueil + recherche */}
      <section className="bg-gradient-to-b from-brand-600 to-brand-700 px-4 pb-6 pt-6">
        <div className="mx-auto max-w-5xl">
          <h1 className="mb-1 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
            Tout Odienné,
            <br />
            dans votre poche 🌿
          </h1>
          <p className="mb-4 text-sm text-brand-100">
            Séjours, restaurants, pressing, supermarché, immobilier et services. Réservez et payez en
            ligne par Mobile Money / Carte, ou en espèces sur place.
          </p>

          <SearchForm
            type={sp.type ?? ''}
            checkIn={sp.check_in ?? ''}
            checkOut={sp.check_out ?? ''}
            guests={sp.guests ?? '2'}
          />
        </div>
      </section>

      {/* À la une : annonces qui défilent */}
      <NewsTicker items={news} />

      {/* Installer l'appli + recevoir les promos (n'apparaît que si c'est possible) */}
      <AppActions />

      <section className="mx-auto max-w-5xl px-4 pt-5">
        <a href="/course" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-brand-100 active:bg-gray-50">
          <span className="text-3xl">🛵</span>
          <span className="flex-1">
            <b className="block">Envoyer un colis</b>
            <span className="text-sm text-gray-600">Un livreur récupère et dépose votre colis à Odienné.</span>
          </span>
          <span className="font-bold text-brand-700">→</span>
        </a>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-3">
        <a href="/services" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-200 active:bg-gray-50">
          <span className="text-3xl">🛠️</span>
          <span className="flex-1">
            <b className="block">Nos services</b>
            <span className="text-sm text-gray-600">Application, site web, publier votre annonce ou événement.</span>
          </span>
          <span className="font-bold text-brand-700">→</span>
        </a>
      </section>

      {/* Résultats */}
      <section className="mx-auto max-w-5xl px-4 pt-6">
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <PropertyCard
              key={p.id}
              property={p}
              checkIn={sp.check_in}
              checkOut={sp.check_out}
              guests={sp.guests}
              discount={discounts.get(p.id) ?? 0}
            />
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
