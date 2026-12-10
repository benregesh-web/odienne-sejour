'use client';

import { useState } from 'react';
import { getPosition, mapsLink, type GeoPoint } from '@/lib/delivery';

// Bouton « Utiliser ma position » : enregistre la position GPS pour calculer le prix de la livraison.
export default function GpsButton({
  value,
  onChange,
  label = '📍 Utiliser ma position actuelle',
}: {
  value: GeoPoint | null;
  onChange: (p: GeoPoint) => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function locate() {
    setBusy(true);
    setError('');
    try {
      onChange(await getPosition());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Position introuvable.');
    }
    setBusy(false);
  }

  const link = value ? mapsLink(value.lat, value.lng) : null;

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        className="flex h-12 w-full items-center justify-center rounded-xl border-2 border-brand-600 font-bold text-brand-700 active:bg-brand-50 disabled:opacity-60"
      >
        {busy ? 'Recherche de la position…' : value ? '✅ Position enregistrée (appuyer pour actualiser)' : label}
      </button>
      {value && link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="block text-xs font-semibold text-brand-700 underline">
          Voir ma position sur la carte
        </a>
      )}
      {error && <p className="text-xs font-medium text-red-700">⚠️ {error}</p>}
    </div>
  );
}
