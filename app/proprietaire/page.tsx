'use client';

import { useCallback, useEffect, useState } from 'react';
import { ownerDb } from '@/lib/supabase-browser';
import { formatDateFR, formatPrice, toReverse, commissionOf } from '@/lib/format';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

type Booking = {
  id: string; client_name: string; client_phone: string; check_in: string; check_out: string; guests: number;
  total_price: number; paid_amount: number; commission_rate: number; status: string; payment_status: string;
  owner_paid_at: string | null; room_name: string | null; properties: { title: string; type: string } | null;
};
type Order = {
  id: string; client_name: string; client_phone: string; delivery_address: string; note: string | null;
  items: { name: string; qty: number }[]; total: number; paid_amount: number; commission_rate: number;
  status: string; payment_status: string; owner_paid_at: string | null; created_at: string; courier_id?: string | null;
  properties: { title: string } | null;
};

const NEXT: Record<string, { to: string; label: string }> = {
  nouvelle: { to: 'en_preparation', label: '👨‍🍳 Je prépare' },
  en_preparation: { to: 'prete', label: '📦 Commande prête : appeler un livreur' },
  prete: { to: 'en_livraison', label: '🛵 Je livre moi-même' },
  en_livraison: { to: 'livree', label: '✅ Livrée' },
};
const SELF: Record<string, { to: string; label: string }> = {
  en_preparation: { to: 'en_livraison', label: '🛵 Je livre moi-même' },
};
const STATUS_LABEL: Record<string, string> = {
  nouvelle: 'Nouvelle (payée)', en_preparation: 'En préparation', prete: 'Prête · livreur demandé', en_livraison: 'En livraison', livree: 'Livrée', annulee: 'Annulée',
};

function tel(p: string) {
  return p.replace(/[^\d+]/g, '');
}

