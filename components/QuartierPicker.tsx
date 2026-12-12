'use client';

import type { Quartier } from '@/lib/quartiers';

const field =
  'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

// Choix d'un quartier + précision obligatoire (repère connu), utile au livreur pour trouver l'endroit.
export default function QuartierPicker({
  quartiers,
  quartierId,
  onQuartier,
  detail,
  onDetail,
  quartierLabel = 'Quartier',
  detailLabel = 'Précision de l’adresse',
  detailPlaceholder = 'Ex : près de la mosquée, portail bleu',
}: {
  quartiers: Quartier[];
  quartierId: string;
  onQuartier: (id: string) => void;
  detail: string;
  onDetail: (v: string) => void;
  quartierLabel?: string;
  detailLabel?: string;
  detailPlaceholder?: string;
}) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-gray-700">{quartierLabel}</span>
        <select required value={quartierId} onChange={(e) => onQuartier(e.target.value)} className={field}>
          <option value="">— Choisir le quartier —</option>
          {quartiers.map((q) => (
            <option key={q.id} value={q.id}>
              {q.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-gray-700">{detailLabel}</span>
        <input required minLength={3} value={detail} onChange={(e) => onDetail(e.target.value)} placeholder={detailPlaceholder} className={field} />
      </label>
    </div>
  );
}
