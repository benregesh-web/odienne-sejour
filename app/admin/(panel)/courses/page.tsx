'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { adminDb } from '@/lib/supabase-browser';
import { mapsLink } from '@/lib/delivery';
import { formatDateFR, formatPrice } from '@/lib/format';
import { formatPhone, waLink } from '@/lib/whatsapp';
import { btn, cardCls } from '@/lib/ui';

type Course = {
  id: string;
  client_name: string;
  client_phone: string;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_address: string;
  dropoff_lat: number;
  dropoff_lng: number;
  description: string;
  weight_class: string;
  distance_km: number;
  fee: number;
  courier_fee: number;
  payment_status: 'en_attente' | 'paye' | 'echoue';
  status: string;
  created_at: string;
};

const STATUS: Record<string, string> = {
  en_attente_paiement: '⏳ Attente paiement',
  nouvelle: '🆕 Nouvelle',
  assignee: '🛵 Livreur en route',
  recuperee: '📦 Colis récupéré',
  livree: '✅ Livrée',
  annulee: '❌ Annulée',
};

export default function CoursesAdminPage() {
  const [items, setItems] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await adminDb.from('courses').select('*').order('created_at', { ascending: false }).limit(100);
    if (err) setError(err.message);
    setItems((data as Course[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(id: string, status: string) {
    setBusy(id);
    const { error: err } = await adminDb.from('courses').update({ status }).eq('id', id);
    if (err) setError(err.message);
    setBusy('');
    load();
  }

  return (
    <div className="space-y-4 pb-8">
      <Link href="/admin/dashboard" className="text-sm font-semibold text-brand-700">← Accueil</Link>
      <h1 className="text-2xl font-extrabold">📦 Courses (colis)</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⚠️ {error}</p>}
      {loading && <p>Chargement…</p>}
      {!loading && items.length === 0 && <p className="text-gray-500">Aucune course pour le moment.</p>}

      {items.map((c) => {
        const wa = waLink(c.client_phone, `Bonjour ${c.client_name}, c'est Odienné Séjour à propos de votre course.`);
        return (
          <article key={c.id} className={`${cardCls} space-y-2 text-sm`}>
            <div className="flex items-center justify-between">
              <b>{STATUS[c.status] ?? c.status}</b>
              <span className="text-xs text-gray-500">{formatDateFR(c.created_at)}</span>
            </div>
            <p>👤 <b>{c.client_name}</b> · {formatPhone(c.client_phone)}</p>
            <p>
              🅰️ {c.pickup_address}{' '}
              <a href={mapsLink(c.pickup_lat, c.pickup_lng) ?? "#"} target="_blank" rel="noopener noreferrer" className="font-bold text-brand-700 underline">carte</a>
            </p>
            <p>
              🅱️ {c.dropoff_address}{' '}
              <a href={mapsLink(c.dropoff_lat, c.dropoff_lng) ?? "#"} target="_blank" rel="noopener noreferrer" className="font-bold text-brand-700 underline">carte</a>
            </p>
            <p>📝 {c.description} · {c.weight_class} · {c.distance_km} km</p>
            <p>
              💰 <b>{formatPrice(c.fee)}</b> {c.payment_status === 'paye' ? '(payé ✅)' : '(non payé)'} · part livreur {formatPrice(c.courier_fee)}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={btn('wa', 'sm')}>💬 Client</a>
              )}
              {c.status !== 'livree' && c.status !== 'annulee' && (
                <button type="button" disabled={busy === c.id} onClick={() => setStatus(c.id, 'livree')} className={btn('green', 'sm')}>✅ Livrée</button>
              )}
              {c.status !== 'annulee' && c.status !== 'livree' && (
                <button type="button" disabled={busy === c.id} onClick={() => setStatus(c.id, 'annulee')} className={`${btn('danger', 'sm')} col-span-2`}>Annuler</button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
