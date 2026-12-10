import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { refreshPayout } from '@/lib/payouts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// CinetPay prévient quand un virement est terminé. On ne croit pas le message : on revérifie auprès de CinetPay.
async function handle(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ ok: false });
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  let ref = new URL(req.url).searchParams.get('client_transaction_id') ?? '';
  if (!ref) {
    const ct = req.headers.get('content-type') ?? '';
    try {
      if (ct.includes('json')) ref = String(((await req.json()) as { client_transaction_id?: string }).client_transaction_id ?? '');
      else ref = String((await req.formData()).get('client_transaction_id') ?? '');
    } catch {
      /* corps illisible */
    }
  }
  if (!ref) return NextResponse.json({ ok: true });

  const { data: p } = await db.from('courier_payouts').select('id').eq('client_ref', ref).maybeSingle();
  if (p) await refreshPayout(db, p.id);
  return NextResponse.json({ ok: true });
}

export const GET = handle;
export const POST = handle;
