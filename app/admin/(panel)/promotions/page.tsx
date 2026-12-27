'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminDb, BUCKET, removeFromStorage } from '@/lib/supabase-browser';
import { compressImage, imageExtension } from '@/lib/image';
import { todayISO } from '@/lib/format';
import { btn, cardCls, inputCls, labelCls, textareaCls } from '@/lib/ui';

type Promo = {
  id: string;
  title: string;
  message: string;
  image_url: string | null;
  property_id: string | null;
  link: string | null;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  last_pushed_at: string | null;
  discount_percent: number | null;
};

type PropLite = { id: string; title: string };

type Draft = {
  id: string | null;
  title: string;
  message: string;
  image_url: string;
  property_id: string;
  link: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
  discount_percent: string;
};

const EMPTY: Draft = {
  id: null,
  title: '',
  message: '',
  image_url: '',
  property_id: '',
  link: '',
  is_active: true,
  start_date: '',
  end_date: '',
  discount_percent: '',
};

function stateOf(p: Promo, today: string): { label: string; cls: string } {
  if (!p.is_active) return { label: 'Désactivée', cls: 'bg-gray-200 text-gray-700' };
  if (p.start_date && p.start_date > today) return { label: 'Programmée', cls: 'bg-blue-100 text-blue-800' };
  if (p.end_date && p.end_date < today) return { label: 'Expirée', cls: 'bg-gray-200 text-gray-700' };
  return { label: 'En ligne', cls: 'bg-green-100 text-green-800' };
}

