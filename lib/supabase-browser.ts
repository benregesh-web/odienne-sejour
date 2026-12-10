import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Client de l'espace admin : garde la session de l'admin dans le téléphone.
// Les droits viennent des règles RLS : sans être dans la table "admins",
// ce client ne peut rien lire de privé.
export const adminDb = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'odienne-admin-auth',
    },
  }
);

// Client de l'espace propriétaire : session séparée de celle de l'admin.
export const ownerDb = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'odienne-owner-auth',
    },
  }
);

// Client de l'espace livreur : session séparée de l'admin et des propriétaires.
export const courierDb = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'odienne-courier-auth',
    },
  }
);

export const COURIER_BUCKET = 'courier-docs';

export const BUCKET = 'property-images';

// URL publique -> chemin dans le bucket (pour supprimer le fichier)
export function storagePathFromUrl(fileUrl: string): string | null {
  const marker = `/${BUCKET}/`;
  const i = fileUrl.indexOf(marker);
  if (i === -1) return null;
  return decodeURIComponent(fileUrl.slice(i + marker.length).split('?')[0]);
}

export async function removeFromStorage(urls: (string | null | undefined)[]) {
  const paths = urls
    .map((u) => (u ? storagePathFromUrl(u) : null))
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await adminDb.storage.from(BUCKET).remove(paths);
  }
}
