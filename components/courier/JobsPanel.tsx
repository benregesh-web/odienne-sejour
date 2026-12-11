'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { courierDb } from '@/lib/supabase-browser';
import { enablePush } from '@/lib/push-client';
import { mapsLink, WEIGHTS } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { btn, cardCls } from '@/lib/ui';

type Open = {
  kind: 'order' | 'course';
  id: string;
  pickup_name: string;
  pickup_address: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  description: string | null;
  weight_class: string | null;
  distance_km: number | null;
  courier_fee: number;
  cash_to_collect: number;
};

type Mine = Omit<Open, 'created_at'> & {
  status: string;
  pickup_phone: string | null;
  client_name: string;
  client_phone: string;
  note: string | null;
};

function tel(p: string) {
  return p.replace(/[^\d+]/g, '');
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.4;
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.25);
    });
  } catch {
    /* pas de son possible */
  }
}

function weightLabel(w: string | null) {
  return WEIGHTS.find((x) => x.value === w)?.label ?? '';
}

export default function JobsPanel({ initialOnline }: { initialOnline: boolean }) {
  const [online, setOnline] = useState(initialOnline);
  const [open, setOpen] = useState<Open[]>([]);
  const [mine, setMine] = useState<Mine[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const seen = useRef<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    const [a, b] = await Promise.all([courierDb.rpc('courier_open_jobs'), courierDb.rpc('courier_my_jobs')]);
    const list = (a.data as Open[] | null) ?? [];
    setOpen(list);
    setMine((b.data as Mine[] | null) ?? []);

    // Nouvelle course apparue pendant que l'application est ouverte : son + vibration
    const ids = new Set(list.map((j) => `${j.kind}:${j.id}`));
    if (seen.current && [...ids].some((k) => !seen.current!.has(k))) {
      beep();
      if ('vibrate' in navigator) navigator.vibrate([500, 200, 500, 200, 500]);
    }
    seen.current = ids;
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 12000);
    return () => clearInterval(t);
  }, [refresh]);

  async function toggle() {
    setError('');
    setInfo('');
    setBusy('online');
    if (!online) {
      const sub = await enablePush();
      if ('error' in sub) setInfo(`⚠️ ${sub.error} Vous verrez quand même les courses ici, application ouverte.`);
      else {
        const { error: e } = await courierDb.rpc('courier_save_push', {
          p_endpoint: sub.endpoint,
          p_p256dh: sub.p256dh,
          p_auth: sub.auth,
        });
        if (e) setError(e.message);
      }
      beep(); // autorise aussi le son de l'application
    }
    const { error: err } = await courierDb.rpc('courier_set_online', { p_online: !online });
    if (err) setError(err.message);
    else setOnline(!online);
    setBusy('');
  }

  async function act(fn: string, args: Record<string, unknown>, key: string) {
    setBusy(key);
    setError('');
    const { error: err } = await courierDb.rpc(fn, args);
    if (err) setError(err.message);
    setBusy('');
    refresh();
  }

  return (
    <div className="space-y-4">
      <div className={`${cardCls} space-y-2 ${online ? 'ring-2 ring-green-500' : ''}`}>
        <p className="text-lg font-extrabold">{online ? '🟢 Vous êtes en ligne' : '⚪ Vous êtes hors ligne'}</p>
        <p className="text-sm text-gray-600">
          {online
            ? 'Votre téléphone vibre et sonne dès qu’une course est prête.'
            : 'Passez en ligne pour recevoir les courses. Autorisez les notifications quand le téléphone le demande.'}
        </p>
        <button type="button" disabled={busy === 'online'} onClick={toggle} className={`${btn(online ? 'light' : 'green')} w-full`}>
          {online ? 'Me mettre hors ligne' : '🟢 Passer en ligne'}
        </button>
        {info && <p className="rounded-xl bg-orange-50 p-2 text-xs text-orange-800">{info}</p>}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">📦 Mes courses en cours</h2>
          {mine.map((j) => {
            const picked = j.status === 'en_livraison' || j.status === 'recuperee';
            const key = `${j.kind}:${j.id}`;
            return (
              <div key={key} className={`${cardCls} space-y-2 text-sm`}>
                <p className="text-xs font-bold text-orange-600">{picked ? 'Colis récupéré · allez le livrer' : 'À récupérer'}</p>
                <p className="text-base font-extrabold text-brand-700">Vous gagnez {formatPrice(j.courier_fee)}</p>
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="font-bold">🅰️ {j.pickup_name}</p>
                  {j.pickup_address && <p>{j.pickup_address}</p>}
                  <div className="mt-1 flex flex-wrap gap-3 font-bold text-brand-700">
                    {j.pickup_lat != null && j.pickup_lng != null && (
                      <a href={mapsLink(j.pickup_lat, j.pickup_lng) ?? "#"} target="_blank" rel="noopener noreferrer" className="underline">🗺️ Itinéraire</a>
                    )}
                    {j.pickup_phone && <a href={`tel:${tel(j.pickup_phone)}`} className="underline">📞 Appeler</a>}
                  </div>
                </div>
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="font-bold">🅱️ {j.dropoff_address}</p>
                  <p>👤 {j.client_name}</p>
                  <div className="mt-1 flex flex-wrap gap-3 font-bold text-brand-700">
                    {j.dropoff_lat != null && j.dropoff_lng != null && (
                      <a href={mapsLink(j.dropoff_lat, j.dropoff_lng) ?? "#"} target="_blank" rel="noopener noreferrer" className="underline">🗺️ Itinéraire</a>
                    )}
                    <a href={`tel:${tel(j.client_phone)}`} className="underline">📞 {j.client_phone}</a>
                  </div>
                </div>
                {j.description && <p>📝 {j.description}{weightLabel(j.weight_class) ? ` · ${weightLabel(j.weight_class)}` : ''}</p>}
                {j.note && <p className="text-gray-600">💬 {j.note}</p>}
                {j.cash_to_collect > 0 && (
                  <p className="rounded-lg bg-orange-50 p-2 font-bold text-orange-800">
                    💵 À encaisser chez le client : {formatPrice(j.cash_to_collect)}
                  </p>
                )}
                {!picked ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" disabled={busy === key} className={`${btn('green')} col-span-2`}
                      onClick={() => act('courier_update_job', { p_kind: j.kind, p_id: j.id, p_status: j.kind === 'order' ? 'en_livraison' : 'recuperee' }, key)}>
                      📦 J’ai récupéré le colis
                    </button>
                    <button type="button" disabled={busy === key} className={`${btn('danger', 'sm')} col-span-2`}
                      onClick={() => confirm('Rendre cette course aux autres livreurs ?') && act('courier_release', { p_kind: j.kind, p_id: j.id }, key)}>
                      Je ne peux plus la faire
                    </button>
                  </div>
                ) : (
                  <button type="button" disabled={busy === key} className={`${btn('green')} w-full`}
                    onClick={() => act('courier_update_job', { p_kind: j.kind, p_id: j.id, p_status: 'livree' }, key)}>
                    ✅ J’ai livré
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">🔔 Courses disponibles</h2>
        {open.length === 0 && <p className={`${cardCls} text-center text-gray-500`}>Aucune course pour l’instant. Restez en ligne.</p>}
        {open.map((j) => {
          const key = `${j.kind}:${j.id}`;
          return (
            <div key={key} className={`${cardCls} space-y-2 text-sm`}>
              <div className="flex items-center justify-between">
                <p className="text-xl font-extrabold text-brand-700">{formatPrice(j.courier_fee)}</p>
                {j.distance_km != null && <p className="font-bold">{j.distance_km} km</p>}
              </div>
              <p>🅰️ <b>{j.pickup_name}</b>{j.pickup_address ? ` · ${j.pickup_address}` : ''}</p>
              <p>🅱️ <b>{j.dropoff_address}</b></p>
              {j.description && <p className="text-gray-600">📝 {j.description}{weightLabel(j.weight_class) ? ` · ${weightLabel(j.weight_class)}` : ''}</p>}
              {j.cash_to_collect > 0 && <p className="text-xs font-bold text-orange-700">💵 {formatPrice(j.cash_to_collect)} à encaisser chez le client</p>}
              <button type="button" disabled={busy === key} onClick={() => act('courier_accept', { p_kind: j.kind, p_id: j.id }, key)} className={`${btn('orange')} w-full`}>
                ✋ J’accepte cette course
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
