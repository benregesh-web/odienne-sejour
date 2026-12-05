'use client';

import { useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { TYPE_EMOJI, type PropertyType } from '@/lib/types';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

type Prop = { id: string; title: string; type: PropertyType };
type Owner = { user_id: string; property_id: string; email: string };

export default function OwnersPage() {
  const [props, setProps] = useState<Prop[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    const [p, o] = await Promise.all([
      adminDb.from('properties').select('id, title, type').order('title'),
      adminDb.from('property_owners').select('user_id, property_id, email'),
    ]);
    setProps((p.data as Prop[] | null) ?? []);
    setOwners((o.data as Owner[] | null) ?? []);
  }
  useEffect(() => {
    load();
  }, []);

  async function call(body: object) {
    const { data } = await adminDb.auth.getSession();
    const res = await fetch('/api/admin/owners', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean };
    if (!res.ok) throw new Error(json.error || 'Erreur');
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMsg('');
    if (!propertyId) return setError('Choisissez une adresse.');
    setLoading(true);
    try {
      await call({ action: 'create', email, password, propertyId });
      setMsg(`✅ Accès créé. Donnez à ${email} : le lien ${location.origin}/proprietaire + son mot de passe.`);
      setEmail('');
      setPassword('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  }

  async function remove(o: Owner) {
    if (!confirm(`Retirer l’accès de ${o.email} à cette adresse ?`)) return;
    try {
      await call({ action: 'remove', userId: o.user_id, propertyId: o.property_id });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const titleOf = (id: string) => props.find((p) => p.id === id);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">🔑 Propriétaires</h1>
      <p className="text-sm text-gray-600">
        Chaque propriétaire a son propre accès limité : il voit seulement les réservations/commandes <b>déjà payées</b> de son
        adresse. Il ne voit jamais l’admin ni vos finances.
      </p>

      <form onSubmit={create} className={`${cardCls} space-y-3`}>
        <h2 className="font-bold">Créer un accès</h2>
        <label className="block">
          <span className={labelCls}>Adresse</span>
          <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className={inputCls}>
            <option value="">— choisir —</option>
            {props.map((p) => (
              <option key={p.id} value={p.id}>
                {TYPE_EMOJI[p.type]} {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>Email du propriétaire</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Mot de passe (min. 8 caractères)</span>
          <input required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
        </label>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
        {msg && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{msg}</p>}
        <button disabled={loading} className={`${btn('green')} w-full`}>
          {loading ? 'Création…' : 'Créer l’accès'}
        </button>
        <p className="text-xs text-gray-500">
          Si l’email existe déjà (propriétaire de plusieurs adresses), l’adresse est simplement ajoutée à son compte.
        </p>
      </form>

      <h2 className="text-lg font-bold">Accès existants</h2>
      {owners.length === 0 && <p className={`${cardCls} text-center text-gray-500`}>Aucun propriétaire.</p>}
      <ul className="space-y-2">
        {owners.map((o) => (
          <li key={`${o.user_id}-${o.property_id}`} className={`${cardCls} flex items-center justify-between gap-2`}>
            <div className="min-w-0">
              <p className="truncate font-semibold">{o.email}</p>
              <p className="truncate text-sm text-gray-600">{titleOf(o.property_id)?.title ?? 'Adresse supprimée'}</p>
            </div>
            <button type="button" onClick={() => remove(o)} className={btn('danger', 'sm')}>
              Retirer
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
