'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { commissionOf, formatPrice, toReverse } from '@/lib/format';
import type { OrderLine } from '@/lib/types';
import { formatPhone, waLink } from '@/lib/whatsapp';
import { mapsLink } from '@/lib/delivery';
import { btn, cardCls } from '@/lib/ui';

type Status = 'en_attente_paiement' | 'nouvelle' | 'en_preparation' | 'prete' | 'en_livraison' | 'livree' | 'annulee';

type Order = {
  id: string;
  client_name: string;
  client_phone: string;
  delivery_address: string;
  note: string | null;
  items: OrderLine[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  pay_mode: 'moitie' | 'totale';
  amount_due_now: number;
  paid_amount: number;
  payment_status: 'en_attente' | 'acompte' | 'paye' | 'echoue';
  status: Status;
  created_at: string;
  commission_rate: number;
  dest_lat: number | null;
  dest_lng: number | null;
  weight_class: string | null;
  distance_km: number | null;
  owner_paid_at: string | null;
  courier_id: string | null;
  couriers: { full_name: string; phone: string } | null;
  properties: { title: string; phone: string | null } | null;
};

type Filter = 'actives' | 'nouvelle' | 'livree' | 'impayees' | 'annulee';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'actives', label: 'À traiter' },
  { value: 'nouvelle', label: 'Nouvelles' },
  { value: 'livree', label: 'Livrées' },
  { value: 'impayees', label: 'Non payées' },
  { value: 'annulee', label: 'Annulées' },
];

const STATUS_LABEL: Record<Status, string> = {
  en_attente_paiement: 'Attente paiement',
  nouvelle: 'Nouvelle',
  en_preparation: 'En préparation',
  prete: 'Prête · attend un livreur',
  en_livraison: 'En livraison',
  livree: 'Livrée',
  annulee: 'Annulée',
};

const STATUS_STYLE: Record<Status, string> = {
  en_attente_paiement: 'bg-gray-200 text-gray-700',
  nouvelle: 'bg-orange-100 text-orange-800',
  en_preparation: 'bg-blue-100 text-blue-800',
  prete: 'bg-yellow-100 text-yellow-800',
  en_livraison: 'bg-purple-100 text-purple-800',
  livree: 'bg-green-100 text-green-800',
  annulee: 'bg-gray-200 text-gray-700',
};

// Étape suivante d'une commande prise en compte
const NEXT: Partial<Record<Status, { to: Status; label: string }>> = {
  nouvelle: { to: 'en_preparation', label: '👨‍🍳 En préparation' },
  en_preparation: { to: 'prete', label: '📦 Prête : appeler un livreur' },
  prete: { to: 'en_livraison', label: '🛵 Partie en livraison (sans livreur du site)' },
  en_livraison: { to: 'livree', label: '✅ Livrée' },
};

