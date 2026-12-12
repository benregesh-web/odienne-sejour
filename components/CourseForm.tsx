'use client';

import { useEffect, useState } from 'react';
import LocationPicker from '@/components/LocationPicker';
import QuartierPicker from '@/components/QuartierPicker';
import { useQuartiers } from '@/lib/quartiers';
import { WEIGHTS, type GeoPoint, type Weight } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { supabase } from '@/lib/supabase';

const field =
  'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

// Course libre : un livreur récupère un colis au point A et le dépose au point B.
// Le prix dépend de la distance et du poids ; tout se paie en ligne avant le départ.
export default function CourseForm() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pickup, setPickup] = useState('');
  const [pickupPos, setPickupPos] = useState<GeoPoint | null>(null);
  const [dropoff, setDropoff] = useState('');
  const [dropoffPos, setDropoffPos] = useState<GeoPoint | null>(null);
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState<Weight>('leger');
  const { quartiers } = useQuartiers();
  const zones = quartiers.length > 0;
  const [fromQ, setFromQ] = useState('');
  const [toQ, setToQ] = useState('');
  const [quote, setQuote] = useState<{ fee: number; km: number } | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (zones ? !fromQ || !toQ : !pickupPos || !dropoffPos) {
      setQuote(null);
      return;
    }
    let active = true;
    setQuoteError('');
    Promise.resolve(zones
      ? supabase.rpc('quartier_quote', { p_from: fromQ, p_to: toQ, p_weight: weight })
      : supabase.rpc('delivery_quote', {
          p_from_lat: pickupPos!.lat,
          p_from_lng: pickupPos!.lng,
          p_to_lat: dropoffPos!.lat,
          p_to_lng: dropoffPos!.lng,
          p_weight: weight,
        })
    )
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) {
          setQuote(null);
          return setQuoteError(err.message);
        }
        const row = ((data as { distance_km: number; fee: number }[] | null) ?? [])[0];
        setQuote(row ? { fee: row.fee, km: Number(row.distance_km) } : null);
      });
    return () => {
      active = false;
    };
  }, [zones, fromQ, toQ, pickupPos, dropoffPos, weight]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const qa = quartiers.find((q) => q.id === fromQ);
    const qb = quartiers.find((q) => q.id === toQ);
    if (zones && (!qa || !qb)) return setError('Choisissez le quartier de départ et celui d’arrivée.');
    if (!zones && (!pickupPos || !dropoffPos)) return setError('Choisissez le départ et l’arrivée sur la carte (ou avec « Ma position »).');
    if (!quote) return setError(quoteError || 'Le prix n’est pas encore calculé. Patientez une seconde.');

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc('create_course', {
      p_client_name: name.trim(),
      p_client_phone: phone,
      p_pickup_address: zones && qa ? `${qa.name} — ${pickup.trim()}` : pickup.trim(),
      p_pickup_lat: zones && qa ? qa.lat : pickupPos!.lat,
      p_pickup_lng: zones && qa ? qa.lng : pickupPos!.lng,
      p_dropoff_address: zones && qb ? `${qb.name} — ${dropoff.trim()}` : dropoff.trim(),
      p_dropoff_lat: zones && qb ? qb.lat : dropoffPos!.lat,
      p_dropoff_lng: zones && qb ? qb.lng : dropoffPos!.lng,
      p_description: description.trim(),
      p_weight: weight,
      p_from_quartier: zones ? fromQ : null,
      p_to_quartier: zones ? toQ : null,
    });
    if (rpcError || !data) {
      setLoading(false);
      return setError(rpcError?.message || 'La demande n’a pas pu partir. Réessayez.');
    }

    const courseId = String(data);
    try {
      const res = await fetch('/api/payment/cinetpay/course/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      const json = (await res.json().catch(() => ({}))) as { paymentUrl?: string };
      if (json.paymentUrl) {
        window.location.href = json.paymentUrl;
        return;
      }
    } catch {
      /* on continue vers la confirmation */
    }
    window.location.href = `/course/merci?id=${courseId}`;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 pb-6">
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">1. Où récupérer le colis ?</h2>
        {zones ? (
          <QuartierPicker quartiers={quartiers} quartierId={fromQ} onQuartier={setFromQ} detail={pickup} onDetail={setPickup}
            quartierLabel="Quartier de départ" detailLabel="Précision (repère, nom de la boutique…)" />
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">Adresse de départ</span>
              <input required value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="Boutique, maison, quartier, repère…" className={field} />
            </label>
            <LocationPicker value={pickupPos} onChange={setPickupPos} label="🗺️ Choisir sur la carte" />
          </>
        )}
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">2. Où livrer ?</h2>
        {zones ? (
          <QuartierPicker quartiers={quartiers} quartierId={toQ} onQuartier={setToQ} detail={dropoff} onDetail={setDropoff}
            quartierLabel="Quartier d’arrivée" detailLabel="Précision (repère, maison, chantier…)" />
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">Adresse d&apos;arrivée</span>
              <input required value={dropoff} onChange={(e) => setDropoff(e.target.value)} placeholder="Maison, chantier, bureau, quartier…" className={field} />
            </label>
            <LocationPicker value={dropoffPos} onChange={setDropoffPos} label="🗺️ Choisir sur la carte" />
          </>
        )}
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">3. Le colis</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Que faut-il transporter ?</span>
          <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex : un sac de riz, des documents, un colis fermé…"
            className="w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Poids</span>
          <select value={weight} onChange={(e) => setWeight(e.target.value as Weight)} className={field}>
            {WEIGHTS.map((w) => (
              <option key={w.value} value={w.value}>{w.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">4. Vos coordonnées</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Votre nom</span>
          <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Téléphone (WhatsApp de préférence)</span>
          <input required type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 00 00 00 00" className={field} />
        </label>
      </div>

      <div className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
        {quote ? (
          <>
            <p className="text-sm text-gray-700">Distance estimée : {quote.km} km</p>
            <p className="mt-1 flex items-center justify-between">
              <span className="font-bold">Prix de la course</span>
              <span className="text-2xl font-extrabold text-brand-700">{formatPrice(quote.fee)}</span>
            </p>
            <p className="mt-1 text-xs text-gray-500">Payé en ligne avant le départ (Orange Money, MTN, Moov, Wave ou carte).</p>
          </>
        ) : (
          <p className="text-sm text-gray-600">{quoteError || 'Le prix s’affiche dès que vous avez choisi le départ et l’arrivée.'}</p>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}

      <button type="submit" disabled={loading || !quote}
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600 disabled:opacity-50">
        {loading ? 'Un instant…' : quote ? `📲 Payer ${formatPrice(quote.fee)} et envoyer` : 'Calculez d’abord le prix'}
      </button>
    </form>
  );
}
