'use client';

import { useState } from 'react';
import { todayISO } from '@/lib/format';
import { CATEGORIES, TYPE_ORDER, isPropertyType, type PropertyType } from '@/lib/categories';

type Props = {
  type?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
};

// Formulaire GET simple. Les dates et le nombre de personnes n'apparaissent que
// pour les séjours et restaurants : un pressing ou un terrain n'en a pas besoin.
export default function SearchForm({ type = '', checkIn = '', checkOut = '', guests = '2' }: Props) {
  const today = todayISO();
  const [selected, setSelected] = useState<PropertyType | ''>(isPropertyType(type) ? type : '');

  // Dates et personnes : seulement quand on choisit Hôtel ou Résidence
  const showStayFields = selected !== '' && CATEGORIES[selected].mode === 'stay';

  const options: { value: string; label: string; emoji: string }[] = [
    { value: '', label: 'Tout', emoji: '✨' },
    ...TYPE_ORDER.map((t) => ({ value: t, label: CATEGORIES[t].short, emoji: CATEGORIES[t].emoji })),
  ];

  return (
    <form action="/" method="get" className="min-w-0 space-y-4 rounded-2xl bg-white p-4 shadow-lg">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold text-gray-700">Que cherchez-vous ?</legend>
        {/* Défilement horizontal : on glisse pour voir toutes les catégories */}
        <div className="relative -mx-1 flex w-[calc(100%+0.5rem)] max-w-none gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {options.map((o) => (
            <label key={o.value} className="relative shrink-0 cursor-pointer">
              <input
                type="radio"
                name="type"
                value={o.value}
                checked={selected === o.value}
                onChange={() => setSelected(o.value as PropertyType | '')}
                className="peer sr-only"
              />
              <span className="flex h-16 min-w-[78px] flex-col items-center justify-center rounded-xl border-2 border-gray-200 px-2 text-xs font-semibold text-gray-600 transition peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                <span className="text-xl leading-none">{o.emoji}</span>
                <span className="mt-1 whitespace-nowrap">{o.label}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {showStayFields && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">Arrivée</span>
              <input
                type="date"
                name="check_in"
                min={today}
                defaultValue={checkIn}
                className="h-12 w-full min-w-0 rounded-xl border-2 border-gray-200 px-3 focus:border-brand-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-gray-700">Départ</span>
              <input
                type="date"
                name="check_out"
                min={today}
                defaultValue={checkOut}
                className="h-12 w-full min-w-0 rounded-xl border-2 border-gray-200 px-3 focus:border-brand-600 focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">Nombre de personnes</span>
            <select
              name="guests"
              defaultValue={guests}
              className="h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none"
            >
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n > 1 ? 'personnes' : 'personne'}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      <button
        type="submit"
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600"
      >
        🔍 Rechercher
      </button>
    </form>
  );
}
