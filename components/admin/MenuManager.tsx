'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { formatPrice } from '@/lib/format';
import { catalogOf } from '@/lib/categories';
import type { MenuItem, PropertyType } from '@/lib/types';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

// Menu d'un restaurant / service de livraison : un plat = un nom + un prix.
export default function MenuManager({ propertyId, type }: { propertyId: string; type: PropertyType }) {
  const w = catalogOf(type);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('menu_items')
      .select('id, property_id, name, description, price, is_available')
      .eq('property_id', propertyId)
      .order('created_at', { ascending: true });
    if (err) setError(err.message);
    setItems((data as MenuItem[] | null) ?? []);
    setLoading(false);
  }, [propertyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const value = Number.parseInt(price.replace(/\D/g, ''), 10);
    if (!name.trim()) return setError(`Indiquez le nom du ${w.item}.`);
    if (!Number.isFinite(value) || value <= 0 || value % 5 !== 0) {
      return setError('Le prix doit être un multiple de 5 (ex : 2500, 3500).');
    }
    setBusy(true);
    const { error: err } = await adminDb
      .from('menu_items')
      .insert({ property_id: propertyId, name: name.trim(), description: desc.trim() || null, price: value });
    setBusy(false);
    if (err) return setError(err.message);
    setName('');
    setPrice('');
    setDesc('');
    load();
  }

  async function toggle(item: MenuItem) {
    const { error: err } = await adminDb.from('menu_items').update({ is_available: !item.is_available }).eq('id', item.id);
    if (err) return setError(err.message);
    setItems((l) => l.map((x) => (x.id === item.id ? { ...x, is_available: !item.is_available } : x)));
  }

  async function changePrice(item: MenuItem) {
    const input = window.prompt(`Nouveau prix de « ${item.name} » (multiple de 5) :`, String(item.price));
    if (input === null) return;
    const value = Number.parseInt(input.replace(/\D/g, ''), 10);
    if (!Number.isFinite(value) || value <= 0 || value % 5 !== 0) {
      return setError('Le prix doit être un multiple de 5 (ex : 2500, 3500).');
    }
    const { error: err } = await adminDb.from('menu_items').update({ price: value }).eq('id', item.id);
    if (err) return setError(err.message);
    setItems((l) => l.map((x) => (x.id === item.id ? { ...x, price: value } : x)));
  }

  async function remove(item: MenuItem) {
    if (!window.confirm(`Supprimer « ${item.name} » du catalogue ?`)) return;
    const { error: err } = await adminDb.from('menu_items').delete().eq('id', item.id);
    if (err) return setError(err.message);
    setItems((l) => l.filter((x) => x.id !== item.id));
  }

  return (
    <section className={`${cardCls} space-y-4`}>
      <div>
        <h2 className="text-lg font-bold">{w.adminTitle}</h2>
        <p className="text-sm text-gray-500">
          Les clients choisissent ces {w.items} pour commander. « Épuisé » cache un {w.item} sans le supprimer.
        </p>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="text-gray-500">Chargement…</p>}
      {!loading && items.length === 0 && <p className="text-sm text-gray-500">Aucun {w.item}. Ajoutez-en ci-dessous.</p>}

      <ul className="divide-y divide-gray-100">
        {items.map((item) => (
          <li key={item.id} className="space-y-2 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`font-semibold leading-tight ${item.is_available ? '' : 'text-gray-400 line-through'}`}>{item.name}</p>
                {item.description && <p className="text-xs text-gray-500">{item.description}</p>}
              </div>
              <b className="shrink-0 text-brand-700">{formatPrice(item.price)}</b>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => changePrice(item)} className={btn('light', 'sm')}>✏️ Prix</button>
              <button type="button" onClick={() => toggle(item)} className={btn('light', 'sm')}>
                {item.is_available ? '🚫 Épuisé' : '✅ Dispo'}
              </button>
              <button type="button" onClick={() => remove(item)} className={btn('danger', 'sm')}>🗑</button>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="space-y-3 border-t pt-4">
        <h3 className="font-bold">Ajouter un {w.item}</h3>
        <label className="block">
          <span className={labelCls}>Nom du {w.item}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex : Poulet braisé + attiéké" className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Prix (F)</span>
          <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="3500" className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Détail (facultatif)</span>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex : demi-poulet, oignons, piment" className={inputCls} />
        </label>
        <button type="submit" disabled={busy} className={`${btn('orange')} w-full`}>
          {busy ? 'Ajout…' : '➕ Ajouter'}
        </button>
      </form>
    </section>
  );
}
