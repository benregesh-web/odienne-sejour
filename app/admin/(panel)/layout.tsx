'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { adminDb } from '@/lib/supabase-browser';

const TABS = [
  { href: '/admin/dashboard', label: 'Accueil', icon: '📊', badge: null },
  { href: '/admin/properties', label: 'Adresses', icon: '🏨', badge: null },
  { href: '/admin/bookings', label: 'Réserv.', icon: '📅', badge: 'bookings' as const },
  { href: '/admin/orders', label: 'Livraisons', icon: '🛵', badge: 'orders' as const },
  { href: '/admin/messages', label: 'Messages', icon: '💬', badge: 'messages' as const },
  { href: '/admin/promotions', label: 'Promos', icon: '📣', badge: null },
  { href: '/admin/whatsapp', label: 'WhatsApp', icon: '🟢', badge: null },
];

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [counts, setCounts] = useState({ bookings: 0, messages: 0, orders: 0 });

  // Garde : il faut être connecté ET présent dans la table "admins".
  useEffect(() => {
    let active = true;

    async function check() {
      const { data } = await adminDb.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        router.replace('/admin');
        return;
      }
      const { data: admin } = await adminDb
        .from('admins')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      if (!admin) {
        await adminDb.auth.signOut();
        router.replace('/admin');
        return;
      }
      if (active) setReady(true);
    }
    check();

    const { data: sub } = adminDb.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/admin');
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  // Pastilles rouges : réservations en attente et messages non lus
  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      const [b, m, o] = await Promise.all([
        adminDb.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'en_attente'),
        adminDb.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
        adminDb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'nouvelle'),
      ]);
      if (active) setCounts({ bookings: b.count ?? 0, messages: m.count ?? 0, orders: o.count ?? 0 });
    })();
    return () => {
      active = false;
    };
  }, [ready, pathname]);

  async function logout() {
    await adminDb.auth.signOut();
    router.replace('/admin');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Chargement…
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 bg-brand-700 text-white shadow">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <p className="font-extrabold">
            Gestion <span className="text-orange-300">Odienné Séjour</span>
          </p>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Link href="/" target="_blank" className="rounded-lg bg-white/15 px-3 py-2">
              Voir le site
            </Link>
            <button type="button" onClick={logout} className="rounded-lg bg-white/15 px-3 py-2">
              Sortir
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-5">{children}</div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <ul className="mx-auto grid max-w-3xl grid-cols-7">
          {TABS.map((tab) => {
            const active = pathname.startsWith(tab.href);
            const count = tab.badge ? counts[tab.badge] : 0;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  className={`relative flex h-16 flex-col items-center justify-center text-[10px] font-semibold ${
                    active ? 'text-brand-700' : 'text-gray-500'
                  }`}
                >
                  <span className="text-xl leading-none">{tab.icon}</span>
                  <span className="mt-1">{tab.label}</span>
                  {count > 0 && (
                    <span className="absolute right-2 top-1.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-5 text-white">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                  {active && <span className="absolute inset-x-3 top-0 h-1 rounded-b bg-brand-600" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
