// 15000 -> "15 000 F"
export function formatPrice(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount).replace(/ | /g, ' ')} F`;
}

// Nombre de nuits entre deux dates YYYY-MM-DD (0 si invalide)
export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

// Ajoute des jours à une date YYYY-MM-DD
export function addDaysISO(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// "2026-11-28" -> "sam. 28 novembre 2026"
export function formatDateFR(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Date du jour au format YYYY-MM-DD (pour les champs date)
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// Commission du site sur un montant total (taux en %) et part à reverser au propriétaire
// (ce qui a été encaissé en ligne, moins la commission).
export function commissionOf(total: number, rate: number): number {
  return Math.round((total * rate) / 100);
}

export function toReverse(paidOnline: number, total: number, rate: number): number {
  return Math.max(paidOnline - commissionOf(total, rate), 0);
}
