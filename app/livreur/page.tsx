'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import DocsForm from '@/components/courier/DocsForm';
import EarningsPanel from '@/components/courier/EarningsPanel';
import JobsPanel from '@/components/courier/JobsPanel';
import { courierDb } from '@/lib/supabase-browser';
import type { Courier } from '@/lib/types';
import { btn, cardCls, inputCls, labelCls } from '@/lib/ui';

export default function CourierSpacePage() {
  const [ready, setReady] = useState(false);
  const [logged, setLogged] = useState(false);
  const [courier, setCourier] = useState<Courier | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [redo, setRedo] = useState(false);

  const load = useCallback(async () => {
    const { data } = await courierDb.from('couriers').select('*').maybeSingle();
    setCourier((data as Courier | null) ?? null);
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await courierDb.auth.getSession();
      if (data.session) {
        setLogged(true);
        await load();
      }
      setReady(true);
    })();
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error: err } = await courierDb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (err) {
      setLoading(false);
      return setError('Email ou mot de passe incorrect.');
    }
    const { data } = await courierDb.from('couriers').select('id').maybeSingle();
    if (!data) {
      await courierDb.auth.signOut();
      setLoading(false);
      return setError("Ce compte n'est pas un compte livreur.");
    }
    setLogged(true);
    await load();
    setLoading(false);
  }

  async function logout() {
    await courierDb.auth.signOut();
    setLogged(false);
    setCourier(null);
  }

  if (!ready) return <p className="py-20 text-center text-gray-500">Chargement…</p>;

  if (!logged || !courier) {
    return (
      <main className="mx-auto max-w-sm space-y-4 px-4 py-12">
        <h1 className="text-2xl font-extrabold text-brand-700">🛵 Espace livreur</h1>
        <p className="text-sm text-gray-600">Odienné Séjour · livrez en ville et gagnez de l&apos;argent à chaque course.</p>
        <form onSubmit={login} className={`${cardCls} space-y-3`}>
          <label className="block">
            <span className={labelCls}>Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </label>
          <label className="block">
            <span className={labelCls}>Mot de passe</span>
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </label>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
          <button disabled={loading} className={`${btn('green')} w-full`}>
            {loading ? 'Connexion…' : 'Me connecter'}
          </button>
        </form>
        <Link href="/livreur/inscription" className={`${btn('orange')} w-full`}>
          Je veux devenir livreur
        </Link>
      </main>
    );
  }

  const needsDocs = courier.status === 'incomplet' || courier.status === 'refuse' || redo;

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-brand-700">Bonjour {courier.full_name.split(' ')[0]} 👋</h1>
        <button type="button" onClick={logout} className={btn('light', 'sm')}>
          Sortir
        </button>
      </div>

      {courier.status === 'en_attente' && !redo && (
        <div className="space-y-2 rounded-2xl bg-orange-50 p-4 text-orange-900">
          <p className="text-lg font-extrabold">⏳ Dossier en cours de vérification</p>
          <p className="text-sm">
            Nous avons bien reçu vos papiers. L&apos;équipe Odienné Séjour les vérifie : vous serez contacté sur WhatsApp au{' '}
            {courier.phone}. Vous pourrez livrer dès que votre dossier est validé.
          </p>
          <button type="button" onClick={() => setRedo(true)} className={btn('light', 'sm')}>
            Modifier mes papiers
          </button>
        </div>
      )}

      {courier.status === 'valide' && (
        <div className="space-y-1 rounded-2xl bg-green-50 p-4 text-green-900">
          <p className="text-lg font-extrabold">✅ Dossier validé</p>
          <p className="text-sm">Bravo, vous êtes livreur Odienné Séjour. Passez en ligne pour recevoir les courses.</p>
        </div>
      )}

      {courier.status === 'valide' && <JobsPanel initialOnline={Boolean(courier.is_online)} />}

      {courier.status === 'valide' && <EarningsPanel />}

      {courier.status === 'suspendu' && (
        <div className="space-y-1 rounded-2xl bg-red-50 p-4 text-red-900">
          <p className="text-lg font-extrabold">⛔ Compte suspendu</p>
          {courier.refusal_reason && <p className="text-sm">Motif : {courier.refusal_reason}</p>}
          <p className="text-sm">Contactez Odienné Séjour pour en savoir plus.</p>
        </div>
      )}

      {courier.status === 'refuse' && (
        <div className="space-y-1 rounded-2xl bg-red-50 p-4 text-red-900">
          <p className="text-lg font-extrabold">❌ Dossier à corriger</p>
          <p className="text-sm font-semibold">{courier.refusal_reason || 'Un document doit être refait.'}</p>
          <p className="text-sm">Corrigez ci-dessous et renvoyez votre dossier.</p>
        </div>
      )}

      {courier.status === 'incomplet' && (
        <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
          <p className="font-bold">Dernière étape : envoyez vos papiers.</p>
          <p>Votre compte est créé. Remplissez le dossier ci-dessous pour être validé.</p>
        </div>
      )}

      {needsDocs && courier.status !== 'valide' && courier.status !== 'suspendu' && (
        <DocsForm
          courier={courier}
          onDone={async () => {
            setRedo(false);
            await load();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </main>
  );
}
