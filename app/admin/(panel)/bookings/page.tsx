'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { formatDateFR, formatPrice } from '@/lib/format';
import { formatPhone, waLink } from '@/lib/whatsapp';
import { btn, cardCls } from '@/lib/ui';

type Booking = {
  id: string;
  client_name: string;
  client_phone: string;
  check_in: string;
  check_out: string;
  guests: number;
  total_price: number;
  payment_method: 'cinetpay' | 'espece';
  payment_status: 'en_attente' | 'paye' | 'echoue';
  status: 'en_attente' | 'confirmee' | 'annulee';
  created_at: string;
  properties: { title: string; type: string } | null;
};

type Filter = 'en_attente' | 'confirmee' | 'annulee' | 'toutes';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'en_attente', label: 'En attente' },
  { value: 'confirmee', label: 'Confirmées' },
  { value: 'annulee', label: 'Annulées' },
  { value: 'toutes', label: 'Toutes' },
];

const STATUS_STYLE: Record<Booking['status'], string> = {
  en_attente: 'bg-orange-100 text-orange-800',
  confirmee: 'bg-green-100 text-green-800',
  annulee: 'bg-gray-200 text-gray-700',
};

const STATUS_LABEL: Record<Booking['status'], string> = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  annulee: 'Annulée',
};

export default function BookingsPage() {
  const [items, setItems] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<Filter>('en_attente');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('bookings')
      .select('*, properties(title, type)')
      .order('created_at', { ascending: false })
      .limit(300);
    if (err) setError(err.message);
    setItems((data as unknown as Booking[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function update(id: string, patch: Partial<Pick<Booking, 'status' | 'payment_status'>>) {
    setBusyId(id);
    setError('');
    const { error: err } = await adminDb.from('bookings').update(patch).eq('id', id);
    if (err) setError(err.message);
    else setItems((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    setBusyId('');
  }

  function cancel(b: Booking) {
    if (window.confirm(`Annuler la réservation de ${b.client_name} ?`)) {
      update(b.id, { status: 'annulee' });
    }
  }

  const counts: Record<Filter, number> = {
    en_attente: items.filter((b) => b.status === 'en_attente').length,
    confirmee: items.filter((b) => b.status === 'confirmee').length,
    annulee: items.filter((b) => b.status === 'annulee').length,
    toutes: items.length,
  };
  const shown = filter === 'toutes' ? items : items.filter((b) => b.status === filter);

  function messageFor(b: Booking): string {
    const first = b.client_name.split(' ')[0];
    const ref = b.id.slice(0, 8).toUpperCase();
    const where = b.properties?.title ?? 'notre établissement';
    const when =
      b.properties?.type === 'restaurant'
        ? `le ${formatDateFR(b.check_in)}`
        : `du ${formatDateFR(b.check_in)} au ${formatDateFR(b.check_out)}`;
    if (b.status === 'confirmee') {
      return `Bonjour ${first}, votre réservation chez ${where} ${when} est confirmée ✅ (réf. ${ref}). Merci et à bientôt à Odienné !`;
    }
    if (b.status === 'annulee') {
      return `Bonjour ${first}, votre réservation chez ${where} ${when} (réf. ${ref}) a été annulée. Écrivez-nous si vous souhaitez une autre date.`;
    }
    return `Bonjour ${first}, nous avons bien reçu votre demande chez ${where} ${when} (réf. ${ref}). Nous vous confirmons très vite.`;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Réservations</h1>

      {/* Filtres */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-bold ${
              filter === f.value
                ? 'bg-brand-600 text-white'
                : 'bg-white text-gray-700 ring-1 ring-gray-200'
            }`}
          >
            {f.label} ({counts[f.value]})
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}

      {!loading && shown.length === 0 && (
        <p className={`${cardCls} text-center text-gray-500`}>Aucune réservation ici.</p>
      )}

      <ul className="space-y-3">
        {shown.map((b) => {
          const isRestaurant = b.properties?.type === 'restaurant';
          const wa = waLink(b.client_phone, messageFor(b));
          const busy = busyId === b.id;
          return (
            <li key={b.id} className={`${cardCls} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold leading-tight">{b.client_name}</p>
                  <a href={`tel:+${b.client_phone}`} className="text-sm font-semibold text-brand-700">
                    📞 {formatPhone(b.client_phone)}
                  </a>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[b.status]}`}>
                  {STATUS_LABEL[b.status]}
                </span>
              </div>

              <div className="space-y-1 text-sm text-gray-700">
                <p className="font-semibold">{b.properties?.title ?? 'Adresse supprimée'}</p>
                <p>
                  📅 {isRestaurant
                    ? formatDateFR(b.check_in)
                    : `${formatDateFR(b.check_in)} → ${formatDateFR(b.check_out)}`}
                </p>
                <p>👥 {b.guests} personne{b.guests > 1 ? 's' : ''}</p>
                {!isRestaurant && (
                  <p>
                    💰 <span className="font-bold">{formatPrice(b.total_price)}</span> ·{' '}
                    {b.payment_method === 'cinetpay' ? 'CinetPay' : 'Espèces'} ·{' '}
                    <span
                      className={
                        b.payment_status === 'paye'
                          ? 'font-bold text-green-700'
                          : b.payment_status === 'echoue'
                            ? 'font-bold text-red-600'
                            : 'text-orange-700'
                      }
                    >
                      {b.payment_status === 'paye'
                        ? 'Payé ✅'
                        : b.payment_status === 'echoue'
                          ? 'Paiement échoué'
                          : 'Pas encore payé'}
                    </span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {b.status !== 'confirmee' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => update(b.id, { status: 'confirmee' })}
                    className={btn('green')}
                  >
                    ✅ {b.status === 'annulee' ? 'Rouvrir et valider' : 'Valider'}
                  </button>
                )}
                {b.status !== 'annulee' && (
                  <button type="button" disabled={busy} onClick={() => cancel(b)} className={btn('danger')}>
                    ✖ Annuler
                  </button>
                )}
                {!isRestaurant && b.payment_status !== 'paye' && b.status !== 'annulee' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => update(b.id, { payment_status: 'paye' })}
                    className={`${btn('light')} col-span-2`}
                  >
                    💵 Marquer comme payé
                  </button>
                )}
                {wa && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btn('wa')} col-span-2`}
                  >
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
