'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminDb } from '@/lib/supabase-browser';
import { isSupabaseConfigured } from '@/lib/supabase';
import { btn, inputCls, labelCls } from '@/lib/ui';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Déjà connecté ? On va directement au tableau de bord.
  useEffect(() => {
    adminDb.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/admin/dashboard');
    });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: authError } = await adminDb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError || !data.user) {
      setLoading(false);
      setError('Email ou mot de passe incorrect.');
      return;
    }

    // Seuls les comptes présents dans la table "admins" entrent.
    const { data: admin } = await adminDb
      .from('admins')
      .select('id')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!admin) {
      await adminDb.auth.signOut();
      setLoading(false);
      setError("Ce compte n'a pas accès à cet espace.");
      return;
    }

    router.replace('/admin/dashboard');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-600 to-brand-900 px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="text-center">
          <p className="text-4xl">🔐</p>
          <h1 className="mt-2 text-xl font-extrabold">Espace gestion</h1>
          <p className="text-sm text-gray-500">Odienné Séjour</p>
        </div>

        {!isSupabaseConfigured && (
          <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
            ⚙️ Supabase n&apos;est pas connecté. Ajoute tes clés dans <code>.env.local</code>.
          </p>
        )}

        <label className="block">
          <span className={labelCls}>Email</span>
          <input
            required
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>Mot de passe</span>
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
            ⚠️ {error}
          </p>
        )}

        <button type="submit" disabled={loading} className={`${btn('orange')} w-full`}>
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </div>
  );
}
