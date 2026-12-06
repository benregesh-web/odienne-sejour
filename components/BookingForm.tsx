'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { addDaysISO, formatPrice, nightsBetween, todayISO } from '@/lib/format';
import type { PropertyType } from '@/lib/types';

type Props = {
  property: {
    id: string;
    title: string;
    type: PropertyType;
    price_per_night: number;
    max_guests: number;
    room_id?: string | null;
  };
  initial: { checkIn: string; checkOut: string; guests: number };
};

export default function BookingForm({ property, initial }: Props) {
  const router = useRouter();
  const today = todayISO();
  const isRestaurant = property.type === 'restaurant';
  const maxGuests = Math.min(property.max_guests, 20);

  const startDate = initial.checkIn >= today ? initial.checkIn : '';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [checkIn, setCheckIn] = useState(startDate);
  const [checkOut, setCheckOut] = useState(
    initial.checkOut > startDate && startDate ? initial.checkOut : ''
  );
  const [guests, setGuests] = useState(Math.min(Math.max(initial.guests, 1), maxGuests));
  const [payMode, setPayMode] = useState<'moitie' | 'totale'>('moitie');
  const [promo, setPromo] = useState(true); // cochée par défaut
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const nights = useMemo(() => nightsBetween(checkIn, checkOut), [checkIn, checkOut]);
  const total = isRestaurant ? 0 : nights * property.price_per_night;
  const half = Math.ceil(total / 10) * 5;
  const dueNow = payMode === 'totale' ? total : half;

  function onCheckInChange(value: string) {
    setCheckIn(value);
    // Si le départ n'est plus après l'arrivée, on le décale d'un jour
    if (value && checkOut && checkOut <= value) setCheckOut(addDaysISO(value, 1));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!checkIn) return setError("Choisissez votre date d'arrivée.");
    if (!isRestaurant && nights < 1) return setError('Choisissez une date de départ après la date d’arrivée.');

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc('create_booking', {
      p_property_id: property.id,
      p_client_name: name,
      p_client_phone: phone,
      p_check_in: checkIn,
      p_check_out: isRestaurant ? addDaysISO(checkIn, 1) : checkOut,
      p_guests: guests,
      p_payment_method: isRestaurant ? 'espece' : 'cinetpay',
      p_receive_promo: promo,
      p_pay_mode: payMode,
      p_room_id: property.room_id ?? null,
    });

    if (rpcError || !data) {
      setLoading(false);
      setError(rpcError?.message || 'Une erreur est survenue. Réessayez dans un instant.');
      return;
    }

    // Paiement en avance : on envoie le client sur la page CinetPay.
    // Si CinetPay n'est pas encore branché (ou en panne), on passe à la confirmation
    // et le propriétaire contacte le client : la réservation n'est jamais perdue.
    if (!isRestaurant) {
      try {
        const res = await fetch('/api/payment/cinetpay/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bookingId: data }),
        });
        const json = (await res.json().catch(() => ({}))) as { paymentUrl?: string };
        if (json.paymentUrl) {
          window.location.href = json.paymentUrl;
          return;
        }
      } catch {
        /* on continue vers la confirmation */
      }
    }

    router.push(`/booking/success?id=${data}`);
  }

  const fieldClass =
    'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">Vos informations</h2>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">Votre nom</span>
            <input
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex : Koné Mamadou"
              className={fieldClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">
              Téléphone (WhatsApp de préférence)
            </span>
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07 00 00 00 00"
              className={fieldClass}
            />
          </label>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">{isRestaurant ? 'Votre table' : 'Votre séjour'}</h2>
        <div className="space-y-3">
          <div className={isRestaurant ? '' : 'grid grid-cols-2 gap-3'}>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">
                {isRestaurant ? 'Date' : 'Arrivée'}
              </span>
              <input
                required
                type="date"
                min={today}
                value={checkIn}
                onChange={(e) => onCheckInChange(e.target.value)}
                className={fieldClass}
              />
            </label>
            {!isRestaurant && (
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">Départ</span>
                <input
                  required
                  type="date"
                  min={checkIn ? addDaysISO(checkIn, 1) : today}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className={fieldClass}
                />
              </label>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">
              Nombre de personnes
            </span>
            <select
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className={fieldClass}
            >
              {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n > 1 ? 'personnes' : 'personne'}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Prix total automatique */}
      {!isRestaurant && (
        <div className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
          <div className="flex items-center justify-between text-sm text-gray-700">
            <span>
              {formatPrice(property.price_per_night)} × {nights} nuit{nights > 1 ? 's' : ''}
            </span>
            <span>{formatPrice(total)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-brand-100 pt-2">
            <span className="font-bold">Total à payer</span>
            <span className="text-2xl font-extrabold text-brand-700">{formatPrice(total)}</span>
          </div>
        </div>
      )}

      {/* Paiement : toujours en ligne via le site (moitié ou total) */}
      {!isRestaurant ? (
        <fieldset className="rounded-2xl bg-white p-4 shadow-sm">
          <legend className="sr-only">Mode de paiement</legend>
          <h2 className="mb-3 text-lg font-bold">Comment payer ?</h2>
          <div className="space-y-3">
            {[
              {
                value: 'moitie' as const,
                title: '½ La moitié maintenant',
                hint: `${formatPrice(half)} en ligne, le reste (${formatPrice(Math.max(total - half, 0))}) sur place`,
              },
              {
                value: 'totale' as const,
                title: '📲 Tout payer maintenant',
                hint: `${formatPrice(total)} en ligne, rien à payer sur place`,
              },
            ].map((opt) => (
              <label key={opt.value} className="block cursor-pointer">
                <input
                  type="radio"
                  name="payment"
                  value={opt.value}
                  checked={payMode === opt.value}
                  onChange={() => setPayMode(opt.value)}
                  className="peer sr-only"
                />
                <span className="block rounded-xl border-2 border-gray-200 p-4 transition peer-checked:border-brand-600 peer-checked:bg-brand-50">
                  <span className="block font-bold">{opt.title}</span>
                  <span className="block text-sm text-gray-500">{opt.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Paiement sécurisé : Orange Money, MTN, Moov, Wave ou carte. La réservation est confirmée dès que le
            paiement est reçu.
          </p>
        </fieldset>
      ) : (
        <p className="rounded-xl bg-white p-4 text-sm text-gray-700 shadow-sm">
          💵 Réservation de table gratuite. Vous payez vos plats sur place.
        </p>
      )}

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <input
          type="checkbox"
          checked={promo}
          onChange={(e) => setPromo(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 accent-green-600"
        />
        <span className="text-sm">
          <span className="font-semibold">Recevoir les promos sur WhatsApp</span>
          <span className="block text-gray-500">Un message au maximum par jour. Vous pouvez arrêter quand vous voulez.</span>
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          ⚠️ {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600 disabled:opacity-60"
      >
        {loading
          ? 'Envoi en cours…'
          : isRestaurant
            ? 'Réserver ma table'
            : `📲 Payer ${formatPrice(dueNow)} et réserver`}
      </button>
    </form>
  );
}
