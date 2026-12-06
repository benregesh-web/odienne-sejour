import Link from 'next/link';
import { notFound } from 'next/navigation';
import ContactForm from '@/components/ContactForm';
import Price from '@/components/Price';
import { CATEGORIES } from '@/lib/categories';
import { formatPrice, UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  PUBLIC_PROPERTY_COLUMNS,
  TYPE_EMOJI,
  TYPE_LABELS,
  type MenuItem,
  type Property,
  type PropertyVideo,
  type Review,
  type Room,
} from '@/lib/types';
import { waLink } from '@/lib/whatsapp';

type SearchParams = { check_in?: string; check_out?: string; guests?: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  if (!UUID_RE.test(id) || !isSupabaseConfigured) notFound();

  const [propertyRes, videosRes, reviewsRes] = await Promise.all([
    supabase
      .from('properties')
      .select(`${PUBLIC_PROPERTY_COLUMNS}, property_images(image_url, is_main)`)
      .eq('id', id)
      .eq('is_active', true)
      .maybeSingle(),
    supabase.from('property_videos').select('id, video_url').eq('property_id', id),
    supabase
      .from('reviews')
      .select('id, client_name, rating, comment, created_at')
      .eq('property_id', id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const property = propertyRes.data as Property | null;
  if (!property) notFound();

  const cat = CATEGORIES[property.type];

  // Menu et commande à livrer (restaurants et services de livraison)
  const menu: MenuItem[] =
    cat.hasMenu && property.delivery_enabled
      ? (((
          await supabase
            .from('menu_items')
            .select('id, property_id, name, description, price, is_available')
            .eq('property_id', property.id)
            .eq('is_available', true)
            .order('created_at', { ascending: true })
        ).data as MenuItem[] | null) ?? [])
      : [];
  const orderable = menu.length > 0;
  const orderHref = `/commander?property=${property.id}`;

  // Chambres (hôtels et résidences) : prix, photos et disponibilité de chacune
  let rooms: Room[] = [];
  let fullRoomIds: string[] = [];
  if (cat.mode === 'stay') {
    const { data: roomData } = await supabase
      .from('rooms')
      .select('id, property_id, name, description, price_per_night, max_guests, quantity, is_active, room_images(image_url, is_main)')
      .eq('property_id', property.id)
      .eq('is_active', true)
      .order('price_per_night', { ascending: true });
    rooms = (roomData as unknown as Room[] | null) ?? [];

    if (rooms.length > 0 && sp.check_in && sp.check_out && DATE_RE.test(sp.check_in) && DATE_RE.test(sp.check_out) && sp.check_out > sp.check_in) {
      const { data: full } = await supabase.rpc('unavailable_room_ids', {
        p_check_in: sp.check_in,
        p_check_out: sp.check_out,
      });
      fullRoomIds = ((full as string[] | null) ?? []).filter(Boolean);
    }
  }
  const hasRooms = rooms.length > 0;

  function roomHref(roomId: string) {
    const q = new URLSearchParams({ property: property!.id, room: roomId });
    if (sp.check_in) q.set('check_in', sp.check_in);
    if (sp.check_out) q.set('check_out', sp.check_out);
    if (sp.guests) q.set('guests', sp.guests);
    return `/booking?${q.toString()}`;
  }

  const videos = (videosRes.data as PropertyVideo[] | null) ?? [];
  const reviews = (reviewsRes.data as Review[] | null) ?? [];
  const average = reviews.length
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
    : null;

  // Photo principale en premier
  const images = [...(property.property_images ?? [])].sort(
    (a, b) => Number(b.is_main) - Number(a.is_main)
  );

  const isRequest = cat.mode === 'request';

  // Séjours et restaurants : réservation. Autres catégories : formulaire de demande.
  const bookingParams = new URLSearchParams({ property: property.id });
  if (!isRequest) {
    if (sp.check_in) bookingParams.set('check_in', sp.check_in);
    if (sp.check_out) bookingParams.set('check_out', sp.check_out);
    if (sp.guests) bookingParams.set('guests', sp.guests);
  }
  const bookingHref = hasRooms
    ? '#chambres'
    : isRequest && orderable
      ? orderHref
      : `${isRequest ? '/demande' : '/booking'}?${bookingParams.toString()}`;
  const ctaLabel = hasRooms ? '🛏️ Choisir une chambre' : isRequest && orderable ? '🛵 Commander à manger' : cat.cta;

  // Le contact du propriétaire n'est jamais affiché : on écrit au WhatsApp du site
  const contact = waLink(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    `Bonjour, je vous contacte depuis Odienné Séjour à propos de : ${property.title}.`
  );

  return (
    <div className="pb-28">
      {/* Galerie : défilement tactile, sans JavaScript */}
      <section className="relative bg-gray-200">
        {images.length > 0 ? (
          <div className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {images.map((img, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={img.image_url}
                src={img.image_url}
                alt={`${property.title} - photo ${i + 1}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="h-64 w-full shrink-0 snap-center object-cover sm:h-96"
              />
            ))}
          </div>
        ) : (
          <div className="flex h-64 w-full items-center justify-center bg-gradient-to-br from-brand-100 to-orange-100 text-7xl sm:h-96">
            {TYPE_EMOJI[property.type]}
          </div>
        )}
        {images.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
            {images.length} photos · glissez ➜
          </span>
        )}
        <Link
          href="/"
          className="absolute left-3 top-3 flex h-10 items-center rounded-full bg-white/90 px-4 text-sm font-semibold shadow"
        >
          ← Retour
        </Link>
      </section>

      <div className="mx-auto max-w-3xl space-y-6 px-4 pt-5">
        {/* Titre + prix */}
        <section className="space-y-2">
          <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            {TYPE_EMOJI[property.type]} {TYPE_LABELS[property.type]}
          </span>
          <h1 className="text-2xl font-extrabold leading-tight">{property.title}</h1>
          {property.address && <p className="text-gray-600">📍 {property.address}</p>}
          <p className="text-sm text-gray-600">
            {!isRequest && !hasRooms && (
              <span>
                👥 Jusqu&apos;à {property.max_guests} personne{property.max_guests > 1 ? 's' : ''}
              </span>
            )}
            {average !== null && (
              <span className={isRequest ? '' : 'ml-3'}>
                ⭐ {average.toFixed(1)} ({reviews.length} avis)
              </span>
            )}
          </p>
        </section>

        {/* Description */}
        {property.description && (
          <section>
            <h2 className="mb-2 text-lg font-bold">Description</h2>
            <p className="whitespace-pre-line leading-relaxed text-gray-700">
              {property.description}
            </p>
          </section>
        )}

        {/* Équipements */}
        {property.amenities?.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-bold">{cat.amenitiesTitle}</h2>
            <ul className="flex flex-wrap gap-2">
              {property.amenities.map((a) => (
                <li
                  key={a}
                  className="rounded-full bg-white px-3 py-2 text-sm font-medium shadow-sm ring-1 ring-gray-200"
                >
                  ✓ {a}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Chambres : le client voit tous les prix et choisit */}
        {hasRooms && (
          <section id="chambres" className="scroll-mt-4">
            <h2 className="mb-1 text-lg font-bold">🛏️ Nos chambres ({rooms.length})</h2>
            <p className="mb-3 text-sm text-gray-600">
              Choisissez votre chambre
              {sp.check_in && sp.check_out ? ' : la disponibilité est calculée pour vos dates.' : ', puis vos dates.'}
            </p>
            <ul className="space-y-4">
              {rooms.map((r) => {
                const rimgs = [...(r.room_images ?? [])].sort((a, b) => Number(b.is_main) - Number(a.is_main));
                const full = fullRoomIds.includes(r.id);
                return (
                  <li key={r.id} className="overflow-hidden rounded-2xl bg-white shadow-md">
                    {rimgs.length > 0 ? (
                      <div className="relative">
                        <div className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {rimgs.map((img, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={img.image_url}
                              src={img.image_url}
                              alt={`${r.name} - photo ${i + 1}`}
                              loading="lazy"
                              decoding="async"
                              className="h-48 w-full shrink-0 snap-center object-cover"
                            />
                          ))}
                        </div>
                        {rimgs.length > 1 && (
                          <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
                            {rimgs.length} photos · glissez ➜
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex h-28 items-center justify-center bg-gradient-to-br from-brand-100 to-orange-100 text-5xl">
                        🛏️
                      </div>
                    )}
                    <div className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-lg font-extrabold leading-tight">{r.name}</h3>
                        <p className="shrink-0 text-right leading-tight">
                          <span className="text-xl font-extrabold text-brand-700">{formatPrice(r.price_per_night)}</span>
                          <span className="block text-xs text-gray-500">/ nuit</span>
                        </p>
                      </div>
                      <p className="text-sm text-gray-600">
                        👥 Jusqu&apos;à {r.max_guests} personne{r.max_guests > 1 ? 's' : ''}
                      </p>
                      {r.description && <p className="whitespace-pre-line text-sm text-gray-700">{r.description}</p>}
                      {full ? (
                        <p className="flex h-12 items-center justify-center rounded-xl bg-gray-100 font-bold text-gray-500">
                          Complète à ces dates
                        </p>
                      ) : (
                        <Link
                          href={roomHref(r.id)}
                          className="flex h-12 items-center justify-center rounded-xl bg-accent-500 font-bold text-white shadow active:bg-accent-600"
                        >
                          Réserver cette chambre
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Menu et commande en livraison */}
        {orderable && (
          <section>
            <h2 className="mb-2 text-lg font-bold">🍽️ Menu</h2>
            <ul className="divide-y divide-gray-100 rounded-2xl bg-white px-4 shadow-sm">
              {menu.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">{m.name}</p>
                    {m.description && <p className="text-xs text-gray-500">{m.description}</p>}
                  </div>
                  <b className="shrink-0 text-brand-700">{formatPrice(m.price)}</b>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-500">
              Livraison à domicile, au bureau ou sur chantier
              {property.delivery_fee > 0 ? ` · ${formatPrice(property.delivery_fee)}` : ' · offerte'}. Payez la moitié
              maintenant et le reste à la livraison, ou tout d&apos;un coup.
            </p>
            {!isRequest && (
              <Link
                href={orderHref}
                className="mt-3 flex h-12 items-center justify-center rounded-xl bg-accent-500 font-bold text-white shadow active:bg-accent-600"
              >
                🛵 Commander en livraison
              </Link>
            )}
          </section>
        )}

        {/* Vidéos : ne se chargent que si on appuie sur lecture (économise les données) */}
        {videos.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-bold">Vidéos</h2>
            <div className="space-y-3">
              {videos.map((v) => (
                <video
                  key={v.id}
                  src={v.video_url}
                  controls
                  playsInline
                  preload="none"
                  className="w-full rounded-xl bg-black"
                />
              ))}
            </div>
          </section>
        )}

        {/* Contact */}
        {contact && (
          <a
            href={contact}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center rounded-xl border-2 border-green-600 font-bold text-green-700 active:bg-green-50"
          >
            💬 Écrire sur WhatsApp
          </a>
        )}

        <ContactForm propertyId={property.id} />

        {/* Avis */}
        {reviews.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-bold">Avis des clients</h2>
            <ul className="space-y-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-xl bg-white p-4 shadow-sm">
                  <p className="font-semibold">
                    {r.client_name}{' '}
                    <span className="text-sm text-amber-500">
                      {'★'.repeat(r.rating)}
                      {'☆'.repeat(5 - r.rating)}
                    </span>
                  </p>
                  {r.comment && <p className="mt-1 text-sm text-gray-700">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Barre Réserver toujours visible sur téléphone */}
      <div
        id="reserve-bar"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Price property={property} />
          <Link
            href={bookingHref}
            className="flex h-12 flex-1 items-center justify-center rounded-xl bg-accent-500 px-6 text-base font-bold text-white shadow active:bg-accent-600 sm:max-w-xs"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
