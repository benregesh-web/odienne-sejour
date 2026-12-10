'use client';

import { useEffect, useState } from 'react';
import { courierDb } from '@/lib/supabase-browser';
import { formatPrice } from '@/lib/format';
import { cardCls } from '@/lib/ui';

type Balance = { jobs: number; fees: number; cash: number; net: number };
type Earning = { kind: string; id: string; delivered_at: string; label: string; fee: number; cash: number; paid: boolean };
type Payout = { id: string; amount: number; status: string; method: string; created_at: string };

export default function EarningsPanel() {
  const [bal, setBal] = useState<Balance | null>(null);
  const [list, setList] = useState<Earning[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);

  useEffect(() => {
    (async () => {
      const [b, e, p] = await Promise.all([
        courierDb.rpc('courier_balance'),
        courierDb.rpc('courier_earnings'),
        courierDb.from('courier_payouts').select('id, amount, status, method, created_at').order('created_at', { ascending: false }).limit(10),
      ]);
      setBal(((b.data as Balance[] | null) ?? [])[0] ?? null);
      setList((e.data as Earning[] | null) ?? []);
      setPayouts((p.data as Payout[] | null) ?? []);
    })();
  }, []);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">💰 Mes gains</h2>
      <div className={`${cardCls} space-y-1`}>
        <p className="text-sm text-gray-600">À recevoir (courses livrées non encore payées)</p>
        <p className="text-3xl font-extrabold text-brand-700">{formatPrice(Math.max(bal?.net ?? 0, 0))}</p>
        {bal && bal.cash > 0 && (
          <p className="rounded-lg bg-orange-50 p-2 text-sm text-orange-800">
            💵 Vous avez gardé <b>{formatPrice(bal.cash)}</b> encaissés chez des clients : ce montant est déduit de vos gains.
            {bal.net < 0 && <> Vous devez remettre <b>{formatPrice(-bal.net)}</b> à Odienné Séjour.</>}
          </p>
        )}
        <p className="text-xs text-gray-500">Vos gains sont envoyés sur votre numéro Mobile Money par Odienné Séjour.</p>
      </div>

      {payouts.length > 0 && (
        <div className={`${cardCls} space-y-1 text-sm`}>
          <p className="font-bold">Paiements reçus</p>
          {payouts.map((p) => (
            <p key={p.id}>
              {new Date(p.created_at).toLocaleDateString('fr-FR')} · <b>{formatPrice(p.amount)}</b>{' '}
              {p.status === 'paye' ? '✅' : p.status === 'en_cours' ? '⏳' : '❌'}
            </p>
          ))}
        </div>
      )}

      {list.length > 0 && (
        <div className={`${cardCls} space-y-1 text-sm`}>
          <p className="font-bold">Dernières courses livrées</p>
          {list.map((e) => (
            <p key={`${e.kind}${e.id}`} className="flex justify-between gap-2">
              <span className="truncate">{new Date(e.delivered_at).toLocaleDateString('fr-FR')} · {e.label}</span>
              <b className="shrink-0">{formatPrice(e.fee)} {e.paid ? '✅' : ''}</b>
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
