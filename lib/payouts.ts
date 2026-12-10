import type { SupabaseClient } from '@supabase/supabase-js';
import { checkTransfer } from '@/lib/cinetpay-transfer';

// Applique le résultat d'un virement : payé -> on date les courses ; échoué -> elles redeviennent à payer.
export async function settlePayout(db: SupabaseClient, payoutId: string, result: 'paye' | 'echoue', error?: string) {
  if (result === 'paye') {
    const now = new Date().toISOString();
    await db.from('courier_payouts').update({ status: 'paye', paid_at: now, error: null }).eq('id', payoutId);
    await db.from('orders').update({ courier_paid_at: now }).eq('payout_id', payoutId);
    await db.from('courses').update({ courier_paid_at: now }).eq('payout_id', payoutId);
  } else {
    await db.from('courier_payouts').update({ status: 'echoue', error: error ?? 'Virement refusé.' }).eq('id', payoutId);
    await db.from('orders').update({ payout_id: null, courier_paid_at: null }).eq('payout_id', payoutId);
    await db.from('courses').update({ payout_id: null, courier_paid_at: null }).eq('payout_id', payoutId);
  }
}

// Revérifie un virement en cours auprès de CinetPay
export async function refreshPayout(db: SupabaseClient, payoutId: string): Promise<'paye' | 'echoue' | 'en_cours'> {
  const { data: p } = await db.from('courier_payouts').select('id, status, provider_ref').eq('id', payoutId).maybeSingle();
  if (!p) return 'en_cours';
  if (p.status === 'paye') return 'paye';
  if (p.status !== 'en_cours' || !p.provider_ref) return p.status === 'echoue' ? 'echoue' : 'en_cours';
  const st = await checkTransfer(p.provider_ref);
  if (st !== 'en_cours') await settlePayout(db, p.id, st, st === 'echoue' ? 'Virement rejeté par CinetPay.' : undefined);
  return st;
}
