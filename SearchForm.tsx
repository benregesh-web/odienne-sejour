import { todayISO } from '@/lib/format';
import type { PropertyType } from '@/lib/types';

const TYPES: { value: '' | PropertyType; label: string; emoji: string }[] = [
  { value: '', label: 'Tout', emoji: '✨' },
  { value: 'hotel', label: 'Hôtel', emoji: '🏨' },
  { value: 'residence', label: 'Résidence', emoji: '🏠' },
  { value: 'restaurant', label: 'Restaurant', emoji: '🍛' },
];

type Props = {
  type?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
};

// Formulaire GET simple : aucun JavaScript nécessaire, donc très rapide sur téléphone.
export default function SearchForm({ type = '', checkIn = '', checkOut = '', guests = '2' }: Props) {
  const today = todayISO();

  return (
    <form action="/" method="get" className="space-y-4 rounded-2xl bg-white p-4 shadow-lg">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-gray-700">Que cherchez-vous ?</legend>
        <div className="grid grid-cols-4 gap-2">
          {TYPES.map((t) => (
            <label key={t.value} className="cursor-pointer">
              <input
                type="radio"
                name="type"
                value={t.value}
                defaultChecked={type === t.value}
                className="peer sr-only"
              />
              <span className="flex h-16 flex-col items-center justify-center rounded-xl border-2 border-gray-200 text-xs font-semibold text-gray-600 transition peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                <span className="text-xl leading-none">{t.emoji}</span>
                <span className="mt-1">{t.label}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Arrivée</span>
          <input
            type="date"
            name="check_in"
            min={today}
            defaultValue={checkIn}
            className="h-12 w-full rounded-xl border-2 border-gray-200 px-3 focus:border-brand-600 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Départ</span>
          <input
            type="date"
            name="check_out"
            min={today}
            defaultValue={checkOut}
            className="h-12 w-full rounded-xl border-2 border-gray-200 px-3 focus:border-brand-600 focus:outline-none"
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

      <button
        type="submit"
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600"
      >
        🔍 Rechercher
      </button>
    </form>
  );
}
