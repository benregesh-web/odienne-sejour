'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminDb, BUCKET, removeFromStorage } from '@/lib/supabase-browser';
import { compressImage, imageExtension } from '@/lib/image';
import { btn, cardCls, inputCls, labelCls, textareaCls } from '@/lib/ui';

type Ann = {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  emoji: string | null;
  link: string | null;
  media_url: string | null;
  media_type: string | null;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  sort_order: number;
};

type Draft = {
  id: string | null;
  title: string;
  body: string;
  kind: string;
  emoji: string;
  link: string;
  media_url: string;
  media_type: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
};

const EMPTY: Draft = {
  id: null,
  title: '',
  body: '',
  kind: 'info',
  emoji: '',
  link: '',
  media_url: '',
  media_type: '',
  is_active: true,
  start_date: '',
  end_date: '',
};

const KINDS = [
  { value: 'event', label: '🎉 Événement' },
  { value: 'info', label: '📢 Info (ville / pays)' },
  { value: 'culture', label: '🎭 Culture' },
  { value: 'vip', label: '⭐ À la une (visite, grande nouvelle)' },
  { value: 'alerte', label: '🚨 Important' },
];

export default function AnnoncesPage() {
  const [items, setItems] = useState<Ann[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('announcements')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    setItems((data as unknown as Ann[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openForm(a?: Ann) {
    setError('');
    setNotice('');
    setDraft(
      a
        ? {
            id: a.id,
            title: a.title,
            body: a.body ?? '',
            kind: a.kind,
            emoji: a.emoji ?? '',
            link: a.link ?? '',
            media_url: a.media_url ?? '',
            media_type: a.media_type ?? '',
            is_active: a.is_active,
            start_date: a.start_date ?? '',
            end_date: a.end_date ?? '',
          }
        : EMPTY
    );
  }

  async function uploadMedia(files: FileList | null) {
    const file = files?.[0];
    if (!file || !draft) return;
    setError('');
    setUploading(true);
    try {
      const isVideo = file.type.startsWith('video/');
      let body: Blob = file;
      let ext = '';
      if (isVideo) {
        if (file.size > 45 * 1024 * 1024) throw new Error('Vidéo trop lourde (maximum 45 Mo). Raccourcissez-la.');
        ext = file.type.includes('webm') ? 'webm' : file.type.includes('quicktime') ? 'mov' : 'mp4';
      } else {
        body = await compressImage(file, 1400);
        ext = imageExtension(body) ?? '';
        if (!ext) throw new Error('Format non accepté (photo JPG, PNG, WebP ou vidéo MP4).');
      }
      const path = `annonces/annonce-${Date.now()}.${ext}`;
      const { error: upError } = await adminDb.storage
        .from(BUCKET)
        .upload(path, body, { contentType: body.type || file.type, cacheControl: '31536000' });
      if (upError) throw new Error(upError.message);
      const url = adminDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      setDraft((d) => (d ? { ...d, media_url: url, media_type: isVideo ? 'video' : 'image' } : d));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le fichier n'a pas pu être envoyé.");
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) return setError('Le titre est obligatoire.');
    setSaving(true);
    setError('');
    const row = {
      title: draft.title.trim(),
      body: draft.body.trim() || null,
      kind: draft.kind,
      emoji: draft.emoji.trim() || null,
      link: draft.link.trim() || null,
      media_url: draft.media_url || null,
      media_type: draft.media_url ? draft.media_type || null : null,
      is_active: draft.is_active,
      start_date: draft.start_date || null,
      end_date: draft.end_date || null,
    };
    const res = draft.id
      ? await adminDb.from('announcements').update(row).eq('id', draft.id)
      : await adminDb.from('announcements').insert(row);
    setSaving(false);
    if (res.error) return setError(res.error.message);
    setDraft(null);
    setNotice('✅ Annonce enregistrée : elle défile sur l’accueil.');
    await load();
  }

  async function toggle(a: Ann) {
    const { error: err } = await adminDb.from('announcements').update({ is_active: !a.is_active }).eq('id', a.id);
    if (err) return setError(err.message);
    await load();
  }

  async function remove(a: Ann) {
    if (!window.confirm(`Supprimer « ${a.title} » ?`)) return;
    const { error: err } = await adminDb.from('announcements').delete().eq('id', a.id);
    if (err) return setError(err.message);
    await removeFromStorage([a.media_url]);
    await load();
  }

  async function sendPush(a: Ann) {
    if (!window.confirm(`Envoyer « ${a.title} » en notification à tous les abonnés ?`)) return;
    setError('');
    setNotice('');
    setSendingId(a.id);
    try {
      const { data } = await adminDb.auth.getSession();
      const res = await fetch('/api/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${data.session?.access_token ?? ''}`,
        },
        body: JSON.stringify({ announcementId: a.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        sent?: number;
        failed?: number;
        subscribers?: number;
      };
      if (!res.ok) setError(json.error ?? "L'envoi a échoué.");
      else
        setNotice(
          `🔔 Notification envoyée à ${json.sent ?? 0} abonné(s) sur ${json.subscribers ?? 0}${
            json.failed ? ` — ${json.failed} n'ont pas pu la recevoir (téléphone éteint ou abonnement expiré)` : ''
          }.`
        );
    } catch {
      setError('Impossible de joindre le serveur.');
    }
    setSendingId('');
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">À la une</h1>
          <p className="text-sm text-gray-500">Le bandeau qui défile sur l’accueil du site.</p>
        </div>
        {!draft && (
          <button type="button" onClick={() => openForm()} className={btn('orange', 'sm')}>
            ➕ Nouvelle annonce
          </button>
        )}
      </div>

      {notice && <p className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{notice}</p>}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          ⚠️ {error}
        </p>
      )}

      {draft && (
        <form onSubmit={onSave} className={`${cardCls} space-y-4 ring-2 ring-orange-300`}>
          <h2 className="text-lg font-bold">{draft.id ? 'Modifier l’annonce' : 'Nouvelle annonce'}</h2>

          <label className="block">
            <span className={labelCls}>Type</span>
            <select
              className={inputCls}
              value={draft.kind}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
            >
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelCls}>Titre *</span>
            <input
              className={inputCls}
              value={draft.title}
              maxLength={80}
              placeholder="Ex : Le Président en visite à Odienné samedi"
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Détails (facultatif)</span>
            <textarea
              className={textareaCls}
              rows={4}
              value={draft.body}
              placeholder="Date, lieu, programme, infos utiles…"
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>

          <div>
            <span className={labelCls}>Photo ou vidéo (facultatif)</span>
            {draft.media_url && draft.media_type === 'video' && (
              <video src={draft.media_url} controls playsInline className="mb-2 w-full rounded-xl bg-black" />
            )}
            {draft.media_url && draft.media_type === 'image' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.media_url} alt="" className="mb-2 max-h-48 w-full rounded-xl object-cover" />
            )}
            <input
              ref={fileInput}
              id="annonce-media"
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              className="sr-only"
              onChange={(e) => uploadMedia(e.target.files)}
            />
            <div className="flex gap-2">
              <label
                htmlFor="annonce-media"
                className={`${btn('light', 'sm')} cursor-pointer ${uploading ? 'pointer-events-none opacity-60' : ''}`}
              >
                {uploading ? '⏳ Envoi…' : draft.media_url ? '🔁 Changer' : '📷 Photo / 🎬 Vidéo'}
              </label>
              {draft.media_url && (
                <button
                  type="button"
                  className={btn('light', 'sm')}
                  onClick={() => setDraft({ ...draft, media_url: '', media_type: '' })}
                >
                  Retirer
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>Emoji (facultatif)</span>
              <input
                className={inputCls}
                value={draft.emoji}
                maxLength={4}
                placeholder="🎉"
                onChange={(e) => setDraft({ ...draft, emoji: e.target.value })}
              />
            </label>
            <label className="block">
              <span className={labelCls}>Lien (facultatif)</span>
              <input
                className={inputCls}
                value={draft.link}
                placeholder="/property/… ou https://…"
                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelCls}>Affiché à partir du</span>
              <input
                type="date"
                className={inputCls}
                value={draft.start_date}
                onChange={(e) => setDraft({ ...draft, start_date: e.target.value })}
              />
            </label>
            <label className="block">
              <span className={labelCls}>Jusqu’au</span>
              <input
                type="date"
                className={inputCls}
                value={draft.end_date}
                onChange={(e) => setDraft({ ...draft, end_date: e.target.value })}
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
            />
            Afficher sur l’accueil
          </label>

          <div className="flex gap-2">
            <button type="submit" disabled={saving || uploading} className={`${btn('orange')} flex-1`}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={btn('light')}>
              Annuler
            </button>
          </div>
        </form>
      )}

      {loading && <p className="text-gray-500">Chargement…</p>}

      {!loading && items.length === 0 && !draft && (
        <p className={`${cardCls} text-center text-gray-500`}>Aucune annonce. Créez la première !</p>
      )}

      {items.map((a) => (
        <div key={a.id} className={`${cardCls} space-y-2`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <b className="block">
                {a.emoji} {a.title}
              </b>
              {a.body && <p className="mt-1 line-clamp-2 text-sm text-gray-600">{a.body}</p>}
              <p className="mt-1 text-xs text-gray-500">
                {a.start_date || a.end_date
                  ? `Du ${a.start_date ?? '…'} au ${a.end_date ?? '…'}`
                  : 'Sans limite de date'}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                a.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
              }`}
            >
              {a.is_active ? 'En ligne' : 'Masquée'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openForm(a)} className={btn('light', 'sm')}>
              ✏️ Modifier
            </button>
            <button type="button" onClick={() => toggle(a)} className={btn('light', 'sm')}>
              {a.is_active ? 'Masquer' : 'Afficher'}
            </button>
            <button type="button" onClick={() => remove(a)} className={btn('light', 'sm')}>
              🗑️
            </button>
            <button
              type="button"
              disabled={sendingId === a.id}
              onClick={() => sendPush(a)}
              className={btn('green', 'sm')}
            >
              {sendingId === a.id ? 'Envoi…' : '🔔 Envoyer en notification'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
