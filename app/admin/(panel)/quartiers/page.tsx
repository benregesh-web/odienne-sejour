'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import LocationPicker from '@/components/LocationPicker';
import type { GeoPoint } from '@/lib/delivery';
import { adminDb } from '@/lib/supabase-browser';
import { formatPrice } from '@/lib/format';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

type Row = { id: string; name: string; lat: number; lng: number; flat_price: number | null; is_active: boolean; sort_order: number };

type Draft = { id: string | null; name: string; flat: string; pos: GeoPoint | null; active: boolean };
const EMPTY: Draft = { id: null, name: '', flat: '', pos: null, active: true };

export default function QuartiersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [mode, setMode] = useState<'auto' | 'fixe'>('auto');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const [q, s] = await Promise.all([
      adminDb.from('quartiers').select('*').order('sort_order').order('name'),
      adminDb.from('delivery_settings').select('pricing_mode').eq('id', 1).maybeSingle(),
    ]);
    if (q.error) setError(q.error.message);
    setRows((q.data as Row[] | null) ?? []);
    setMode(((s.data as { pricing_mode?: string } | null)?.pricing_mode === 'fixe' ? 'fixe' : 'auto'));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError('');
    setMsg('');
    const name = draft.name.trim();
    if (name.length < 2) return setError('Écrivez le nom du quartier.');
    if (!draft.pos) return setError('Placez le quartier sur la carte (ou avec « Ma position »).');
    const flat = draft.flat.trim() === '' ? null : Math.round(Number(draft.flat));
    if (flat !== null && (!Number.isFinite(flat) || flat < 0)) return setError('Le prix doit être un nombre positif.');
    const payload = { name, lat: draft.pos.lat, lng: draft.pos.lng, flat_price: flat, is_active: draft.active };
    setSaving(true);
    const { error: err } = draft.id
      ? await adminDb.from('quartiers').update(payload).eq('id', draft.id)
      : await adminDb.from('quartiers').insert(payload);
    setSaving(false);
    if (err) return setError(err.code === '23505' ? 'Ce quartier existe déjà.' : err.message);
    setDraft(null);
    setMsg('✅ Quartier enregistré.');
    load();
  }

  async function remove(r: Row) {
    if (!confirm(`Supprimer le quartier « ${r.name} » ?`)) return;
    const { error: err } = await adminDb.from('quartiers').delete().eq('id', r.id);
    if (err) setError(err.message);
    load();
  }

  async function toggle(r: Row) {
    await adminDb.from('quartiers').update({ is_active: !r.is_active }).eq('id', r.id);
    load();
  }

  if (loading) return <p className="py-10 text-center text-gray-500">Chargement…</p>;

  return (
    <div className="space-y-4 pb-8">
      <Link href="/admin/dashboard" className="text-sm font-semibold text-brand-700">← Accueil</Link>
      <h1 className="text-2xl font-extrabold">🏘️ Quartiers</h1>
      <p className="rounded-xl bg-brand-50 p-3 text-sm">
        Mode actuel du prix : <b>{mode === 'fixe' ? 'prix écrit par vous (fixe)' : 'calcul automatique (distance)'}</b>.{' '}
        <Link href="/admin/tarifs" className="font-bold text-brand-700 underline">Changer dans Tarifs livraison</Link>
      </p>
      <p className="text-sm text-gray-600">
        Les clients choisissent leur quartier dans une liste. Tant que cette liste est vide, ils choisissent sur la carte.
      </p>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
      {msg && <p className="rounded-xl bg-green-50 p-3 text-sm font-medium text-green-700">{msg}</p>}

      {!draft && (
        <button type="button" onClick={() => { setError(''); setMsg(''); setDraft({ ...EMPTY }); }} className={`${btn('green')} w-full`}>
          ➕ Ajouter un quartier
        </button>
      )}

      {draft && (
        <form onSubmit={save} className={`${cardCls} space-y-3`}>
          <h2 className="text-lg font-bold">{draft.id ? 'Modifier le quartier' : 'Nouveau quartier'}</h2>
          <label className="block">
            <span className={labelCls}>Nom du quartier</span>
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ex : Dioulabougou" className={inputCls} />
          </label>
          <div className="space-y-1">
            <span className={labelCls}>Emplacement (centre du quartier)</span>
            <LocationPicker value={draft.pos} onChange={(p) => setDraft((d) => (d ? { ...d, pos: p } : d))} label="🗺️ Placer sur la carte" />
          </div>
          <label className="block">
            <span className={labelCls}>Prix fixe en F (seulement si le mode « fixe » est activé)</span>
            <input type="number" inputMode="numeric" min={0} value={draft.flat} onChange={(e) => setDraft({ ...draft, flat: e.target.value })} placeholder="Ex : 1000" className={inputCls} />
            <span className="text-xs text-gray-500">Laissez vide pour utiliser le calcul automatique pour ce quartier.</span>
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="h-5 w-5" />
            Visible pour les clients
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={saving} className={btn('green')}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
            <button type="button" onClick={() => setDraft(null)} className={btn('light')}>Annuler</button>
          </div>
        </form>
      )}

      {rows.length === 0 && !draft && <p className={`${cardCls} text-center text-gray-500`}>Aucun quartier pour l’instant.</p>}
      {rows.map((r) => (
        <article key={r.id} className={`${cardCls} space-y-2 text-sm ${r.is_active ? '' : 'opacity-60'}`}>
          <div className="flex items-center justify-between gap-2">
            <b className="text-base">{r.name}</b>
            <span className="text-xs text-gray-500">{r.is_active ? 'Visible' : 'Masqué'}</span>
          </div>
          <p>{r.flat_price != null ? <>Prix fixe : <b>{formatPrice(r.flat_price)}</b></> : 'Prix fixe : aucun (calcul auto)'}</p>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { setError(''); setMsg(''); setDraft({ id: r.id, name: r.name, flat: r.flat_price != null ? String(r.flat_price) : '', pos: { lat: r.lat, lng: r.lng }, active: r.is_active }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={btn('light', 'sm')}>Modifier</button>
            <button type="button" onClick={() => toggle(r)} className={btn('light', 'sm')}>{r.is_active ? 'Masquer' : 'Afficher'}</button>
            <button type="button" onClick={() => remove(r)} className={btn('danger', 'sm')}>Supprimer</button>
          </div>
        </article>
      ))}
    </div>
  );
}
