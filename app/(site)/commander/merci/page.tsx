import Link from 'next/link';
import PayButton from '@/components/PayButton';
import { formatPrice, UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { OrderLine } from '@/lib/types';
import { waLink } from '@/lib/whatsapp';

export const metadata = { title: 'Votre commande — Odienné Séjour' };
export const dynamic = 'force-dynamic';

type Summary = {
  id: string;
  title: string;
  client_name: string;
  delivery_address: string;
  items: OrderLine[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  pay_mode: 'moitie' | 'totale';
  amount_due_now: number;
  paid_amount: number;
  payment_status: 'en_attente' | 'acompte' | 'paye' | 'echoue';
  status: string;
};

export default async function OrderDonePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;

  let order: Summary | null = null;
  if (isSupabaseConfigured && id && UUID_RE.test(id)) {
    const { data } = await supabase.rpc('get_order_summary', { p_id: id });
    order = ((data as Summary[] | null) ?? [])[0] ?? null;
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-5xl">🤔</p>
        <h1 className="mt-4 text-xl font-extrabold">Commande introuvable</h1>
        <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white">
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const paid = order.payment_status === 'acompte' || order.payment_status === 'paye';
  const rest = order.total - order.paid_amount;
  const ref = order.id.slice(0, 8).toUpperCase();

  const wa = waLink(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    `Bonjour, je suis ${order.client_name}. Ma commande à livrer (réf. ${ref}) à livrer à : ${order.delivery_address}.`
  );

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="rounded-2xl bg-white p-6 text-center shadow-md">
        <p className="text-6xl">{paid ? '✅' : '⏳'}</p>
        <h1 className="mt-3 text-2xl font-extrabold">
          {paid ? 'Commande prise en compte' : 'Commande en attente de paiement'}
        </h1>
        <p className="mt-2 text-gray-600">
          {paid
            ? `Merci ${order.client_name.split(' ')[0]} ! Votre commande est transmise à ${order.title}, qui la prépare et vous la livre. ${
                rest > 0 ? `Reste à payer à la livraison : ${formatPrice(rest)}.` : 'Tout est déjà payé.'
              }`
            : `Elle sera prise en compte dès que vous aurez payé ${formatPrice(order.amount_due_now)}.`}
        </p>
      </div>

      <div className="mt-4 space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">Récapitulatif</h2>
        <ul className="space-y-1 text-sm">
          {order.items.map((l) => (
            <li key={l.id} className="flex justify-between gap-3">
              <span>{l.qty} × {l.name}</span>
              <b>{formatPrice(l.qty * l.price)}</b>
            </li>
          ))}
          <li className="flex justify-between gap-3 text-gray-500">
            <span>Livraison</span>
            <b>{order.delivery_fee > 0 ? formatPrice(order.delivery_fee) : 'Offerte'}</b>
          </li>
        </ul>
        <dl className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-gray-500">Total</dt><dd className="font-extrabold text-brand-700">{formatPrice(order.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">{paid ? 'Déjà payé' : 'À payer maintenant'}</dt><dd className="font-semibold">{formatPrice(paid ? order.paid_amount : order.amount_due_now)}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">À payer à la livraison</dt><dd className="font-semibold">{formatPrice(paid ? rest : order.total - order.amount_due_now)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-gray-500">Livrer à</dt><dd className="text-right font-semibold">{order.delivery_address}</dd></div>
          <div className="flex justify-between"><dt className="text-gray-500">Référence</dt><dd className="font-semibold">{ref}</dd></div>
        </dl>
      </div>

      {!paid && order.status !== 'annulee' && (
        <div className="mt-4 space-y-2">
          <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
            {order.payment_status === 'echoue'
              ? '⚠️ Le paiement a échoué ou a été annulé. Vous pouvez réessayer.'
              : '💡 Paiement pas encore reçu. Si vous venez de payer, patientez une minute puis actualisez cette page.'}
          </p>
          <PayButton orderId={order.id} label={`📲 Payer ${formatPrice(order.amount_due_now)} avec CinetPay`} />
        </div>
      )}

      <div className="mt-5 space-y-3">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer"
            className="flex h-14 items-center justify-center rounded-xl bg-green-600 text-base font-bold text-white shadow active:bg-green-700">
            💬 Écrire à Odienné Séjour sur WhatsApp
          </a>
        )}
        <Link href="/" className="flex h-12 items-center justify-center rounded-xl border-2 border-gray-300 font-bold text-gray-700 active:bg-gray-100">
          Retour à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
