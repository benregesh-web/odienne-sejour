'use client';

import { useEffect, useMemo, useState } from 'react';
import LocationPicker from '@/components/LocationPicker';
import QuartierPicker from '@/components/QuartierPicker';
import { useQuartiers } from '@/lib/quartiers';
import { WEIGHTS, type GeoPoint, type Weight } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { MenuItem } from '@/lib/types';

type Props = {
  property: { id: string; title: string; delivery_fee: number; geo?: boolean };
  menu: MenuItem[];
  words?: { pick: string; item: string; items: string };
};

const field =
  'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

// Commande de repas à livrer : le client choisit ses plats, puis paie 50 % ou 100 %
// avec CinetPay. La commande n'est prise en compte qu'après ce paiement.
export default function OrderForm({ property, menu, words = { pick: 'Choisissez vos plats', item: 'plat', items: 'plats' } }: Props) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'moitie' | 'totale'>('moitie');
  const [pos, setPos] = useState<GeoPoint | null>(null);
  const { quartiers } = useQuartiers();
  const [quartierId, setQuartierId] = useState('');
  const [weight, setWeight] = useState<Weight>('leger');
  const [quote, setQuote] = useState<{ fee: number; km: number } | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { subtotal, count } = useMemo(() => {
    let sub = 0;
    let n = 0;
    for (const item of menu) {
      const q = qty[item.id] ?? 0;
      sub += q * item.price;
      n += q;
    }
    return { subtotal: sub, count: n };
  }, [menu, qty]);

  // Prix de la livraison selon la distance et le poids (si le commerce a une position GPS)
  const zones = quartiers.length > 0;
  const geo = Boolean(property.geo) || zones;
  useEffect(() => {
    if (!geo || (zones ? !quartierId : !pos)) {
      setQuote(null);
      return;
    }
    let active = true;
    setQuoteError('');
    Promise.resolve(zones
      ? supabase.rpc('quartier_quote_for_property', { p_property_id: property.id, p_to: quartierId, p_weight: weight })
      : supabase.rpc('delivery_quote_for_property', {
          p_property_id: property.id,
          p_to_lat: pos!.lat,
          p_to_lng: pos!.lng,
          p_weight: weight,
        })
    )
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) {
          setQuote(null);
          setQuoteError(err.message);
          return;
        }
        const row = ((data as { distance_km: number; fee: number }[] | null) ?? [])[0];
        setQuote(row ? { fee: row.fee, km: Number(row.distance_km) } : null);
      });
    return () => {
      active = false;
    };
  }, [geo, zones, quartierId, pos, weight, property.id]);

  const deliveryFee = geo ? quote?.fee ?? 0 : property.delivery_fee;
  const total = subtotal + deliveryFee;
  const half = Math.ceil(total / 10) * 5;
  const dueNow = mode === 'totale' ? total : half;
  const dueLater = total - dueNow;

  function change(id: string, delta: number) {
    setQty((q) => {
      const next = Math.max(0, Math.min(50, (q[id] ?? 0) + delta));
      return { ...q, [id]: next };
    });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (count < 1) return setError(`Choisissez au moins un ${words.item}.`);
    if (zones && !quartierId) return setError('Choisissez votre quartier pour calculer le prix de la livraison.');
    if (geo && !zones && !pos) return setError('Choisissez le lieu de livraison sur la carte pour calculer le prix de la livraison.');
    if (geo && !quote) return setError(quoteError || 'Le prix de la livraison n’est pas encore calculé. Patientez une seconde.');

    const items = menu.filter((m) => (qty[m.id] ?? 0) > 0).map((m) => ({ id: m.id, qty: qty[m.id] }));

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc('create_order', {
      p_property_id: property.id,
      p_client_name: name.trim(),
      p_client_phone: phone,
      p_address: zones ? `${quartiers.find((q) => q.id === quartierId)?.name ?? ''} — ${address.trim()}` : address.trim(),
      p_note: note.trim(),
      p_items: items,
      p_pay_mode: mode,
      p_lat: geo && !zones ? pos?.lat ?? null : null,
      p_lng: geo && !zones ? pos?.lng ?? null : null,
      p_weight: weight,
      p_quartier: zones ? quartierId : null,
    });

    if (rpcError || !data) {
      setLoading(false);
      return setError(rpcError?.message || 'La commande n’a pas pu partir. Réessayez.');
    }

    const orderId = String(data);
    // On envoie tout de suite le client payer. Si CinetPay n'est pas encore configuré
    // (ou en cas de souci), on affiche la page de confirmation qui propose de réessayer.
    try {
      const res = await fetch('/api/payment/cinetpay/order/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const json = (await res.json().catch(() => ({}))) as { paymentUrl?: string };
      if (json.paymentUrl) {
        window.location.href = json.paymentUrl;
        return;
      }
    } catch {
      /* on continue vers la page de confirmation */
    }
    window.location.href = `/commander/merci?id=${orderId}`;
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 pb-6">
      {/* Menu */}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">1. {words.pick}</h2>
        <ul className="divide-y divide-gray-100">
          {menu.map((item) => {
            const q = qty[item.id] ?? 0;
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold leading-tight">{item.name}</p>
                  {item.description && <p className="text-xs text-gray-500">{item.description}</p>}
                  <p className="text-sm font-bold text-brand-700">{formatPrice(item.price)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Moins de ${item.name}`}
                    onClick={() => change(item.id, -1)}
                    disabled={q === 0}
                    className="h-11 w-11 rounded-full border-2 border-gray-300 text-xl font-bold disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-lg font-extrabold">{q}</span>
                  <button
                    type="button"
                    aria-label={`Plus de ${item.name}`}
                    onClick={() => change(item.id, 1)}
                    className="h-11 w-11 rounded-full bg-brand-600 text-xl font-bold text-white active:bg-brand-700"
                  >
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Livraison */}
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">2. Où livrer ?</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Votre nom</span>
          <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Ex : Koné Mamadou" className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Téléphone (WhatsApp de préférence)</span>
          <input required type="tel" inputMode="tel" autoComplete="tel" value={phone}
            onChange={(e) => setPhone(e.target.value)} placeholder="07 00 00 00 00" className={field} />
        </label>
        {zones ? (
          <QuartierPicker quartiers={quartiers} quartierId={quartierId} onQuartier={setQuartierId} detail={address} onDetail={setAddress}
            quartierLabel="Votre quartier" detailLabel="Précision de l’adresse (obligatoire)" />
        ) : (
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">Adresse de livraison</span>
            <input required value={address} onChange={(e) => setAddress(e.target.value)}
              placeholder="Maison, chantier, quartier, repère connu…" className={field} />
          </label>
        )}
        {geo && (
          <div className="space-y-3 rounded-xl bg-brand-50 p-3">
            <p className="text-sm font-semibold text-brand-900">
              Le prix de la livraison dépend de la distance et du poids.
            </p>
            {!zones && <LocationPicker value={pos} onChange={setPos} label="🗺️ Choisir sur la carte" />}
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">Poids de la commande</span>
              <select value={weight} onChange={(e) => setWeight(e.target.value as Weight)} className={field}>
                {WEIGHTS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
            {quote && (
              <p className="text-sm font-bold text-brand-800">
                🛵 Livraison : {formatPrice(quote.fee)}{quote.km ? ` (${quote.km} km)` : ''}
              </p>
            )}
            {quoteError && <p className="text-sm font-medium text-red-700">⚠️ {quoteError}</p>}

          </div>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Précision (facultatif)</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="Ex : sans piment, appeler en arrivant"
            className="w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none" />
        </label>
      </div>

      {/* Paiement */}
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">3. Comment payer ?</h2>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
          <input type="radio" name="mode" checked={mode === 'moitie'} onChange={() => setMode('moitie')} className="mt-1 h-5 w-5 accent-green-600" />
          <span>
            <b className="block">La moitié maintenant</b>
            <span className="text-sm text-gray-600">
              {formatPrice(half)} en ligne, le reste ({formatPrice(total - half)}) à la livraison
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
          <input type="radio" name="mode" checked={mode === 'totale'} onChange={() => setMode('totale')} className="mt-1 h-5 w-5 accent-green-600" />
          <span>
            <b className="block">Tout payer maintenant</b>
            <span className="text-sm text-gray-600">{formatPrice(total)} en ligne, rien à payer à la livraison</span>
          </span>
        </label>
        <p className="rounded-xl bg-orange-50 p-3 text-xs text-orange-800">
          Votre commande est prise en compte dès que ce paiement est reçu (Orange Money, MTN, Moov, Wave ou carte).
        </p>
      </div>

      {/* Récapitulatif */}
      <div className="space-y-1 rounded-2xl bg-white p-4 text-sm shadow-sm">
        <div className="flex justify-between"><span className="text-gray-500 capitalize">{words.items} ({count})</span><b>{formatPrice(subtotal)}</b></div>
        <div className="flex justify-between"><span className="text-gray-500">Livraison</span><b>{geo && !quote ? 'À calculer' : deliveryFee > 0 ? formatPrice(deliveryFee) : 'Offerte'}</b></div>
        <div className="flex justify-between border-t pt-2 text-base"><span className="font-bold">Total</span><b className="text-brand-700">{formatPrice(total)}</b></div>
        <div className="flex justify-between"><span className="text-gray-500">À payer maintenant</span><b>{formatPrice(dueNow)}</b></div>
        <div className="flex justify-between"><span className="text-gray-500">À payer à la livraison</span><b>{formatPrice(dueLater)}</b></div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}

      <button type="submit" disabled={loading || count < 1}
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600 disabled:opacity-50">
        {loading ? 'Un instant…' : `📲 Payer ${formatPrice(dueNow)} et commander`}
      </button>
    </form>
  );
}
