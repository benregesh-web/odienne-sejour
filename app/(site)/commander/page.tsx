import Link from 'next/link';
import OrderForm from '@/components/OrderForm';
import { CATEGORIES, catalogOf } from '@/lib/categories';
import { UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { MenuItem, PropertyType } from '@/lib/types';

export const metadata = { title: 'Commander en livraison — Odienné Séjour' };

export default async function OrderPage({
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
            .select('id, title, type, delivery_enabled, delivery_fee')
            .eq('id', sp.property)
            .eq('is_active', true)
            .maybeSingle()
        ).data
      : null;

  const menu: MenuItem[] = property
    ? (((
        await supabase
          .from('menu_items')
          .select('id, property_id, name, description, price, is_available')
          .eq('property_id', property.id)
          .eq('is_available', true)
          .order('created_at', { ascending: true })
      ).data as MenuItem[] | null) ?? [])
    : [];

  const geo = property
    ? Boolean((await supabase.rpc('property_has_geo', { p_property_id: property.id })).data)
    : false;

  const ok =
    property &&
    property.delivery_enabled &&
    CATEGORIES[property.type as PropertyType]?.hasMenu &&
    menu.length > 0;

  if (!property || !ok) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-5xl">🛵</p>
        <h1 className="mt-4 text-xl font-extrabold">Livraison indisponible</h1>
        <p className="mt-2 text-gray-600">Cette adresse ne prend pas de commande en ligne pour le moment.</p>
        <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white">
          Voir les adresses
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-5">
      <Link href={`/property/${property.id}`} className="text-sm font-semibold text-brand-700">
        ← Retour à la fiche
      </Link>
      <div className="mb-5 mt-3">
        <h1 className="text-2xl font-extrabold leading-tight">{catalogOf(property.type as PropertyType).order}</h1>
        <p className="text-gray-600">{property.title} · livraison à domicile, bureau ou chantier</p>
      </div>
      <OrderForm
        property={{ id: property.id, title: property.title, delivery_fee: property.delivery_fee, geo }}
        menu={menu}
        words={{
          pick: catalogOf(property.type as PropertyType).pick,
          item: catalogOf(property.type as PropertyType).item,
          items: catalogOf(property.type as PropertyType).items,
        }}
      />
    </div>
  );
}
