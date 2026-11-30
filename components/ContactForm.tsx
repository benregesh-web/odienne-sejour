'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/whatsapp';

// Petite question envoyée au propriétaire : arrive dans /admin/messages.
export default function ContactForm({ propertyId }: { propertyId: string }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const digits = normalizePhone(phone);
    if (digits.length < 8) return setError('Numéro de téléphone invalide.');

    setLoading(true);
    const { error: insertError } = await supabase.from('messages').insert({
      property_id: propertyId,
      sender_name: name.trim(),
      sender_phone: digits,
      message: message.trim(),
    });
    setLoading(false);

    if (insertError) return setError("Le message n'a pas pu partir. Réessayez dans un instant.");
    setSent(true);
  }

  const field =
    'h-12 w-full rounded-xl border-2 border-gray-200 bg-white px-3 focus:border-brand-600 focus:outline-none';

  if (sent) {
    return (
      <p className="rounded-xl bg-green-50 p-4 text-center font-semibold text-green-800">
        ✅ Message envoyé ! Nous vous répondons sur WhatsApp.
      </p>
    );
  }

  return (
    <details className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-200">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-center font-bold text-brand-700">
        ✉️ Poser une question
      </summary>
      <form onSubmit={onSubmit} className="space-y-3 p-4 pt-1">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Votre nom"
          autoComplete="name"
          className={field}
        />
        <input
          required
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Votre téléphone (WhatsApp)"
          autoComplete="tel"
          className={field}
        />
        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Votre question…"
          className="w-full rounded-xl border-2 border-gray-200 bg-white p-3 focus:border-brand-600 focus:outline-none"
        />
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="h-12 w-full rounded-xl bg-brand-600 font-bold text-white active:bg-brand-700 disabled:opacity-60"
        >
          {loading ? 'Envoi…' : 'Envoyer'}
        </button>
      </form>
    </details>
  );
}