export default function OwnerPage() {
  const [ready, setReady] = useState(false);
  const [logged, setLogged] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const load = useCallback(async () => {
    const [b, o] = await Promise.all([
      ownerDb.from('bookings').select('*, properties(title, type)').in('payment_status', ['acompte', 'paye'])
        .neq('status', 'annulee').order('check_in', { ascending: false }),
      ownerDb.from('orders').select('*, properties(title)').in('payment_status', ['acompte', 'paye'])
        .order('created_at', { ascending: false }),
    ]);
    if (b.error || o.error) setError((b.error || o.error)?.message ?? 'Erreur');
    setBookings((b.data as unknown as Booking[] | null) ?? []);
    setOrders((o.data as unknown as Order[] | null) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await ownerDb.auth.getSession();
      if (data.session) {
        setLogged(true);
        await load();
      }
      setReady(true);
    })();
  }, [load]);

  // Rafraîchit toutes les 60 s pour voir les nouvelles commandes
  useEffect(() => {
    if (!logged) return;
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [logged, load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error: err } = await ownerDb.auth.signInWithPassword({ email, password });
    if (err) {
      setError('Email ou mot de passe incorrect.');
      setLoading(false);
      return;
    }
    const { data: links } = await ownerDb.from('property_owners').select('property_id');
    if (!links || links.length === 0) {
      await ownerDb.auth.signOut();
      setError("Ce compte n'a pas d'adresse associée. Contactez Odienné Séjour.");
      setLoading(false);
      return;
    }
    setLogged(true);
    await load();
    setLoading(false);
  }

  async function logout() {
    await ownerDb.auth.signOut();
    setLogged(false);
    setBookings([]);
    setOrders([]);
  }

  async function advance(o: Order, alt = false) {
    const n = alt ? SELF[o.status] : NEXT[o.status];
    if (!n) return;
    const { error: err } = await ownerDb.rpc('owner_set_order_status', { p_id: o.id, p_status: n.to });
    if (err) setError(err.message);
    else if (n.to === 'prete') {
      // Prévient les livreurs en ligne (téléphone qui vibre)
      const { data } = await ownerDb.auth.getSession();
      fetch('/api/dispatch/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ orderId: o.id }),
      }).catch(() => undefined);
    }
    await load();
  }

  if (!ready) return <p className="py-20 text-center text-gray-500">Chargement…</p>;

  if (!logged) {
    return (
      <main className="mx-auto max-w-sm px-4 py-12">
        <h1 className="mb-1 text-2xl font-extrabold text-brand-700">Espace propriétaire</h1>
        <p className="mb-5 text-sm text-gray-600">Odienné Séjour · consultez vos réservations et commandes payées.</p>
        <form onSubmit={login} className={`${cardCls} space-y-3`}>
          <label className="block">
            <span className={labelCls}>Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </label>
          <label className="block">
            <span className={labelCls}>Mot de passe</span>
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </label>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
          <button disabled={loading} className={`${btn('green')} w-full`}>
            {loading ? 'Connexion…' : 'Me connecter'}
          </button>
        </form>
      </main>
    );
  }

  const activeOrders = orders.filter((o) => o.status !== 'livree' && o.status !== 'annulee');
  const pastOrders = orders.filter((o) => o.status === 'livree' || o.status === 'annulee');

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-brand-700">Mes réservations</h1>
        <div className="flex gap-2">
          <button type="button" onClick={load} className={btn('light', 'sm')}>↻</button>
          <button type="button" onClick={logout} className={btn('light', 'sm')}>Sortir</button>
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      <p className="rounded-xl bg-brand-50 p-3 text-xs text-gray-700">
        Seules les réservations <b>déjà payées en ligne</b> apparaissent. Odienné Séjour garde sa commission et vous reverse le reste ;
        le « reste à encaisser » est à demander au client sur place.
      </p>

      {activeOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">🛵 Commandes à livrer</h2>
          {activeOrders.map((o) => {
            const rest = o.total - o.paid_amount;
            return (
              <div key={o.id} className={`${cardCls} space-y-2`}>
                <p className="text-xs font-bold text-orange-600">{STATUS_LABEL[o.status] ?? o.status}</p>
                <ul className="text-sm font-semibold">
                  {o.items.map((l, i) => <li key={i}>{l.qty} × {l.name}</li>)}
                </ul>
                <p className="text-sm">📍 {o.delivery_address}</p>
                {o.note && <p className="text-sm text-gray-600">📝 {o.note}</p>}
                <p className="text-sm">👤 {o.client_name} · <a className="font-bold text-brand-700" href={`tel:${tel(o.client_phone)}`}>{o.client_phone}</a></p>
                <p className="rounded-lg bg-orange-50 p-2 text-sm font-bold text-orange-800">
                  {rest > 0 ? `À encaisser à la livraison : ${formatPrice(rest)}` : 'Tout est payé ✅ rien à encaisser'}
                </p>
                {NEXT[o.status] && !(o.status === 'prete' && o.courier_id) && !(o.status === 'en_livraison' && o.courier_id) && (
                  <button type="button" onClick={() => advance(o)} className={`${btn('green')} w-full`}>{NEXT[o.status].label}</button>
                )}
                {SELF[o.status] && (
                  <button type="button" onClick={() => advance(o, true)} className={`${btn('light')} w-full`}>{SELF[o.status].label}</button>
                )}
                {o.courier_id && <p className="rounded-lg bg-purple-50 p-2 text-sm font-bold text-purple-800">🛵 Un livreur Odienné s’occupe de cette commande.</p>}
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">📅 Réservations payées</h2>
        {bookings.length === 0 && <p className={`${cardCls} text-center text-gray-500`}>Aucune réservation payée pour l’instant.</p>}
        {bookings.map((b) => {
          const rest = b.total_price - b.paid_amount;
          return (
            <div key={b.id} className={`${cardCls} space-y-1`}>
              <p className="font-bold">{b.properties?.title}</p>
              {b.room_name && <p className="text-sm font-bold text-brand-700">🛏️ {b.room_name}</p>}
              <p className="text-sm">📆 {formatDateFR(b.check_in)} → {formatDateFR(b.check_out)} · 👥 {b.guests}</p>
              <p className="text-sm">👤 {b.client_name} · <a className="font-bold text-brand-700" href={`tel:${tel(b.client_phone)}`}>{b.client_phone}</a></p>
              <p className="text-sm text-green-700">Payé en ligne : <b>{formatPrice(b.paid_amount)}</b></p>
              <p className="rounded-lg bg-orange-50 p-2 text-sm font-bold text-orange-800">
                {rest > 0 ? `Reste à encaisser à l’arrivée : ${formatPrice(rest)}` : 'Tout est payé ✅'}
              </p>
              <p className="text-xs text-gray-500">
                Pour vous : {formatPrice(toReverse(b.paid_amount, b.total_price, b.commission_rate))} déjà versés par Odienné Séjour
                {b.owner_paid_at ? ' ✅ (reversé)' : ' (reversement en cours)'} · commission {b.commission_rate} % = {formatPrice(commissionOf(b.total_price, b.commission_rate))}
              </p>
            </div>
          );
        })}
      </section>

      {pastOrders.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Commandes terminées</h2>
          {pastOrders.map((o) => (
            <p key={o.id} className={`${cardCls} text-sm`}>
              {o.client_name} · {formatPrice(o.total)} · {STATUS_LABEL[o.status]}{o.owner_paid_at ? ' · ✅ reversé' : ''}
            </p>
          ))}
        </section>
      )}
    </main>
  );
}
