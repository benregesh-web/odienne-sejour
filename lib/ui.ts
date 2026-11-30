// Styles partagés de l'espace admin (gros boutons faciles à toucher au doigt)

export const inputCls =
  'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';
export const textareaCls =
  'w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none';
export const labelCls = 'mb-1 block text-sm font-semibold text-gray-700';
export const cardCls = 'rounded-2xl bg-white p-4 shadow-sm';

const base = 'inline-flex items-center justify-center rounded-xl font-bold disabled:opacity-60';

const sizes = {
  md: 'h-12 px-5',
  sm: 'h-10 px-4 text-sm',
} as const;

const colors = {
  green: 'bg-brand-600 text-white active:bg-brand-700',
  orange: 'bg-accent-500 text-white active:bg-accent-600',
  wa: 'bg-green-600 text-white active:bg-green-700',
  light: 'border-2 border-gray-300 bg-white text-gray-700 active:bg-gray-100',
  danger: 'border-2 border-red-300 bg-white text-red-700 active:bg-red-50',
} as const;

export function btn(color: keyof typeof colors = 'green', size: keyof typeof sizes = 'md') {
  return `${base} ${sizes[size]} ${colors[color]}`;
}
