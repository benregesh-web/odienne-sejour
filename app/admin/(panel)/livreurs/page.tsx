'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { formatDateFR } from '@/lib/format';
import { formatPhone, waLink } from '@/lib/whatsapp';
import type { Courier, CourierStatus } from '@/lib/types';
import { btn, cardCls } from '@/lib/ui';

const FILTERS: { value: CourierStatus | 'tous'; label: string }[] = [
  { value: 'en_attente', label: 'À vérifier' },
  { value: 'valide', label: 'Validés' },
  { value: 'refuse', label: 'Refusés' },
  { value: 'incomplet', label: 'Incomplets' },
  { value: 'suspendu', label: 'Suspendus' },
];

const REASONS = [
  'La photo du visage ne correspond pas à la pièce d’identité.',
  'La pièce d’identité est illisible : refaites les photos recto et verso.',
  'Les papiers de l’engin sont illisibles ou manquants.',
  'La plaque d’immatriculation est illisible.',
  'Autre (précisez)',
];

type DocSlot = { label: string; path: string | null };

export default function CouriersAdminPage() {
  const [items, setItems] = useState<Courier[]>([]);
  const [filter, setFilter] = useState<CourierStatus>('en_attente');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [zoom, setZoom] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb.from('couriers').select('*').order('created_at', { ascending: false });
    if (err) setError(err.message);
    setItems((data as Courier[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function openDocs(c: Courier) {
    if (open === c.id) return setOpen(null);
    setOpen(c.id);
    setUrls({});
    const slots: DocSlot[] = docsOf(c);
    const out: Record<string, string | null> = {};
    for (const s of slots) {
      if (!s.path) {
        out[s.label] = null;
        continue;
      }
      const { data } = await adminDb.storage.from('courier-docs').createSignedUrl(s.path, 600);
      out[s.label] = data?.signedUrl ?? null;
    }
    setUrls(out);
  }

  function docsOf(c: Courier): DocSlot[] {
    return [
      { label: 'Pièce : recto', path: c.id_front_path },
      { label: 'Pièce : verso', path: c.id_back_path },
      { label: 'Photo du visage', path: c.selfie_path },
      { label: "Papiers de l'engin", path: c.vehicle_papers_path },
      { label: 'Plaque', path: c.plate_photo_path },
    ];
  }

  async function setStatus(c: Courier, status: CourierStatus, reason?: string) {
    setError('');
    setBusy(c.id);
    const { error: err } = await adminDb.rpc('admin_set_courier_status', { p_id: c.id, p_status: status, p_reason: reason ?? null });
    if (err) setError(err.message);
    await load();
    setBusy('');
  }

  function refuse(c: Courier) {
    const menu = REASONS.map((r, i) => `${i + 1}. ${r}`).join('\n');
    const pick = window.prompt(`Pourquoi refuser ${c.full_name} ?\nTapez le numéro :\n${menu}`);
    if (!pick) return;
    const idx = Number.parseInt(pick, 10) - 1;
    let reason = REASONS[idx];
    if (!reason) return;
    if (idx === REASONS.length - 1) {
      reason = window.prompt('Précisez le motif (le livreur le verra) :') ?? '';
      if (!reason.trim()) return;
    }
    setStatus(c, 'refuse', reason);
  }

  function suspend(c: Courier) {
    const reason = window.prompt(`Motif de la suspension de ${c.full_name} (le livreur le verra) :`);
    if (reason === null) return;
    setStatus(c, 'suspendu', reason);
  }

  const list = items.filter((c) => c.status === filter);
  const count = (s: CourierStatus) => items.filter((c) => c.status === s).length;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">🛵 Livreurs</h1>
      <p className="text-sm text-gray-600">
        Ouvrez les papiers, comparez le visage de la photo avec celui de la pièce d&apos;identité, puis validez ou refusez avec un
        motif : le livreur le voit et peut refaire ses photos.
      </p>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value as CourierStatus)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
              filter === f.value ? 'bg-brand-600 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-200'
            }`}
          >
            {f.label} ({count(f.value as CourierStatus)})
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}
      {!loading && list.length === 0 && <p className={`${cardCls} text-center text-gray-500`}>Aucun livreur dans cette liste.</p>}

      <ul className="space-y-3">
        {list.map((c) => {
          const wa = waLink(
            c.phone,
            c.status === 'valide'
              ? `Bonjour ${c.full_name}, votre dossier livreur Odienné Séjour est validé ✅. Connectez-vous sur /livreur.`
              : `Bonjour ${c.full_name}, concernant votre dossier livreur Odienné Séjour.`
          );
          return (
            <li key={c.id} className={`${cardCls} space-y-3`}>
              <div>
                <p className="text-lg font-bold leading-tight">{c.full_name}</p>
                <p className="text-sm text-gray-600">
                  {c.vehicle === 'moto' ? '🏍️ Moto' : '🛺 Tricycle'} · plaque {c.plate ?? '—'} · {formatPhone(c.phone)}
                </p>
                <p className="text-xs text-gray-500">
                  Mobile Money : {c.momo_operator ?? '—'} {c.momo_phone ?? ''} · inscrit le {formatDateFR(c.created_at.slice(0, 10))}
                </p>
                {c.refusal_reason && <p className="mt-1 rounded-lg bg-red-50 p-2 text-xs text-red-800">Motif : {c.refusal_reason}</p>}
              </div>

              <button type="button" onClick={() => openDocs(c)} className={`${btn('light', 'sm')} w-full`}>
                {open === c.id ? 'Masquer les papiers' : '🔎 Voir les papiers'}
              </button>

              {open === c.id && (
                <div className="space-y-2">
                  <p className="rounded-lg bg-orange-50 p-2 text-xs font-semibold text-orange-900">
                    Vérifiez : le visage de « Photo du visage » est le même que sur la pièce, le nom correspond, la plaque est la
                    même que sur les papiers. Touchez une photo pour l&apos;agrandir.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {docsOf(c).map((s) => (
                      <div key={s.label} className="space-y-1">
                        <p className="text-xs font-bold">{s.label}</p>
                        {urls[s.label] ? (
                          <button type="button" onClick={() => setZoom(urls[s.label] as string)} className="block w-full">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={urls[s.label] as string} alt={s.label} className="h-32 w-full rounded-lg object-cover ring-1 ring-gray-200" />
                          </button>
                        ) : (
                          <p className="flex h-32 items-center justify-center rounded-lg bg-gray-100 text-xs text-gray-500">
                            {s.path ? 'Chargement…' : 'Manquante'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {(c.status === 'en_attente' || c.status === 'refuse' || c.status === 'suspendu') && (
                  <button type="button" disabled={busy === c.id} onClick={() => setStatus(c, 'valide')} className={btn('green', 'sm')}>
                    ✅ Valider
                  </button>
                )}
                {(c.status === 'en_attente' || c.status === 'valide') && (
                  <button type="button" disabled={busy === c.id} onClick={() => refuse(c)} className={btn('danger', 'sm')}>
                    ❌ Refuser
                  </button>
                )}
                {c.status === 'valide' && (
                  <button type="button" disabled={busy === c.id} onClick={() => suspend(c)} className={btn('light', 'sm')}>
                    ⛔ Suspendre
                  </button>
                )}
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btn('wa', 'sm')} col-span-2`}>
                    💬 WhatsApp
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {zoom && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black/95" onClick={() => setZoom(null)} role="dialog">
          <button type="button" onClick={() => setZoom(null)} className="m-3 ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-xl text-white">
            ✕
          </button>
          <div className="flex min-h-0 flex-1 items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom} alt="" className="max-h-full max-w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
