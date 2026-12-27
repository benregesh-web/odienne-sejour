'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

// Compte 1 visite par appareil et par jour (anonyme : un identifiant aléatoire).
export default function VisitTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('odj-visit-sent')) return;
      let id = localStorage.getItem('odj-vid');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('odj-vid', id);
      }
      sessionStorage.setItem('odj-visit-sent', '1');
      void supabase.rpc('track_visit', { p_visitor: id });
    } catch {
      /* sans importance */
    }
  }, []);
  return null;
}
