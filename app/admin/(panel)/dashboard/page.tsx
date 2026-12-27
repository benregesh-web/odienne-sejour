'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminDb } from '@/lib/supabase-browser';
import { formatDateFR, formatPrice, todayISO } from '@/lib/format';
import { btn, cardCls } from '@/lib/ui';

type BookingLite = {
  status: 'en_attente' | 'confirmee' | 'annulee';
  payment_status: 'en_attente' | 'acompte' | 'paye' | 'echoue';
  total_price: number;
  paid_amount: number;
};

type PendingBooking = {
  id: string;
  client_name: string;
  check_in: string;
  check_out: string;
  total_price: number;
  properties: { title: string } | null;
};

type PromoLite = { is_active: boolean; start_date: string | null; end_date: string | null };

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState<BookingLite[]>([]);
  const [pending, setPending] = useState<PendingBooking[]>([]);
  const [unread, setUnread] = useState(0);
  const [activePromos, setActivePromos] = useState(0);
  const [pendingCouriers, setPendingCouriers] = useState(0);
  const [visitsToday, setVisitsToday] = useState(0);
  const [newRequests, setNewRequests] = useState(0);

  useEffect(() => {
    (async () => {
      const cr = await adminDb.from('couriers').select('id', { count: 'exact', head: true }).eq('status', 'en_attente');
      setPendingCouriers(cr.count ?? 0);
      const vis = await adminDb.rpc('visits_per_day', { p_days: 1 });
      const visRows = (vis.data as unknown as { visitors: number }[] | null) ?? [];
      setVisitsToday(Number(visRows[0]?.visitors ?? 0));
      const rq = await adminDb.from('service_requests').select('id', { count: 'exact', head: true }).eq('status', 'new');
      setNewRequests(rq.count ?? 0);
      const [b, p, m, pr] = await Promise.all([
        adminDb.from('bookings').select('status, payment_status, total_price, paid_amount'),
        adminDb
          .from('bookings')
          .select('id, client_name, check_in, check_out, total_price, properties(title)')
          .eq('status', 'en_attente')
          .order('created_at', { ascending: false })
          .limit(5),
        adminDb.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
        adminDb.from('promotions').select('is_active, start_date, end_date'),
      ]);

      if (b.error || p.error || m.error || pr.error) {
        setError((b.error || p.error || m.error || pr.error)?.message ?? 'Erreur de chargement.');
      }

      setBookings((b.data as unknown as BookingLite[] | null) ?? []);
      setPending((p.data as unknown as PendingBooking[] | null) ?? []);
      setUnread(m.count ?? 0);

      const today = todayISO();
      const promos = (pr.data as unknown as PromoLite[] | null) ?? [];
      setActivePromos(
        promos.filter(
          (x) =>
            x.is_active &&
            (!x.start_date || x.start_date <= today) &&
            (!x.end_date || x.end_date >= today)
        ).length
      );
      setLoading(false);
    })();
  }, []);

  const live = bookings.filter((x) => x.status !== 'annulee');
  const cashed = live.reduce((sum, x) => sum + (x.paid_amount ?? 0), 0);
  const toCollect = live
    .filter((x) => x.status === 'confirmee')
    .reduce((sum, x) => sum + Math.max(x.total_price - (x.paid_amount ?? 0), 0), 0);
  const pendingCount = bookings.filter((x) => x.status === 'en_attente').length;

  if (loading) return <p className="py-10 text-center text-gray-500">Chargement…</p>;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Tableau de bord</h1>

      {error && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/admin/bookings" className={`${cardCls} block`}>
          <p className="text-3xl font-extrabold text-brand-700">{bookings.length}</p>
          <p className="text-sm font-semibold text-gray-600">Réservations</p>
          <p className="text-xs text-orange-600">{pendingCount} en attente</p>
        </Link>

        <Link href="/admin/messages" className={`${cardCls} block`}>
          <p className={`text-3xl font-extrabold ${unread > 0 ? 'text-red-600' : 'text-brand-700'}`}>
            {unread}
          </p>
          <p className="text-sm font-semibold text-gray-600">Messages non lus</p>
        </Link>

        <Link href="/admin/finances" className={`${cardCls} block col-span-2`}>
          <p className="text-sm font-semibold text-gray-600">💰 Argent encaissé en ligne (voir commissions)</p>
          <p className="text-3xl font-extrabold text-brand-700">{formatPrice(cashed)}</p>
          <p className="mt-1 text-sm text-gray-500">
            + {formatPrice(toCollect)} restant à payer sur place par les clients
          </p>
        </Link>

        <Link href="/admin/visites" className={`${cardCls} block`}>
          <p className="text-3xl font-extrabold text-brand-700">{visitsToday}</p>
          <p className="text-sm font-semibold text-gray-600">👀 Visiteurs aujourd&apos;hui</p>
        </Link>

        <Link href="/admin/services" className={`${cardCls} block`}>
          <p className={`text-3xl font-extrabold ${newRequests > 0 ? 'text-red-600' : 'text-brand-700'}`}>{newRequests}</p>
          <p className="text-sm font-semibold text-gray-600">🛠️ Demandes de services</p>
        </Link>

        <Link href="/admin/promotions" className={`${cardCls} block col-span-2`}>
          <p className="text-3xl font-extrabold text-brand-700">{activePromos}</p>
          <p className="text-sm font-semibold text-gray-600">Promotions actives</p>
        </Link>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">À traiter</h2>
          <Link href="/admin/bookings" className="text-sm font-semibold text-brand-700">
            Tout voir →
          </Link>
        </div>

        {pending.length === 0 ? (
          <p className={`${cardCls} text-center text-gray-500`}>✅ Aucune réservation en attente.</p>
        ) : (
          <ul className="space-y-2">
            {pending.map((b) => (
              <li key={b.id} className={cardCls}>
                <p className="font-bold">{b.client_name}</p>
                <p className="text-sm text-gray-600">
                  {b.properties?.title ?? 'Adresse supprimée'} · {formatDateFR(b.check_in)}
                  {b.total_price > 0 && ` · ${formatPrice(b.total_price)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/admin/properties/new" className={btn('green')}>
          ➕ Ajouter une adresse
        </Link>
        <Link href="/admin/promotions" className={btn('orange')}>
          📣 Nouvelle promo
        </Link>
        <Link href="/admin/finances" className={btn('light')}>
          💰 Finances
        </Link>
        <Link href="/admin/owners" className={btn('light')}>
          🔑 Propriétaires
        </Link>
        <Link href="/admin/quartiers" className={btn('light')}>
          🏘️ Quartiers
        </Link>
        <Link href="/admin/tarifs" className={btn('light')}>
          🏷️ Tarifs livraison
        </Link>
        <Link href="/admin/gains-livreurs" className={btn('light')}>
          💸 Gains livreurs
        </Link>
        <Link href="/admin/courses" className={btn('light')}>
          📦 Courses
        </Link>
        <Link href="/admin/services" className={btn('light')}>
          🛠️ Services
        </Link>
        <Link href="/admin/annonces" className={btn('light')}>
          📰 À la une
        </Link>
        <Link href="/admin/visites" className={btn('light')}>
          👀 Visiteurs
        </Link>
        <Link href="/installer/admin" className={btn('orange')}>
          📲 Installer l&apos;admin
        </Link>
        <Link href="/admin/livreurs" className={`${btn('light')} relative`}>
          🛵 Livreurs
          {pendingCouriers > 0 && (
            <span className="ml-2 rounded-full bg-red-600 px-2 text-xs font-bold leading-5 text-white">{pendingCouriers}</span>
          )}
        </Link>
      </div>
    </div>
  );
}
