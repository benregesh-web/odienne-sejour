import Link from 'next/link';
import { redirect } from 'next/navigation';
import BookingForm from '@/components/BookingForm';
import { CATEGORIES } from '@/lib/categories';
import { formatPrice, UUID_RE } from '@/lib/format';
import { discounted } from '@/lib/promo';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { TYPE_EMOJI, type PropertyType } from '@/lib/types';

type SearchParams = {
  property?: string;
  room?: string;
  check_in?: string;
  check_out?: string;
  guests?: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const metadata = { title: 'Réserver — Odienné Séjour' };

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;

  const property =
    isSupabaseConfigured && sp.property && UUID_RE.test(sp.property)
      ? (
          await supabase
            .from('properties')
            .select('id, title, type, price_per_night, max_guests')
            .eq('id', sp.property)
            .eq('is_active', true)
            .maybeSingle()
        ).data
      : null;

  if (!property) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-5xl">🤔</p>
        <h1 className="mt-4 text-xl font-extrabold">Quel établissement voulez-vous réserver ?</h1>
        <p className="mt-2 text-gray-600">Choisissez-en un depuis la liste, puis appuyez sur Réserver.</p>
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

  // Pressing, supermarché, terrain, servante, maison : pas de réservation, une demande
  if (CATEGORIES[type]?.mode === 'request') redirect(`/demande?property=${property.id}`);

  const guests = Number.parseInt(sp.guests ?? '', 10);

  // Hôtels et résidences avec chambres : il faut en avoir choisi une
  let room: { id: string; name: string; price_per_night: number; max_guests: number } | null = null;
  if (type === 'hotel' || type === 'residence') {
    const { data: roomRows } = await supabase
      .from('rooms')
      .select('id, name, price_per_night, max_guests')
      .eq('property_id', property.id)
      .eq('is_active', true);
    const list = (roomRows as { id: string; name: string; price_per_night: number; max_guests: number }[] | null) ?? [];
    if (list.length > 0) {
      room = list.find((r) => r.id === sp.room) ?? null;
      if (!room) redirect(`/property/${property.id}#chambres`);
    }
  }
  const discount =
    type === 'hotel' || type === 'residence'
      ? (((await supabase.rpc('property_discount', { p_property_id: property.id })).data as number | null) ?? 0)
      : 0;
  const basePrice = room ? room.price_per_night : property.price_per_night;
  const unitPrice = discounted(basePrice, discount);

  return (
    <div className="mx-auto max-w-xl px-4 py-5">
      <Link href={`/property/${property.id}`} className="text-sm font-semibold text-brand-700">
        ← Retour à la fiche
      </Link>

      <div className="mb-5 mt-3">
        <h1 className="text-2xl font-extrabold leading-tight">
          {type === 'restaurant' ? 'Réserver une table' : 'Réserver'}
        </h1>
        <p className="mt-1 text-gray-600">
          {TYPE_EMOJI[type]} {property.title} ·{' '}
          <span className="font-semibold text-brand-700">
            {discount > 0 && <span className="mr-1 text-gray-400 line-through">{formatPrice(basePrice)}</span>}
            {formatPrice(unitPrice)}
            {type !== 'restaurant' && ' / nuit'}
            {discount > 0 && <span className="ml-1 text-accent-600">🔥 -{discount} %</span>}
          </span>
        </p>
        {room && (
          <p className="mt-1 inline-block rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
            🛏️ {room.name}
          </p>
        )}
      </div>

      <BookingForm
        property={{
          id: property.id,
          title: property.title,
          type,
          price_per_night: unitPrice,
          max_guests: room ? room.max_guests : property.max_guests,
          room_id: room?.id ?? null,
        }}
        initial={{
          checkIn: sp.check_in && DATE_RE.test(sp.check_in) ? sp.check_in : '',
          checkOut: sp.check_out && DATE_RE.test(sp.check_out) ? sp.check_out : '',
          guests: Number.isInteger(guests) && guests > 0 ? guests : 2,
        }}
      />
    </div>
  );
}
