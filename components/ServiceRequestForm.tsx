'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { btn, cardCls, inputCls, labelCls, textareaCls } from '@/lib/ui';

export default function ServiceRequestForm({ offers }: { offers: string[] }) {
  const [kind, setKind] = useState<'service' | 'annonce'>('service');
  const [offer, setOffer] = useState(offers[0] ?? '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError('Indiquez votre nom.');
    if (phone.replace(/\D/g, '').length < 8) return setError('Indiquez un numéro de téléphone valide.');
    if (message.trim().length < 5) return setError('Décrivez votre demande en quelques mots.');
    setBusy(true);
    const { error: err } = await supabase.rpc('submit_service_request', {
      p_kind: kind,
      p_offer: kind === 'service' ? offer : 'Publier une annonce / un événement',
      p_name: name,
      p_phone: phone,
      p_title: title,
      p_message: message,
    });
    setBusy(false);
    if (err) {
      return setError(
        err.message.includes('Trop de demandes')
          ? "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Réessayez demain."
          : "L'envoi a échoué. Vérifiez votre connexion et réessayez."
      );
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className={`${cardCls} text-center`}>
        <p className="text-5xl">✅</p>
        <p className="mt-2 text-lg font-bold">Demande envoyée !</p>
        <p className="mt-1 text-sm text-gray-600">Nous vous rappelons très vite. Votre demande reste privée.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={`${cardCls} space-y-4`}>
      <h2 className="text-lg font-bold">Faire une demande</h2>
      <p className="-mt-2 text-xs text-gray-500">🔒 Votre demande est privée : seul l’administrateur la reçoit.</p>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['service', '🛠️ Un service'],
            ['annonce', '📣 Publier une annonce'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => setKind(v)}
            className={`h-12 rounded-xl border-2 text-sm font-bold ${
              kind === v ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-600'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {kind === 'service' && offers.length > 0 && (
        <label className="block">
          <span className={labelCls}>Service souhaité</span>
          <select className={inputCls} value={offer} onChange={(e) => setOffer(e.target.value)}>
            {offers.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      )}

      {kind === 'annonce' && (
        <label className="block">
          <span className={labelCls}>Titre de l’annonce / événement</span>
          <input
            className={inputCls}
            value={title}
            maxLength={120}
            placeholder="Ex : Grand concert à la place publique"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      )}

      <label className="block">
        <span className={labelCls}>Votre nom</span>
        <input className={inputCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="block">
        <span className={labelCls}>Votre téléphone (WhatsApp)</span>
        <input
          className={inputCls}
          type="tel"
          inputMode="tel"
          value={phone}
          placeholder="07 00 00 00 00"
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label className="block">
        <span className={labelCls}>{kind === 'annonce' ? 'Détails (date, lieu, prix d’entrée…)' : 'Votre besoin'}</span>
        <textarea className={textareaCls} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          ⚠️ {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btn('orange')} w-full`}>
        {busy ? 'Envoi…' : 'Envoyer ma demande'}
      </button>
    </form>
  );
}