export default function PromotionsPage() {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [props, setProps] = useState<PropLite[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sendingId, setSendingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [subscribers, setSubscribers] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    const [p, pr, subs] = await Promise.all([
      adminDb.from('promotions').select('*').order('created_at', { ascending: false }),
      adminDb.from('properties').select('id, title').order('title'),
      adminDb.from('push_subscriptions').select('id', { count: 'exact', head: true }),
    ]);
    if (p.error) setError(p.error.message);
    setSubscribers(subs.count ?? 0);
    setPromos((p.data as unknown as Promo[] | null) ?? []);
    setProps((pr.data as unknown as PropLite[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openForm(p?: Promo) {
    setError('');
    setNotice('');
    setDraft(
      p
        ? {
            id: p.id,
            title: p.title,
            message: p.message,
            image_url: p.image_url ?? '',
            property_id: p.property_id ?? '',
            link: p.link ?? '',
            is_active: p.is_active,
            start_date: p.start_date ?? '',
            end_date: p.end_date ?? '',
            discount_percent: p.discount_percent ? String(p.discount_percent) : '',
          }
        : { ...EMPTY, start_date: todayISO() }
    );
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  function patchDraft(values: Partial<Draft>) {
    setDraft((d) => (d ? { ...d, ...values } : d));
  }

  async function uploadImage(files: FileList | null) {
    const file = files?.[0];
    if (!file || !draft) return;
    setError('');
    setUploading(true);
    try {
      const blob = await compressImage(file, 1200);
      const ext = imageExtension(blob);
      if (!ext) throw new Error('Format de photo non accepté (utilisez JPG, PNG ou WebP).');
      const path = `promos/promo-${Date.now()}.${ext}`;
      const { error: upError } = await adminDb.storage
        .from(BUCKET)
        .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
      if (upError) throw new Error(upError.message);
      patchDraft({ image_url: adminDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl });
    } catch (err) {
      setError(err instanceof Error ? err.message : "La photo n'a pas pu être envoyée.");
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError('');

    if (!draft.title.trim() || !draft.message.trim()) {
      return setError('Le titre et le message sont obligatoires.');
    }
    if (draft.start_date && draft.end_date && draft.end_date < draft.start_date) {
      return setError('La date de fin doit être après la date de début.');
    }

    const pct = draft.discount_percent.trim() === '' ? null : Math.round(Number(draft.discount_percent));
    if (pct !== null && (!Number.isFinite(pct) || pct < 1 || pct > 90)) {
      return setError('La réduction doit être entre 1 et 90 %.');
    }
    if (pct !== null && !draft.property_id) {
      return setError('Pour une réduction, choisissez l’adresse liée.');
    }

    const payload = {
      discount_percent: pct,
      title: draft.title.trim(),
      message: draft.message.trim(),
      image_url: draft.image_url || null,
      property_id: draft.property_id || null,
      link: draft.link.trim() || (draft.property_id ? `/property/${draft.property_id}` : null),
      is_active: draft.is_active,
      start_date: draft.start_date || null,
      end_date: draft.end_date || null,
    };

    setSaving(true);
    const { error: saveError } = draft.id
      ? await adminDb.from('promotions').update(payload).eq('id', draft.id)
      : await adminDb.from('promotions').insert(payload);
    setSaving(false);

    if (saveError) return setError(saveError.message);
    setDraft(null);
    setNotice('✅ Promotion enregistrée.');
    await load();
  }

  async function toggle(p: Promo) {
    const { error: err } = await adminDb.from('promotions').update({ is_active: !p.is_active }).eq('id', p.id);
    if (err) return setError(err.message);
    setPromos((list) => list.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)));
  }

  async function remove(p: Promo) {
    if (!window.confirm(`Supprimer la promo « ${p.title} » ?`)) return;
    const { error: err } = await adminDb.from('promotions').delete().eq('id', p.id);
    if (err) return setError(err.message);
    await removeFromStorage([p.image_url]);
    setPromos((list) => list.filter((x) => x.id !== p.id));
  }

  async function sendPush(p: Promo) {
    if (!window.confirm(`Envoyer « ${p.title} » en notification à tous les abonnés ?`)) return;
    setError('');
    setNotice('');
    setSendingId(p.id);
    try {
      const { data } = await adminDb.auth.getSession();
      const res = await fetch('/api/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${data.session?.access_token ?? ''}`,
        },
        body: JSON.stringify({ promoId: p.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        simulated?: boolean;
        subscribers?: number;
        sent?: number;
        failed?: number;
      };

      if (!res.ok) {
        setError(json.error ?? "L'envoi a échoué.");
      } else {
        setNotice(
          `🔔 Notification envoyée à ${json.sent ?? 0} abonné(s) sur ${json.subscribers ?? 0}${
            json.failed ? ` — ${json.failed} n'ont pas pu la recevoir (téléphone éteint ou abonnement expiré)` : ''
          }.`
        );
        await load();
      }
    } catch {
      setError("Impossible de joindre le serveur. Vérifiez votre connexion.");
    }
    setSendingId('');
  }

  const today = todayISO();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Promotions</h1>
          <p className="text-sm text-gray-500">
            🔔 {subscribers} abonné{subscribers > 1 ? 's' : ''} aux notifications
          </p>
        </div>
        {!draft && (
          <a href="/admin/annonces" className={btn('green', 'sm')}>
            📰 À la une
          </a>
        )}
        {!draft && (
          <button type="button" onClick={() => openForm()} className={btn('orange', 'sm')}>
            ➕ Nouvelle promo
          </button>
        )}
      </div>

      {notice && <p className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}

      {/* Formulaire créer / modifier */}
      {draft && (
        <form ref={formRef} onSubmit={onSave} className={`${cardCls} space-y-4 ring-2 ring-orange-300`}>
          <h2 className="text-lg font-bold">{draft.id ? 'Modifier la promo' : 'Nouvelle promo'}</h2>

          <label className="block">
            <span className={labelCls}>Titre</span>
            <input
              required
              value={draft.title}
              onChange={(e) => patchDraft({ title: e.target.value })}
              placeholder="Ex : Promo Week-end"
              className={inputCls}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Message</span>
            <textarea
              required
              rows={5}
              value={draft.message}
              onChange={(e) => patchDraft({ message: e.target.value })}
              placeholder="Ex : Chambre à 10.000F au lieu de 15.000F…"
              className={textareaCls}
            />
            <span className="mt-1 block text-xs text-gray-500">
              Écrivez <b>[lien]</b> où le lien du site doit apparaître (page WhatsApp).
            </span>
          </label>

          <div>
            <span className={labelCls}>Photo (facultatif)</span>
            {draft.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.image_url} alt="" className="mb-2 h-36 w-full rounded-xl object-cover" />
            )}
            <input
              ref={fileInput}
              id="promo-image"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => uploadImage(e.target.files)}
            />
            <div className="grid grid-cols-2 gap-2">
              <label
                htmlFor="promo-image"
                className={`${btn('light', 'sm')} cursor-pointer ${uploading ? 'pointer-events-none opacity-60' : ''}`}
              >
                {uploading ? '⏳ Envoi…' : draft.image_url ? '🔁 Changer' : '📷 Ajouter une photo'}
              </label>
              {draft.image_url && (
                <button type="button" onClick={() => patchDraft({ image_url: '' })} className={btn('danger', 'sm')}>
                  Retirer
                </button>
              )}
            </div>
          </div>

          <label className="block">
            <span className={labelCls}>Adresse liée (facultatif)</span>
            <select
              value={draft.property_id}
              onChange={(e) => patchDraft({ property_id: e.target.value })}
              className={inputCls}
            >
              <option value="">— Aucune —</option>
              {props.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Réduction en % sur les prix de cette adresse (facultatif)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={90}
              value={draft.discount_percent}
              onChange={(e) => patchDraft({ discount_percent: e.target.value })}
              placeholder="Ex : 20 pour -20 %"
              className={inputCls}
            />
            <span className="text-xs text-gray-500">
              Le prix réduit s’affiche sur la fiche, dans la réservation et au paiement, tant que la promo est « En ligne ».
            </span>
          </label>

          <label className="block">
            <span className={labelCls}>Lien (facultatif)</span>
            <input
              value={draft.link}
              onChange={(e) => patchDraft({ link: e.target.value })}
              placeholder={draft.property_id ? 'Automatique : la fiche de l’adresse' : '/ ou https://…'}
              className={inputCls}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>Début</span>
              <input
                type="date"
                value={draft.start_date}
                onChange={(e) => patchDraft({ start_date: e.target.value })}
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className={labelCls}>Fin</span>
              <input
                type="date"
                value={draft.end_date}
                onChange={(e) => patchDraft({ end_date: e.target.value })}
                className={inputCls}
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(e) => patchDraft({ is_active: e.target.checked })}
              className="h-6 w-6 accent-green-600"
            />
            <span className="font-semibold">Promo active</span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={saving || uploading} className={btn('orange')}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={btn('light')}>
              Annuler
            </button>
          </div>
        </form>
      )}

      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}
      {!loading && promos.length === 0 && !draft && (
        <p className={`${cardCls} text-center text-gray-500`}>Aucune promotion. Créez la première.</p>
      )}

      <ul className="space-y-3">
        {promos.map((p) => {
          const st = stateOf(p, today);
          return (
            <li key={p.id} className={`${cardCls} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold leading-tight">{p.title}{p.discount_percent ? ` · -${p.discount_percent} %` : ''}</p>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
              </div>

              {p.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image_url} alt="" loading="lazy" className="h-28 w-full rounded-xl object-cover" />
              )}

              <p className="line-clamp-3 text-sm text-gray-700">{p.message}</p>

              {(p.start_date || p.end_date) && (
                <p className="text-xs text-gray-500">
                  📅 {p.start_date ?? '…'} → {p.end_date ?? '…'}
                </p>
              )}

              <button
                type="button"
                disabled={sendingId === p.id}
                onClick={() => sendPush(p)}
                className={`${btn('orange')} w-full`}
              >
                {sendingId === p.id ? 'Envoi…' : '🔔 Envoyer en Notification à tous'}
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => openForm(p)} className={btn('light', 'sm')}>
                  ✏️ Modifier
                </button>
                <button type="button" onClick={() => toggle(p)} className={btn('light', 'sm')}>
                  {p.is_active ? '⏸ Couper' : '▶ Activer'}
                </button>
                <button type="button" onClick={() => remove(p)} className={btn('danger', 'sm')}>
                  🗑
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-center text-xs text-gray-500">
        Pour ne pas spammer : une seule promo par jour, et toujours la possibilité de se désabonner.
      </p>
    </div>
  );
}
