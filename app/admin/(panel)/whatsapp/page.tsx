'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminDb } from '@/lib/supabase-browser';
import { formatDateFR } from '@/lib/format';
import { formatPhone, waLink } from '@/lib/whatsapp';
import { btn, cardCls, labelCls, textareaCls, inputCls } from '@/lib/ui';

type BookingRow = {
  client_name: string;
  client_phone: string;
  receive_whatsapp_promo: boolean;
  created_at: string;
};

type Promo = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  property_id: string | null;
};

type Contact = {
  phone: string;
  name: string;
  count: number;
  optIn: boolean;
  last: string;
};

const STOP_LINE = 'Répondez STOP pour ne plus recevoir nos promos.';

export default function WhatsAppPage() {
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [siteUrl, setSiteUrl] = useState('');

  const [promoId, setPromoId] = useState('');
  const [text, setText] = useState('');
  const [withStop, setWithStop] = useState(true);
  const [onlyOptIn, setOnlyOptIn] = useState(true);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    setSiteUrl((process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, ''));
    (async () => {
      const [b, p] = await Promise.all([
        adminDb
          .from('bookings')
          .select('client_name, client_phone, receive_whatsapp_promo, created_at')
          .order('created_at', { ascending: false }),
        adminDb
          .from('promotions')
          .select('id, title, message, link, property_id')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
      ]);
      if (b.error) setError(b.error.message);
      setRows((b.data as unknown as BookingRow[] | null) ?? []);
      setPromos((p.data as unknown as Promo[] | null) ?? []);
      setLoading(false);
    })();
  }, []);

  // Un numéro = un contact (même s'il a réservé plusieurs fois)
  const contacts = useMemo<Contact[]>(() => {
    const map = new Map<string, Contact>();
    for (const r of rows) {
      const existing = map.get(r.client_phone);
      if (!existing) {
        map.set(r.client_phone, {
          phone: r.client_phone,
          name: r.client_name,
          count: 1,
          optIn: r.receive_whatsapp_promo,
          last: r.created_at,
        });
      } else {
        existing.count += 1;
        if (!r.receive_whatsapp_promo) existing.optIn = false;
      }
    }
    return Array.from(map.values());
  }, [rows]);

  const shown = onlyOptIn ? contacts.filter((c) => c.optIn) : contacts;

  function promoLink(p: Promo): string {
    const path = p.link || (p.property_id ? `/property/${p.property_id}` : '/');
    return /^https?:\/\//i.test(path) ? path : `${siteUrl}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  function choosePromo(id: string) {
    setPromoId(id);
    const p = promos.find((x) => x.id === id);
    setText(p ? p.message.replace(/\[lien\]/g, promoLink(p)) : '');
  }

  const finalText = text.trim() ? `${text.trim()}${withStop ? `\n\n${STOP_LINE}` : ''}` : '';

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Ancien navigateur : copie via un champ caché
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  }

  async function setOptIn(phone: string, value: boolean) {
    const { error: err } = await adminDb
      .from('bookings')
      .update({ receive_whatsapp_promo: value })
      .eq('client_phone', phone);
    if (err) return setError(err.message);
    setRows((list) => list.map((r) => (r.client_phone === phone ? { ...r, receive_whatsapp_promo: value } : r)));
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">WhatsApp</h1>
        <p className="text-sm text-gray-500">
          Créez un message promo, puis envoyez-le vous-même ou collez-le dans vos groupes.
        </p>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}

      {/* Créer un message promo */}
      <section className={`${cardCls} space-y-3`}>
        <h2 className="text-lg font-bold">✍️ Créer un message promo</h2>

        <label className="block">
          <span className={labelCls}>Choisir une promo</span>
          <select value={promoId} onChange={(e) => choosePromo(e.target.value)} className={inputCls}>
            <option value="">— Message libre —</option>
            {promos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className={labelCls}>Message</span>
          <textarea
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Choisissez une promo ou écrivez votre message…"
            className={textareaCls}
          />
        </label>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={withStop}
            onChange={(e) => setWithStop(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 accent-green-600"
          />
          <span className="text-sm">
            <span className="font-semibold">Ajouter « {STOP_LINE} »</span>
            <span className="block text-gray-500">Recommandé : évite de passer pour du spam.</span>
          </span>
        </label>

        <button
          type="button"
          disabled={!finalText}
          onClick={() => copy(finalText, 'msg')}
          className={`${btn('orange')} w-full`}
        >
          {copied === 'msg' ? '✅ Message copié !' : '📋 Copier le message'}
        </button>
        <p className="text-xs text-gray-500">
          Collez-le ensuite dans vos groupes WhatsApp d&apos;Odienné.
        </p>
      </section>

      {/* Liste des numéros */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">📱 Clients ({shown.length})</h2>
          {shown.length > 0 && (
            <button
              type="button"
              onClick={() => copy(shown.map((c) => `+${c.phone}`).join('\n'), 'nums')}
              className={btn('light', 'sm')}
            >
              {copied === 'nums' ? '✅ Copiés' : '📋 Copier les numéros'}
            </button>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={onlyOptIn}
            onChange={(e) => setOnlyOptIn(e.target.checked)}
            className="h-6 w-6 accent-green-600"
          />
          Seulement ceux qui acceptent les promos
        </label>

        {loading && <p className="py-6 text-center text-gray-500">Chargement…</p>}
        {!loading && shown.length === 0 && (
          <p className={`${cardCls} text-center text-gray-500`}>
            Aucun numéro pour l&apos;instant. Les clients qui réservent apparaissent ici.
          </p>
        )}

        <ul className="space-y-2">
          {shown.map((c) => {
            const link = waLink(c.phone, finalText || `Bonjour ${c.name.split(' ')[0]} !`);
            return (
              <li key={c.phone} className={`${cardCls} space-y-2 ${c.optIn ? '' : 'opacity-70'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold leading-tight">{c.name}</p>
                    <p className="text-sm text-gray-600">{formatPhone(c.phone)}</p>
                    <p className="text-xs text-gray-500">
                      {c.count} réservation{c.count > 1 ? 's' : ''} · dernière : {formatDateFR(c.last.slice(0, 10))}
                    </p>
                  </div>
                  {!c.optIn && (
                    <span className="shrink-0 rounded-full bg-gray-200 px-3 py-1 text-xs font-bold text-gray-700">
                      Désabonné
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {link && c.optIn ? (
                    <a href={link} target="_blank" rel="noopener noreferrer" className={btn('wa', 'sm')}>
                      💬 Envoyer
                    </a>
                  ) : (
                    <span className={`${btn('wa', 'sm')} opacity-40`}>💬 Envoyer</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setOptIn(c.phone, !c.optIn)}
                    className={c.optIn ? btn('danger', 'sm') : btn('light', 'sm')}
                  >
                    {c.optIn ? 'Ne plus envoyer' : 'Réabonner'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="text-center text-xs text-gray-500">
          Bon réflexe : une seule promo par jour, jamais aux clients désabonnés.
        </p>
      </section>
    </div>
  );
}
