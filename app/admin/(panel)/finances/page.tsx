'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { commissionOf, formatPrice, toReverse } from '@/lib/format';
import { btn, cardCls } from '@/lib/ui';

type Row = {
  kind: 'booking' | 'order';
  id: string;
  property_id: string;
  title: string;
  total: number;
  paid: number;
  rate: number;
  reversed: boolean;
  fee: number;
};

// Argent encaissé par le site, commission gardée, et ce qu'il reste à reverser à chaque propriétaire.
export default function FinancesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    const [b, o] = await Promise.all([
      adminDb
        .from('bookings')
        .select('id, property_id, total_price, paid_amount, commission_rate, owner_paid_at, status, properties(title)')
        .gt('paid_amount', 0)
        .neq('status', 'annulee'),
      adminDb
        .from('orders')
        .select('id, property_id, total, paid_amount, commission_rate, owner_paid_at, status, delivery_fee, courier_id, properties(title)')
        .gt('paid_amount', 0)
        .neq('status', 'annulee'),
    ]);
    if (b.error || o.error) setError((b.error || o.error)?.message ?? 'Erreur');
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const bk: Row[] = ((b.data as any[]) ?? []).map((x) => ({
      kind: 'booking', id: x.id, property_id: x.property_id, title: x.properties?.title ?? 'Adresse supprimée',
      total: x.total_price, paid: x.paid_amount, rate: x.commission_rate, reversed: Boolean(x.owner_paid_at), fee: 0,
    }));
    const od: Row[] = ((o.data as any[]) ?? []).map((x) => ({
      kind: 'order', id: x.id, property_id: x.property_id, title: x.properties?.title ?? 'Adresse supprimée',
      total: x.total, paid: x.paid_amount, rate: x.commission_rate, reversed: Boolean(x.owner_paid_at),
      fee: x.courier_id ? x.delivery_fee : 0,
    }));
    /* eslint-enable @typescript-eslint/no-explicit-any */
    setRows([...bk, ...od]);
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  const totals = useMemo(() => {
    const t = { paid: 0, commission: 0, due: 0 };
    for (const r of rows) {
      t.paid += r.paid;
      t.commission += r.paid - toReverse(r.paid, r.total, r.rate, r.fee);
      if (!r.reversed) t.due += toReverse(r.paid, r.total, r.rate, r.fee);
    }
    return t;
  }, [rows]);

  const byProperty = useMemo(() => {
    const m = new Map<string, { id: string; title: string; due: number; commission: number; items: Row[] }>();
    for (const r of rows) {
      const g = m.get(r.property_id) ?? { id: r.property_id, title: r.title, due: 0, commission: 0, items: [] };
      g.commission += r.paid - toReverse(r.paid, r.total, r.rate, r.fee);
      if (!r.reversed) {
        g.due += toReverse(r.paid, r.total, r.rate, r.fee);
        g.items.push(r);
      }
      m.set(r.property_id, g);
    }
    return [...m.values()].sort((a, b) => b.due - a.due);
  }, [rows]);

  // Marque tout ce qui est dû à ce propriétaire comme reversé
  async function reverseAll(g: { id: string; items: Row[] }) {
    if (!confirm('Confirmer : vous avez bien envoyé cet argent au propriétaire ?')) return;
    setBusy(g.id);
    const now = new Date().toISOString();
    const bk = g.items.filter((r) => r.kind === 'booking').map((r) => r.id);
    const od = g.items.filter((r) => r.kind === 'order').map((r) => r.id);
    const res = await Promise.all([
      bk.length ? adminDb.from('bookings').update({ owner_paid_at: now }).in('id', bk) : null,
      od.length ? adminDb.from('orders').update({ owner_paid_at: now }).in('id', od) : null,
    ]);
    const err = res.find((r) => r?.error)?.error;
    if (err) setError(err.message);
    await load();
    setBusy('');
  }

  if (loading) return <p className="py-10 text-center text-gray-500">Chargement…</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">💰 Finances</h1>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}

      <div className="grid grid-cols-2 gap-3">
        <div className={cardCls}>
          <p className="text-xs font-semibold text-gray-600">Encaissé en ligne</p>
          <p className="text-xl font-extrabold text-brand-700">{formatPrice(totals.paid)}</p>
        </div>
        <div className={cardCls}>
          <p className="text-xs font-semibold text-gray-600">Votre commission</p>
          <p className="text-xl font-extrabold text-green-700">{formatPrice(totals.commission)}</p>
        </div>
        <div className={`${cardCls} col-span-2`}>
          <p className="text-xs font-semibold text-gray-600">À reverser aux propriétaires</p>
          <p className="text-2xl font-extrabold text-orange-600">{formatPrice(totals.due)}</p>
        </div>
      </div>

      <h2 className="text-lg font-bold">Par adresse</h2>
      {byProperty.length === 0 && <p className={`${cardCls} text-center text-gray-500`}>Aucun paiement pour l’instant.</p>}
      <ul className="space-y-3">
        {byProperty.map((g) => (
          <li key={g.id} className={`${cardCls} space-y-2`}>
            <p className="font-bold">{g.title}</p>
            <p className="text-sm text-gray-600">
              Commission gagnée : {formatPrice(g.commission)} · {g.items.length} paiement(s) à reverser
            </p>
            <p className="text-lg font-extrabold text-orange-600">À reverser : {formatPrice(g.due)}</p>
            {g.due > 0 && (
              <button type="button" disabled={busy === g.id} onClick={() => reverseAll(g)} className={`${btn('green', 'sm')} w-full`}>
                🏦 J’ai tout reversé à ce propriétaire
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-500">
        Commission calculée sur le total de chaque réservation/commande. Le montant à reverser = ce que le client a payé en
        ligne − votre commission (le reste sera encaissé par le propriétaire sur place).
      </p>
    </div>
  );
}