export default function OrdersPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>('actives');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('orders')
      .select('*, properties(title, phone), couriers(full_name, phone)')
      .order('created_at', { ascending: false })
      .limit(300);
    if (err) setError(err.message);
    setItems((data as unknown as Order[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(id: string, patch: Record<string, unknown>) {
    setBusyId(id);
    setError('');
    const { error: err } = await adminDb.from('orders').update(patch).eq('id', id);
    setBusyId('');
    if (err) return setError(err.message);
    if (patch.status === 'prete') {
      const { data } = await adminDb.auth.getSession();
      fetch('/api/dispatch/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ orderId: id }),
      }).catch(() => undefined);
    }
    load();
  }

  // Paiement reçu hors CinetPay (Mobile Money envoyé directement, par exemple)
  function markPaid(o: Order, full: boolean) {
    const amount = full ? o.total : o.pay_mode === 'totale' ? o.total : o.amount_due_now;
    const done = full || o.pay_mode === 'totale';
    update(o.id, {
      paid_amount: amount,
      payment_status: done ? 'paye' : 'acompte',
      status: o.status === 'en_attente_paiement' ? 'nouvelle' : o.status,
    });
  }

  // Transmet la commande au restaurant (lui seul voit le client, jamais l'inverse)
  function ownerLink(o: Order): string | null {
    const rest = o.total - o.paid_amount;
    const lines = o.items.map((l) => `${l.qty} x ${l.name}`).join('\n');
    return waLink(
      o.properties?.phone,
      `Nouvelle commande Odienné Séjour ✅\n${lines}\nLivrer à : ${o.delivery_address}\nClient : ${o.client_name} (${formatPhone(o.client_phone)})${o.note ? `\nNote : ${o.note}` : ''}\nDéjà payé en ligne : ${formatPrice(o.paid_amount)}\nÀ encaisser à la livraison : ${formatPrice(rest)}\nRéf. ${o.id.slice(0, 8).toUpperCase()}`
    );
  }

  function cancel(o: Order) {
    if (window.confirm(`Annuler la commande de ${o.client_name} ?`)) update(o.id, { status: 'annulee' });
  }

  const shown = items.filter((o) => {
    if (filter === 'actives') return ['nouvelle', 'en_preparation', 'prete', 'en_livraison'].includes(o.status);
    if (filter === 'impayees') return o.status === 'en_attente_paiement';
    return o.status === filter;
  });
  const count = (f: Filter) =>
    items.filter((o) =>
      f === 'actives'
        ? ['nouvelle', 'en_preparation', 'prete', 'en_livraison'].includes(o.status)
        : f === 'impayees'
          ? o.status === 'en_attente_paiement'
          : o.status === f
    ).length;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Commandes à livrer</h1>
      <p className="text-sm text-gray-500">
        Une commande apparaît dans « À traiter » seulement quand le client a payé la moitié ou la totalité.
      </p>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold ${
              filter === f.value ? 'bg-brand-600 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'
            }`}
          >
            {f.label} ({count(f.value)})
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}
      {!loading && shown.length === 0 && (
        <p className={`${cardCls} text-center text-gray-500`}>Aucune commande ici.</p>
      )}

      <ul className="space-y-3">
        {shown.map((o) => {
          const busy = busyId === o.id;
          const rest = o.total - o.paid_amount;
          const unpaid = o.payment_status !== 'acompte' && o.payment_status !== 'paye';
          const next = NEXT[o.status];
          const wa = waLink(
            o.client_phone,
            unpaid
              ? `Bonjour ${o.client_name.split(' ')[0]}, votre commande (réf. ${o.id.slice(0, 8).toUpperCase()}) n'est pas encore prise en compte : le paiement de ${formatPrice(o.amount_due_now)} n'est pas arrivé.`
              : o.status === 'en_livraison'
                ? `Bonjour ${o.client_name.split(' ')[0]}, votre commande est en route 🛵 ${rest > 0 ? `Prévoyez ${formatPrice(rest)} à la livraison.` : ''}`
                : `Bonjour ${o.client_name.split(' ')[0]}, votre commande (réf. ${o.id.slice(0, 8).toUpperCase()}) est bien prise en compte ✅ ${rest > 0 ? `Reste à payer à la livraison : ${formatPrice(rest)}.` : ''}`
          );
          return (
            <li key={o.id} className={`${cardCls} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold leading-tight">{o.client_name}</p>
                  <a href={`tel:+${o.client_phone}`} className="text-sm font-semibold text-brand-700">
                    📞 {formatPhone(o.client_phone)}
                  </a>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[o.status]}`}>
                  {STATUS_LABEL[o.status]}
                </span>
              </div>

              <div className="space-y-1 text-sm text-gray-700">
                <p className="font-semibold">{o.properties?.title ?? 'Adresse supprimée'}</p>
                <ul className="rounded-xl bg-gray-50 p-3">
                  {o.items.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3">
                      <span>{l.qty} × {l.name}</span>
                      <b>{formatPrice(l.qty * l.price)}</b>
                    </li>
                  ))}
                  <li className="flex justify-between gap-3 text-gray-500">
                    <span>Livraison</span>
                    <b>{o.delivery_fee > 0 ? formatPrice(o.delivery_fee) : 'Offerte'}</b>
                  </li>
                </ul>
                <p>📍 <b>{o.delivery_address}</b></p>
                {o.dest_lat != null && o.dest_lng != null && (
                  <p>
                    <a href={mapsLink(o.dest_lat, o.dest_lng) ?? "#"} target="_blank" rel="noopener noreferrer" className="font-bold text-brand-700 underline">
                      🗺️ Ouvrir sur la carte
                    </a>
                    {o.distance_km != null && <span> · {o.distance_km} km</span>}
                    {o.weight_class && o.weight_class !== 'leger' && <span> · colis {o.weight_class}</span>}
                  </p>
                )}
                {o.note && <p>📝 {o.note}</p>}
                {o.couriers && <p>🛵 Livreur : <b>{o.couriers.full_name}</b> · {formatPhone(o.couriers.phone)}</p>}
                <p>
                  💰 Total <b>{formatPrice(o.total)}</b> ·{' '}
                  {o.payment_status === 'paye' ? (
                    <b className="text-green-700">Tout payé ✅</b>
                  ) : o.payment_status === 'acompte' ? (
                    <b className="text-green-700">Moitié payée ✅ · reste {formatPrice(rest)} à encaisser à la livraison</b>
                  ) : (
                    <b className="text-orange-700">
                      {o.payment_status === 'echoue' ? 'Paiement échoué' : 'Pas encore payé'} (attendu :{' '}
                      {formatPrice(o.amount_due_now)})
                    </b>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {next && (
                  <button type="button" disabled={busy} onClick={() => update(o.id, { status: next.to })} className={`${btn('green')} col-span-2`}>
                    {next.label}
                  </button>
                )}
                {o.status === 'livree' && rest > 0 && o.payment_status === 'acompte' && (
                  <button type="button" disabled={busy} onClick={() => update(o.id, { paid_amount: o.total, payment_status: 'paye' })} className={`${btn('light')} col-span-2`}>
                    💵 Reste encaissé ({formatPrice(rest)})
                  </button>
                )}
                {o.status === 'en_livraison' && rest > 0 && o.payment_status === 'acompte' && (
                  <p className="col-span-2 rounded-xl bg-orange-50 p-2 text-center text-xs font-semibold text-orange-800">
                    Pensez à encaisser {formatPrice(rest)} à la livraison
                  </p>
                )}
                {unpaid && o.status !== 'annulee' && (
                  <>
                    <button type="button" disabled={busy} onClick={() => markPaid(o, false)} className={btn('light', 'sm')}>
                      💵 {o.pay_mode === 'totale' ? 'Tout reçu' : 'Moitié reçue'}
                    </button>
                    {o.pay_mode === 'moitie' && (
                      <button type="button" disabled={busy} onClick={() => markPaid(o, true)} className={btn('light', 'sm')}>
                        💵 Tout reçu
                      </button>
                    )}
                  </>
                )}
                {o.status !== 'annulee' && o.status !== 'livree' && (
                  <button type="button" disabled={busy} onClick={() => cancel(o)} className={`${btn('danger', 'sm')} col-span-2`}>
                    ✖ Annuler
                  </button>
                )}
                {!unpaid && (
                  <>
                    <p className="col-span-2 rounded-xl bg-green-50 p-2 text-xs text-green-900">
                      Commission {o.commission_rate} % : <b>{formatPrice(commissionOf(o.total, o.commission_rate, o.courier_id ? o.delivery_fee : 0))}</b> · À
                      reverser au restaurant : <b>{formatPrice(toReverse(o.paid_amount, o.total, o.commission_rate, o.courier_id ? o.delivery_fee : 0))}</b>
                      {o.owner_paid_at ? ' · ✅ déjà reversé' : ''}
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => update(o.id, { owner_paid_at: o.owner_paid_at ? null : new Date().toISOString() })}
                      className={`${btn('light')} col-span-2`}
                    >
                      {o.owner_paid_at ? '↩️ Annuler « reversé »' : '🏦 Marquer comme reversé au restaurant'}
                    </button>
                    {ownerLink(o) && (
                      <a href={ownerLink(o) ?? '#'} target="_blank" rel="noopener noreferrer" className={`${btn('light')} col-span-2`}>
                        📲 Transmettre au restaurant (WhatsApp)
                      </a>
                    )}
                  </>
                )}
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn('wa')} col-span-2`}>
                    💬 Écrire au client sur WhatsApp
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
