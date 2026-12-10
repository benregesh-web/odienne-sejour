'use client';

import { useState } from 'react';
import Link from 'next/link';
import { courierDb } from '@/lib/supabase-browser';
import type { Vehicle } from '@/lib/types';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

// Étape 1 : création du compte. Les papiers s'envoient ensuite dans l'espace livreur.
export default function CourierSignupPage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [vehicle, setVehicle] = useState<Vehicle>('moto');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/livreur/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone, email, password, vehicle }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Inscription impossible. Réessayez.');

      const { error: signErr } = await courierDb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (signErr) throw new Error('Compte créé. Connectez-vous maintenant.');
      window.location.href = '/livreur';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur.');
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-8">
      <Link href="/livreur" className="text-sm font-semibold text-brand-700">← Retour</Link>
      <h1 className="text-2xl font-extrabold text-brand-700">🛵 Devenir livreur</h1>
      <p className="text-sm text-gray-600">
        Créez votre compte (1 minute). Ensuite vous envoyez vos papiers, et l&apos;équipe valide votre dossier avant votre
        première livraison.
      </p>
      <form onSubmit={submit} className={`${cardCls} space-y-3`}>
        <label className="block">
          <span className={labelCls}>Nom complet</span>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Téléphone (WhatsApp)</span>
          <input required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07 00 00 00 00" className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Votre engin</span>
          <select value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle)} className={inputCls}>
            <option value="moto">🏍️ Moto</option>
            <option value="tricycle">🛺 Tricycle</option>
            <option value="voiture">🚗 Voiture</option>
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>Email</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>Mot de passe (8 caractères minimum)</span>
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
        </label>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
        <button disabled={loading} className={`${btn('green')} w-full`}>
          {loading ? 'Création…' : 'Créer mon compte'}
        </button>
      </form>
    </main>
  );
}
