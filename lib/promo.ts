// Prix après promotion : même calcul que la base (arrondi aux 5 F les plus proches).
export function discounted(price: number, percent: number): number {
  if (!percent || percent <= 0) return price;
  return Math.round((price * (100 - percent)) / 100 / 5) * 5;
}
