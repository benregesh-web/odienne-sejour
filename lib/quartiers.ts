'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type Quartier = { id: string; name: string; lat: number; lng: number };

// Liste des quartiers actifs (vide si l'admin n'en a pas encore ajouté : on garde alors le choix sur carte)
export function useQuartiers(): { quartiers: Quartier[]; loaded: boolean } {
  const [quartiers, setQuartiers] = useState<Quartier[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from('quartiers')
      .select('id, name, lat, lng')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .then(({ data }) => {
        if (!active) return;
        setQuartiers((data as Quartier[] | null) ?? []);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { quartiers, loaded };
}
