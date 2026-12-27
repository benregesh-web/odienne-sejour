'use client';

import { useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { cardCls } from '@/lib/ui';

type Row = { day: string; visitors: number };

export default function VisitesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await adminDb.rpc('visits_per_day', { p_days: 30 });
      if (err) setError(err.message);
      setRows(((data as unknown as Row[] | null) ?? []).map((r) => ({ day: r.day, visitors: Number(r.visitors) })));
      setLoading(false);
    })();
  }, []);

  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const today = rows[0]?.visitors ?? 0;
  const yesterday = rows[1]?.visitors ?? 0;
  const week = rows.slice(0, 7).reduce((s, r) => s + r.visitors, 0);
  const month = rows.reduce((s, r) => s + r.visitors, 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Visiteurs du site 👀</h1>
      <p className="text-sm text-gray-500">Chaque appareil est compté une seule fois par jour.</p>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="text-gray-500">Chargement…</p>}

      {!loading && (
        <>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Aujourd'hui", today],
              ['Hier', yesterday],
              ['7 derniers jours', week],
              ['30 derniers jours', month],
            ].map(([l, v]) => (
              <div key={String(l)} className={cardCls}>
                <p className="text-3xl font-extrabold text-brand-700">{v}</p>
                <p className="text-sm font-semibold text-gray-600">{l}</p>
              </div>
            ))}
          </div>

          <div className={`${cardCls} space-y-2`}>
            {rows.map((r) => (
              <div key={r.day} className="flex items-center gap-2 text-sm">
                <span className="w-20 shrink-0 text-gray-500">
                  {new Date(r.day + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                </span>
                <span className="h-4 flex-1 overflow-hidden rounded bg-gray-100">
                  <span className="block h-full rounded bg-brand-600" style={{ width: `${(r.visitors / max) * 100}%` }} />
                </span>
                <b className="w-8 text-right">{r.visitors}</b>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
