'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { formatPhone, waLink } from '@/lib/whatsapp';
import { btn, cardCls, textareaCls } from '@/lib/ui';

type Msg = {
  id: string;
  sender_name: string;
  sender_phone: string;
  message: string;
  is_read: boolean;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
  properties: { title: string } | null;
};

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Abidjan',
  });
}

export default function MessagesPage() {
  const [items, setItems] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState('');
  const [reply, setReply] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb
      .from('messages')
      .select('*, properties(title)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (err) setError(err.message);
    setItems((data as unknown as Msg[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function patch(id: string, values: Partial<Msg>) {
    const { error: err } = await adminDb.from('messages').update(values).eq('id', id);
    if (err) {
      setError(err.message);
      return false;
    }
    setItems((list) => list.map((m) => (m.id === id ? { ...m, ...values } : m)));
    return true;
  }

  async function open(m: Msg) {
    if (openId === m.id) {
      setOpenId('');
      return;
    }
    setOpenId(m.id);
    setReply(m.admin_reply ?? '');
    if (!m.is_read) await patch(m.id, { is_read: true });
  }

  // Appelé au clic sur le lien WhatsApp : on garde la réponse envoyée.
  function saveReply(m: Msg) {
    patch(m.id, { admin_reply: reply.trim(), replied_at: new Date().toISOString(), is_read: true });
  }

  async function remove(m: Msg) {
    if (!window.confirm(`Supprimer le message de ${m.sender_name} ?`)) return;
    const { error: err } = await adminDb.from('messages').delete().eq('id', m.id);
    if (err) setError(err.message);
    else setItems((list) => list.filter((x) => x.id !== m.id));
  }

  const unread = items.filter((m) => !m.is_read).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">Messages</h1>
        <p className="text-sm text-gray-500">
          {unread > 0 ? `${unread} non lu${unread > 1 ? 's' : ''}` : 'Tout est lu ✅'}
        </p>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p className="py-10 text-center text-gray-500">Chargement…</p>}
      {!loading && items.length === 0 && (
        <p className={`${cardCls} text-center text-gray-500`}>
          Aucun message pour l&apos;instant. Les questions posées depuis les fiches apparaissent ici.
        </p>
      )}

      <ul className="space-y-3">
        {items.map((m) => {
          const isOpen = openId === m.id;
          const wa = waLink(
            m.sender_phone,
            `Bonjour ${m.sender_name.split(' ')[0]}, ${reply.trim()}`.trim()
          );
          return (
            <li
              key={m.id}
              className={`${cardCls} ${!m.is_read ? 'ring-2 ring-orange-400' : ''}`}
            >
              <button type="button" onClick={() => open(m)} className="block w-full text-left">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold">
                    {!m.is_read && <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-orange-500" />}
                    {m.sender_name}
                  </p>
                  <span className="shrink-0 text-xs text-gray-500">{formatWhen(m.created_at)}</span>
                </div>
                {m.properties?.title && (
                  <p className="text-xs font-semibold text-brand-700">À propos : {m.properties.title}</p>
                )}
                <p className={`mt-1 text-sm text-gray-700 ${isOpen ? 'whitespace-pre-line' : 'line-clamp-2'}`}>
                  {m.message}
                </p>
                {m.replied_at && !isOpen && (
                  <p className="mt-1 text-xs font-semibold text-green-700">✔ Répondu</p>
                )}
              </button>

              {isOpen && (
                <div className="mt-3 space-y-3 border-t border-gray-100 pt-3">
                  <a href={`tel:+${m.sender_phone}`} className="block text-sm font-semibold text-brand-700">
                    📞 {formatPhone(m.sender_phone)}
                  </a>

                  {m.admin_reply && (
                    <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900">
                      <span className="font-bold">Votre dernière réponse : </span>
                      {m.admin_reply}
                    </p>
                  )}

                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold text-gray-700">Votre réponse</span>
                    <textarea
                      rows={4}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Écrivez votre réponse ici…"
                      className={textareaCls}
                    />
                  </label>

                  {wa && reply.trim() ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => saveReply(m)}
                      className={`${btn('wa')} w-full`}
                    >
                      💬 Envoyer la réponse sur WhatsApp
                    </a>
                  ) : (
                    <button type="button" disabled className={`${btn('wa')} w-full`}>
                      💬 Envoyer la réponse sur WhatsApp
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => patch(m.id, { is_read: false })}
                      className={btn('light', 'sm')}
                    >
                      Marquer non lu
                    </button>
                    <button type="button" onClick={() => remove(m)} className={btn('danger', 'sm')}>
                      🗑 Supprimer
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
