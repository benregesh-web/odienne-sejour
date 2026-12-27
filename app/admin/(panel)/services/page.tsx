'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { waLink } from '@/lib/whatsapp';
import { btn, cardCls, inputCls, labelCls, textareaCls } from '@/lib/ui';

type Req = {
  id: string;
  kind: string;
  offer_title: string | null;
  name: string;
  phone: string;
  title: string | null;
  message: string;
  status: string;
  created_at: string;
};

type Offer = {
  id: string;
  title: string;
  description: string | null;
  emoji: string | null;
  price_text: string;
  is_active: boolean;
  sort_order: number;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: 'Nouvelle', cls: 'bg-red-100 text-red-800' },
  progress: { label: 'En cours', cls: 'bg-blue-100 text-blue-800' },
  done: { label: 'Terminée', cls: 'bg-green-100 text-green-800' },
};

const EMPTY_OFFER = { id: '', title: '', description: '', emoji: '', price_text: 'Sur devis', is_active: true };

export default function ServicesAdminPage() {
  const [tab, setTab] = useState<'requests' | 'catalog'>('requests');
  const [reqs, setReqs] = useState<Req[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [draft, setDraft] = useState<typeof EMPTY_OFFER | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [r, o] = await Promise.all([
      adminDb.from('service_requests').select('*').order('created_at', { ascending: false }),
      adminDb.from('service_offers').select('*').order('sort_order', { ascending: true }),
    ]);
    if (r.error) setError(r.error.message);
    setReqs((r.data as unknown as Req[] | null) ?? []);
    setOffers((o.data as unknown as Offer[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(r: Req, status: string) {
    const { error: err } = await adminDb.from('service_requests').update({ status }).eq('id', r.id);
    if (err) return setError(err.message);
    await load();
  }

  async function removeReq(r: Req) {
    if (!window.confirm(`Supprimer la demande de ${r.name} ?`)) return;
    const { error: err } = await adminDb.from('service_requests').delete().eq('id', r.id);
    if (err) return setError(err.message);
    await load();
  }

  async function toAnnouncement(r: Req) {
    setError('');
    const { error: err } = await adminDb.from('announcements').insert({
      title: r.title || r.name,
      body: r.message,
      kind: 'event',
      is_active: false,
    });
    if (err) return setError(err.message);
    setNotice('✅ Ajoutée en brouillon dans « À la une » (masquée). Allez dans Promos → À la une pour la vérifier et l’afficher.');
  }

  async function saveOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) return setError('Le nom du service est obligatoire.');
    setError('');
    const row = {
      title: draft.title.trim(),
      description: draft.description.trim() || null,
      emoji: draft.emoji.trim() || null,
      price_text: draft.price_text.trim() || 'Sur devis',
      is_active: draft.is_active,
    };
    const res = draft.id
      ? await adminDb.from('service_offers').update(row).eq('id', draft.id)
      : await adminDb.from('service_offers').insert({ ...row, sort_order: offers.length + 1 });
    if (res.error) return setError(res.error.message);
    setDraft(null);
    await load();
  }

  async function removeOffer(o: Offer) {
    if (!window.confirm(`Supprimer le service « ${o.title} » ?`)) return;
    const { error: err } = await adminDb.from('service_offers').delete().eq('id', o.id);
    if (err) return setError(err.message);
    await load();
  }

  const newCount = reqs.filter((r) => r.status === 'new').length;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Services</h1>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setTab('requests')} className={btn(tab === 'requests' ? 'green' : 'light')}>
          📥 Demandes {newCount > 0 && `(${newCount})`}
        </button>
        <button type="button" onClick={() => setTab('catalog')} className={btn(tab === 'catalog' ? 'green' : 'light')}>
          🏷️ Services et prix
        </button>
      </div>

      {notice && <p className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{notice}</p>}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          ⚠️ {error}
        </p>
      )}
      {loading && <p className="text-gray-500">Chargement…</p>}

      {tab === 'requests' && (
        <>
          {!loading && reqs.length === 0 && (
            <p className={`${cardCls} text-center text-gray-500`}>Aucune demande pour l’instant.</p>
          )}
          {reqs.map((r) => {
            const st = STATUS[r.status] ?? STATUS.new;
            const wa = waLink(r.phone, `Bonjour ${r.name}, je vous contacte au sujet de votre demande sur Odienné Séjour.`);
            return (
              <div key={r.id} className={`${cardCls} space-y-2`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <b className="block">
                      {r.kind === 'annonce' ? '📣 Annonce' : '🛠️ Service'} · {r.name}
                    </b>
                    <p className="text-xs text-gray-500">
                      {new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${st.cls}`}>{st.label}</span>
                </div>
                {(r.title || r.offer_title) && <p className="font-semibold">{r.title || r.offer_title}</p>}
                <p className="whitespace-pre-line text-sm text-gray-700">{r.message}</p>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${r.phone}`} className={btn('light', 'sm')}>
                    📞 {r.phone}
                  </a>
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className={btn('wa', 'sm')}>
                      💬 WhatsApp
                    </a>
                  )}
                  {r.kind === 'annonce' && (
                    <button type="button" onClick={() => toAnnouncement(r)} className={btn('orange', 'sm')}>
                      ➕ Mettre dans À la une
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setStatus(r, 'progress')} className={btn('light', 'sm')}>
                    En cours
                  </button>
                  <button type="button" onClick={() => setStatus(r, 'done')} className={btn('light', 'sm')}>
                    Terminée
                  </button>
                  <button type="button" onClick={() => removeReq(r)} className={btn('light', 'sm')}>
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {tab === 'catalog' && (
        <>
          {!draft && (
            <button type="button" onClick={() => setDraft({ ...EMPTY_OFFER })} className={btn('orange', 'sm')}>
              ➕ Nouveau service
            </button>
          )}
          {draft && (
            <form onSubmit={saveOffer} className={`${cardCls} space-y-3 ring-2 ring-orange-300`}>
              <label className="block">
                <span className={labelCls}>Nom du service *</span>
                <input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </label>
              <label className="block">
                <span className={labelCls}>Description</span>
                <textarea className={textareaCls} rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelCls}>Prix affiché</span>
                  <input className={inputCls} value={draft.price_text} placeholder="50 000 F" onChange={(e) => setDraft({ ...draft, price_text: e.target.value })} />
                </label>
                <label className="block">
                  <span className={labelCls}>Emoji</span>
                  <input className={inputCls} value={draft.emoji} maxLength={4} onChange={(e) => setDraft({ ...draft, emoji: e.target.value })} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} />
                Visible sur le site
              </label>
              <div className="flex gap-2">
                <button type="submit" className={`${btn('orange')} flex-1`}>Enregistrer</button>
                <button type="button" onClick={() => setDraft(null)} className={btn('light')}>Annuler</button>
              </div>
            </form>
          )}
          {offers.map((o) => (
            <div key={o.id} className={`${cardCls} flex items-center gap-3`}>
              <span className="text-2xl">{o.emoji || '✨'}</span>
              <span className="flex-1">
                <b className="block">{o.title}</b>
                <span className="text-sm text-gray-600">
                  {o.price_text} {!o.is_active && '· masqué'}
                </span>
              </span>
              <button
                type="button"
                className={btn('light', 'sm')}
                onClick={() =>
                  setDraft({
                    id: o.id,
                    title: o.title,
                    description: o.description ?? '',
                    emoji: o.emoji ?? '',
                    price_text: o.price_text,
                    is_active: o.is_active,
                  })
                }
              >
                ✏️
              </button>
              <button type="button" className={btn('light', 'sm')} onClick={() => removeOffer(o)}>
                🗑️
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
