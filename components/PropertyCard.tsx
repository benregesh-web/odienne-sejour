import Link from 'next/link';
import Price from '@/components/Price';
import { CATEGORIES } from '@/lib/categories';
import { discounted } from '@/lib/promo';
import type { Property } from '@/lib/types';

type Props = {
  property: Property;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  discount?: number;
};

export default function PropertyCard({ property, checkIn, checkOut, guests, discount = 0 }: Props) {
  const images = property.property_images ?? [];
  const main = images.find((i) => i.is_main) ?? images[0];
  const cat = CATEGORIES[property.type];

  // On garde les dates choisies quand le client ouvre la fiche (séjours et restaurants)
  const params = new URLSearchParams();
  if (cat.mode !== 'request') {
    if (checkIn) params.set('check_in', checkIn);
    if (checkOut) params.set('check_out', checkOut);
    if (guests) params.set('guests', guests);
  }
  const qs = params.toString();
  const href = `/property/${property.id}${qs ? `?${qs}` : ''}`;

  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-md">
      <Link href={href} className="block">
        {main ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={main.image_url}
            alt={property.title}
            loading="lazy"
            decoding="async"
            className="h-48 w-full object-cover"
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-gradient-to-br from-brand-100 to-orange-100 text-6xl">
            {cat.emoji}
          </div>
        )}
      </Link>

      <div className="space-y-2 p-4">
        <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
          {cat.emoji} {cat.label}
        </span>

        <h2 className="text-lg font-bold leading-tight">{property.title}</h2>

        {property.address && <p className="text-sm text-gray-500">📍 {property.address}</p>}
        {cat.mode !== 'request' && (
          <p className="text-sm text-gray-500">
            👥 Jusqu&apos;à {property.max_guests} personne{property.max_guests > 1 ? 's' : ''}
          </p>
        )}

        <div className="flex items-end justify-between pt-2">
          <div>
            {discount > 0 && cat.mode === 'stay' && (
              <span className="block text-xs font-bold text-accent-600">🔥 Promo -{discount} %</span>
            )}
            <Price property={discount > 0 && cat.mode === 'stay' ? { ...property, price_per_night: discounted(property.price_per_night, discount) } : property} />
          </div>

          <Link
            href={href}
            className="flex h-12 min-w-28 items-center justify-center rounded-xl bg-brand-600 px-5 font-bold text-white active:bg-brand-700"
          >
            Voir
          </Link>
        </div>
      </div>
    </article>
  );
}
