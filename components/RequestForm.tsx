'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CATEGORIES } from '@/lib/categories';
import { supabase } from '@/lib/supabase';
import type { PropertyType } from '@/lib/types';
import { normalizePhone, waLink } from '@/lib/whatsapp';

type Props = {
  property: { id: string; title: string; type: PropertyType };
};

// Demande pour un pressing, supermarché, terrain, agence servante ou agence maison.
// Elle arrive dans /admin/messages : le propriétaire répond par WhatsApp ou téléphone.
export default function RequestForm({ property }: Props) {
  const cat = CATEGORIES[property.type];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [where, setWhere] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ name: string; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const digits = normalizePhone(phone);
    if (digits.length < 8) return setError('Numéro de téléphone invalide.');

    const base = message.trim() || 'Je souhaite être contacté(e).';
    const text = cat.askAddress && where.trim() ? `${base} — Lieu : ${where.trim()}` : base;
    setLoading(true);
    const { error: insertError } = await supabase.from('messages').insert({
      property_id: property.id,
      sender_name: name.trim(),
      sender_phone: digits,
      message: `[${cat.cta}] ${text}`,
    });
    setLoading(false);

    if (insertError) return setError("La demande n'a pas pu partir. Réessayez dans un instant.");
    setSent({ name: name.trim(), text });
  }

  if (sent) {
    // Contact du site (jamais celui du propriétaire)
    const wa = waLink(
      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
      `Bonjour, je suis ${sent.name}. ${cat.cta} : ${sent.text} (${property.title}, via Odienné Séjour)`
    );
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-white p-6 text-center shadow-md">
          <p className="text-6xl">✅</p>
          <h2 className="mt-3 text-2xl font-extrabold">Demande envoyée</h2>
          <p className="mt-2 text-gray-600">
            Merci {sent.name.split(' ')[0]} ! Odienné Séjour a bien reçu votre demande et
            vous répond très vite sur votre téléphone.
          </p>
        </div>
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 items-center justify-center rounded-xl bg-green-600 text-base font-bold text-white shadow active:bg-green-700"
          >
            💬 Écrire à Odienné Séjour sur WhatsApp
          </a>
        )}
        <Link
          href="/"
          className="flex h-12 items-center justify-center rounded-xl border-2 border-gray-300 font-bold text-gray-700 active:bg-gray-100"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const field =
    'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-bold">Vos informations</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">Votre nom</span>
          <input
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex : Koné Mamadou"
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-gray-700">
            Téléphone (WhatsApp de préférence)
          </span>
          <input
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="07 00 00 00 00"
            className={field}
          />
        </label>
        {cat.askAddress && (
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-gray-700">{cat.askAddress}</span>
            <input
              required
              value={where}
              onChange={(e) => setWhere(e.target.value)}
              placeholder="Ex : Chantier du marché, quartier Lycée"
              className={field}
            />
          </label>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">Votre demande</h2>
        <textarea
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={cat.placeholder}
          className="w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none"
        />
        <p className="mt-2 text-xs text-gray-500">Facultatif : vous pouvez aussi simplement demander à être rappelé.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          ⚠️ {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600 disabled:opacity-60"
      >
        {loading ? 'Envoi en cours…' : `${cat.emoji} ${cat.cta}`}
      </button>
    </form>
  );
}
