'use client';

import GpsButton from '@/components/GpsButton';
import type { GeoPoint } from '@/lib/delivery';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminDb } from '@/lib/supabase-browser';
import { CATEGORIES, TYPE_ORDER, UNIT_LABELS, UNIT_ORDER, type PriceUnit } from '@/lib/categories';
import type { Property, PropertyType } from '@/lib/types';
import { normalizePhone } from '@/lib/whatsapp';
import { btn, cardCls, inputCls, labelCls, textareaCls } from '@/lib/ui';

const PRICE_LABEL: Record<PriceUnit, string> = {
  nuit: 'Prix par nuit (F)',
  mois: 'Prix par mois (F)',
  vente: 'Prix de vente (F)',
  a_partir: 'Prix à partir de (F)',
  sur_demande: 'Prix (non affiché)',
  aucun: 'Prix (non affiché)',
};

export default function PropertyForm({ property }: { property?: Property }) {
  const router = useRouter();

  const [title, setTitle] = useState(property?.title ?? '');
  const [type, setType] = useState<PropertyType>(property?.type ?? 'hotel');
  const [unit, setUnit] = useState<PriceUnit>(property?.price_unit ?? 'nuit');
  const [description, setDescription] = useState(property?.description ?? '');
  const [price, setPrice] = useState(property ? String(property.price_per_night) : '');
  const [maxGuests, setMaxGuests] = useState(String(property?.max_guests ?? 2));
  const [address, setAddress] = useState(property?.address ?? '');
  const [phone, setPhone] = useState(property?.phone ?? '');
  const [amenities, setAmenities] = useState<string[]>(property?.amenities ?? []);
  const [custom, setCustom] = useState('');
  const [isActive, setIsActive] = useState(property?.is_active ?? true);
  const [delivery, setDelivery] = useState(property?.delivery_enabled ?? false);
  const [fee, setFee] = useState(String(property?.delivery_fee ?? 0));
  const [commission, setCommission] = useState(String(property?.commission_rate ?? 10));
  const [geo, setGeo] = useState<GeoPoint | null>(
    property?.lat != null && property?.lng != null ? { lat: property.lat, lng: property.lng } : null
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const cat = CATEGORIES[type];
  const isRequest = cat.mode === 'request';
  const needsPrice = unit !== 'sur_demande' && unit !== 'aucun';

  // Équipements proposés : la liste de la catégorie + ceux déjà choisis
  const options = Array.from(new Set([...cat.amenities, ...amenities]));

  function changeType(next: PropertyType) {
    setType(next);
    setUnit(CATEGORIES[next].unit); // l'affichage du prix s'adapte à la catégorie
  }

  function toggleAmenity(name: string) {
    setAmenities((list) => (list.includes(name) ? list.filter((a) => a !== name) : [...list, name]));
  }

  function addCustom() {
    const value = custom.trim();
    if (!value) return;
    setAmenities((list) => (list.includes(value) ? list : [...list, value]));
    setCustom('');
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaved(false);

    const priceNum = needsPrice ? Number.parseInt(price.replace(/\D/g, ''), 10) : 0;
    const commissionNum = Number.parseInt(commission.replace(/\D/g, '') || '0', 10);
    if (commissionNum < 0 || commissionNum > 50) return setError('La commission doit être entre 0 et 50 %.');
    const feeNum = Number.parseInt(fee.replace(/\D/g, '') || '0', 10);
    const guestsNum = isRequest ? 2 : Number.parseInt(maxGuests.replace(/\D/g, ''), 10);
    if (!title.trim()) return setError('Indiquez le nom.');
    if (cat.hasMenu && feeNum % 5 !== 0) return setError('Les frais de livraison doivent être un multiple de 5 (ex : 500, 1000).');
    if (needsPrice && !Number.isFinite(priceNum)) return setError('Indiquez un prix.');
    if (!Number.isFinite(guestsNum) || guestsNum < 1) return setError('Indiquez le nombre de personnes maximum.');

    const payload = {
      title: title.trim(),
      type,
      price_unit: unit,
      description: description.trim() || null,
      price_per_night: priceNum,
      max_guests: guestsNum,
      address: address.trim() || null,
      phone: normalizePhone(phone) || null,
      amenities,
      is_active: isActive,
      commission_rate: commissionNum,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      delivery_enabled: cat.hasMenu ? delivery : false,
      delivery_fee: cat.hasMenu ? feeNum : 0,
    };

    setSaving(true);

    if (property) {
      const { error: updateError } = await adminDb.from('properties').update(payload).eq('id', property.id);
      setSaving(false);
      if (updateError) return setError(updateError.message);
      setSaved(true);
      return;
    }

    const { data, error: insertError } = await adminDb
      .from('properties')
      .insert(payload)
      .select('id')
      .single();
    setSaving(false);
    if (insertError || !data) return setError(insertError?.message ?? "L'adresse n'a pas pu être créée.");

    // On passe directement à la fiche pour ajouter les photos et vidéos
    router.replace(`/admin/properties/${data.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className={`${cardCls} space-y-4`}>
        <div>
          <span className={labelCls}>Catégorie</span>
          <div className="grid grid-cols-3 gap-2">
            {TYPE_ORDER.map((t) => (
              <label key={t} className="cursor-pointer">
                <input
                  type="radio"
                  name="type"
                  value={t}
                  checked={type === t}
                  onChange={() => changeType(t)}
                  className="peer sr-only"
                />
                <span className="flex h-16 flex-col items-center justify-center rounded-xl border-2 border-gray-200 px-1 text-center text-xs font-semibold leading-tight text-gray-600 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                  <span className="text-xl leading-none">{CATEGORIES[t].emoji}</span>
                  <span className="mt-1">{CATEGORIES[t].short}</span>
                </span>
              </label>
            ))}
          </div>
          {isRequest && (
            <p className="mt-2 rounded-xl bg-orange-50 p-3 text-xs text-orange-800">
              Pour cette catégorie, le client ne réserve pas : il envoie une demande (« {cat.cta} »)
              qui arrive dans l&apos;onglet Messages.
            </p>
          )}
        </div>

        <label className="block">
          <span className={labelCls}>Nom</span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isRequest ? 'Ex : Pressing Éclat' : 'Ex : Hôtel Les Palmiers'}
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>Quartier / adresse à Odienné</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Ex : Centre-ville, près du marché"
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>Affichage du prix</span>
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as PriceUnit)}
            className={inputCls}
          >
            {UNIT_ORDER.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABELS[u]}
              </option>
            ))}
          </select>
        </label>

        <div className={isRequest ? '' : 'grid grid-cols-2 gap-3'}>
          {needsPrice && (
            <label className="block">
              <span className={labelCls}>{PRICE_LABEL[unit]}</span>
              <input
                required
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="15000"
                className={inputCls}
              />
            </label>
          )}
          {!isRequest && (
            <label className="block">
              <span className={labelCls}>Personnes max.</span>
              <input
                required
                inputMode="numeric"
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value)}
                className={inputCls}
              />
            </label>
          )}
        </div>

        <label className="block">
          <span className={labelCls}>WhatsApp du propriétaire / responsable</span>
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="07 00 00 00 00"
            className={inputCls}
          />
        </label>

        <div className="space-y-2 rounded-xl bg-gray-50 p-3">
          <p className="text-sm font-semibold text-gray-700">📍 Position GPS du commerce</p>
          <p className="text-xs text-gray-500">
            Servez-vous-en pour calculer le prix de livraison. Appuyez sur le bouton quand vous êtes sur place (ou envoyez le
            lien de cette page à la personne sur place). Jamais visible du public.
          </p>
          <GpsButton value={geo} onChange={setGeo} label="📍 Enregistrer la position d’ici" />
        </div>

        <label className="block">
          <span className={labelCls}>Description</span>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Décrivez l'adresse en quelques lignes…"
            className={textareaCls}
          />
        </label>
      </div>

      {/* Équipements / services à cocher */}
      <div className={cardCls}>
        <h2 className="mb-3 text-lg font-bold">{cat.amenitiesTitle}</h2>
        <div className="flex flex-wrap gap-2">
          {options.map((name) => {
            const checked = amenities.includes(name);
            return (
              <label key={name} className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleAmenity(name)}
                  className="peer sr-only"
                />
                <span className="flex min-h-11 items-center rounded-full border-2 border-gray-200 px-4 text-sm font-semibold text-gray-600 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                  {checked ? '✓ ' : ''}
                  {name}
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="Autre (ex : Piscine)"
            className={inputCls}
          />
          <button type="button" onClick={addCustom} className={`${btn('light')} shrink-0`}>
            Ajouter
          </button>
        </div>
      </div>

      <div className={`${cardCls} space-y-2`}>
        <h2 className="text-lg font-bold">💰 Commission du site</h2>
        <label className="block">
          <span className={labelCls}>Pourcentage gardé par Odienné Séjour (0 à 50)</span>
          <input
            inputMode="numeric"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            placeholder="10"
            className={inputCls}
          />
        </label>
        <p className="text-xs text-gray-500">
          Calculée sur chaque réservation ou commande payée en ligne. Le propriétaire ne la voit pas côté client.
        </p>
      </div>

      {cat.hasMenu && (
        <div className={`${cardCls} space-y-3`}>
          <h2 className="text-lg font-bold">🛵 Commandes en livraison</h2>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={delivery}
              onChange={(e) => setDelivery(e.target.checked)}
              className="mt-0.5 h-6 w-6 shrink-0 accent-green-600"
            />
            <span className="text-sm">
              <span className="font-semibold">Accepter les commandes à livrer</span>
              <span className="block text-gray-500">
                Les articles et leurs prix (menu, tarifs, produits) se remplissent sur la fiche, après l&apos;enregistrement. Le client
                paie la moitié ou la totalité en ligne : sa commande n&apos;est prise en compte qu&apos;après ce paiement.
              </span>
            </span>
          </label>
          {delivery && (
            <label className="block">
              <span className={labelCls}>Frais de livraison (F, 0 = offerte)</span>
              <input
                inputMode="numeric"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                placeholder="500"
                className={inputCls}
              />
            </label>
          )}
        </div>
      )}

      <label className={`${cardCls} flex cursor-pointer items-start gap-3`}>
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 accent-green-600"
        />
        <span className="text-sm">
          <span className="font-semibold">Visible sur le site</span>
          <span className="block text-gray-500">Décochez pour la cacher sans la supprimer.</span>
        </span>
      </label>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
      {saved && <p className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">✅ Enregistré.</p>}

      <button type="submit" disabled={saving} className={`${btn('orange')} w-full`}>
        {saving ? 'Enregistrement…' : property ? 'Enregistrer les modifications' : 'Créer, puis ajouter les photos'}
      </button>
    </form>
  );
}
