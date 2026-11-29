// 15000 -> "15 000 F"
export function formatPrice(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount).replace(/ | /g, ' ')} F`;
}

// Date du jour au format YYYY-MM-DD (pour les champs date)
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
