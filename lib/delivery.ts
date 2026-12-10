// Poids de la marchandise (influence le prix de la livraison)
export type Weight = 'leger' | 'moyen' | 'lourd';

export const WEIGHTS: { value: Weight; label: string }[] = [
  { value: 'leger', label: 'Léger (jusqu’à 5 kg)' },
  { value: 'moyen', label: 'Moyen (5 à 20 kg)' },
  { value: 'lourd', label: 'Lourd (plus de 20 kg)' },
];

export type GeoPoint = { lat: number; lng: number };

// Demande la position du téléphone (le client doit accepter)
export function getPosition(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error("Votre téléphone ne permet pas de donner la position."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Position refusée. Autorisez la localisation dans les réglages du navigateur, puis réessayez.'
              : 'Position introuvable. Sortez à l’air libre et réessayez.'
          )
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  });
}

export function mapsLink(lat: number | null | undefined, lng: number | null | undefined): string | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
