'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminDb } from '@/lib/supabase-browser';
import { CATEGORIES, priceText } from '@/lib/categories';
import { TYPE_EMOJI, TYPE_LABELS, type Property } from '@/lib/types';
import { btn, cardCls } from '@/lib/ui';

export default function PropertiesPage() {
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error: err } = await adminDb
        .from('properties')
        .select('*, property_images(image_url, is_main)')
        .order('created_at', { ascending: false });
      if (err) setError(err.message);
      setItems((data as unknown as Property[] | null) ?? []);
      setLoading(false);
    })();
  }, []);

  async function toggleActive(p: Property) {
    const next = !p.is_active;
    const { error: err } = await adminDb.from('properties').update({ is_active: next }).eq('id', p.id);
    if (err) return setError(err.message);
    setItems((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: next } : x)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Adresses</h1>
        <Link href="/admin/properties/new" className={btn('orange', 'sm')}>
          ➕ Ajouter
        </Link>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}
      {!loading && items.length === 0 && (
        <p className={`${cardCls} text-center text-gray-500`}>
          Aucune adresse. Appuyez sur « Ajouter » pour créer la première.
        </p>
      )}

      <ul className="space-y-3">
        {items.map((p) => {
          const imgs = p.property_images ?? [];
          const main = imgs.find((i) => i.is_main) ?? imgs[0];
          return (
            <li key={p.id} className={`${cardCls} space-y-3`}>
              <div className="flex gap-3">
                {main ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={main.image_url} alt="" loading="lazy" className="h-20 w-24 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-3xl">
                    {TYPE_EMOJI[p.type]}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-brand-700">
                    {TYPE_EMOJI[p.type]} {TYPE_LABELS[p.type]}
                  </p>
                  <p className="truncate text-lg font-bold leading-tight">{p.title}</p>
                  <p className="text-sm text-gray-600">
                    {priceText(p) ?? 'Sans prix affiché'}
                    {CATEGORIES[p.type]?.mode !== 'request' && ` · 👥 ${p.max_guests}`}
                  </p>
                  <p className={`text-xs font-bold ${p.is_active ? 'text-green-700' : 'text-gray-500'}`}>
                    {p.is_active ? '● Visible sur le site' : '○ Cachée'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link href={`/admin/properties/${p.id}`} className={btn('green', 'sm')}>
                  ✏️ Modifier
                </Link>
                <button type="button" onClick={() => toggleActive(p)} className={btn('light', 'sm')}>
                  {p.is_active ? '🙈 Cacher' : '👁 Afficher'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
