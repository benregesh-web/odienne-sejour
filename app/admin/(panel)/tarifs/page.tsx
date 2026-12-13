'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminDb } from '@/lib/supabase-browser';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

type Settings = {
  base_fee: number;
  per_km: number;
  min_fee: number;
  extra_medium: number;
  extra_heavy: number;
  courier_share: number;
  max_km: number;
};

const FIELDS: { key: keyof Settings; label: string; help: string; unit: string }[] = [
  { key: 'base_fee', label: 'Prix de départ', help: 'Payé à chaque livraison, quelle que soit la distance.', unit: 'F' },
  { key: 'per_km', label: 'Prix par kilomètre', help: 'Ajouté pour chaque km parcouru.', unit: 'F/km' },
  { key: 'min_fee', label: 'Prix minimum', help: 'Une livraison ne coûte jamais moins.', unit: 'F' },
  { key: 'extra_medium', label: 'Supplément colis moyen (5 à 20 kg)', help: 'Ajouté au prix.', unit: 'F' },
  { key: 'extra_heavy', label: 'Supplément colis lourd (plus de 20 kg)', help: 'Ajouté au prix.', unit: 'F' },
  { key: 'courier_share', label: 'Part du livreur', help: 'Pourcentage du prix reversé au livreur ; le reste est pour le site.', unit: '%' },
  { key: 'max_km', label: 'Distance maximum', help: 'Au-delà, la livraison est refusée.', unit: 'km' },
];

export default function TarifsPage() {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [pricingMode, setPricingMode] = useState<'auto' | 'fixe'>('auto');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminDb
      .from('delivery_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        const row = (data as (Settings & { pricing_mode?: string }) | null) ?? null;
        setPricingMode(row?.pricing_mode === 'fixe' ? 'fixe' : 'auto');
        if (row) setVals(Object.fromEntries(FIELDS.map((f) => [f.key, String(row[f.key])])));
        setLoading(false);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMsg('');
    const payload: Record<string, number> = {};
    for (const f of FIELDS) {
      const n = Number(vals[f.key]);
      if (!Number.isFinite(n) || n < 0) return setError(`« ${f.label} » doit être un nombre positif.`);
      payload[f.key] = Math.round(n);
    }
    if (payload.courier_share > 100) return setError('La part du livreur ne peut pas dépasser 100 %.');
    if (payload.max_km < 1) return setError('La distance maximum doit être au moins 1 km.');
    setSaving(true);
    const { error: err } = await adminDb
      .from('delivery_settings')
      .update({ ...payload, pricing_mode: pricingMode, updated_at: new Date().toISOString() })
      .eq('id', 1);
    setSaving(false);
    if (err) return setError(err.message);
    setMsg('✅ Tarifs enregistrés. Ils s’appliquent aux prochaines commandes.');
  }

  const ex = (() => {
    const b = Number(vals.base_fee) || 0;
    const k = Number(vals.per_km) || 0;
    const m = Number(vals.min_fee) || 0;
    return Math.max(m, Math.ceil((b + k * 3 * 1.3) / 5) * 5);
  })();

  return (
    <div className="space-y-4 pb-8">
      <Link href="/admin/dashboard" className="text-sm font-semibold text-brand-700">← Accueil</Link>
      <h1 className="text-2xl font-extrabold">🏷️ Tarifs de livraison</h1>
      <p className="text-sm text-gray-600">
        Le prix est calculé avec la position GPS : distance à vol d’oiseau × 1,3 (pour tenir compte des routes).
      </p>

      {loading ? (
        <p>Chargement…</p>
      ) : (
        <form onSubmit={save} className={`${cardCls} space-y-4`}>
          <div className="space-y-2">
            <p className={labelCls}>Comment calculer le prix entre quartiers ?</p>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" name="mode" checked={pricingMode === 'auto'} onChange={() => setPricingMode('auto')} className="mt-1 h-5 w-5" />
              <span>
                <b>Calcul automatique</b>
                <span className="block text-xs text-gray-600">Selon la distance entre les quartiers et les tarifs ci-dessous.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-gray-200 p-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
              <input type="radio" name="mode" checked={pricingMode === 'fixe'} onChange={() => setPricingMode('fixe')} className="mt-1 h-5 w-5" />
              <span>
                <b>Prix écrit par moi (fixe)</b>
                <span className="block text-xs text-gray-600">
                  Vous écrivez un prix pour chaque quartier (page Quartiers). Pour un colis : on prend le prix le plus élevé
                  entre le départ et l’arrivée. Pour une commande : le prix du quartier du client. Les suppléments de poids
                  s’ajoutent. Un quartier sans prix reste en calcul automatique.
                </span>
              </span>
            </label>
          </div>
          {FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className={labelCls}>{f.label}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={vals[f.key] ?? ''}
                  onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))}
                  className={inputCls}
                />
                <span className="w-10 text-sm text-gray-500">{f.unit}</span>
              </div>
              <span className="text-xs text-gray-500">{f.help}</span>
            </label>
          ))}
          <p className="rounded-xl bg-brand-50 p-3 text-sm">Exemple : une livraison de 3 km (colis léger) coûterait <b>{ex} F</b>.</p>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
          {msg && <p className="rounded-xl bg-green-50 p-3 text-sm font-medium text-green-700">{msg}</p>}
          <button type="submit" disabled={saving} className={`${btn('green')} w-full`}>
            {saving ? 'Enregistrement…' : 'Enregistrer les tarifs'}
          </button>
        </form>
      )}
    </div>
  );
}
