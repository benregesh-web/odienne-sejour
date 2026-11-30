import { getCinetpayConfig, serviceClient, syncPayment } from '@/lib/cinetpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Adresse que CinetPay appelle quand un paiement change d'état (notify_url).
// Elle reçoit seulement un numéro de transaction ; le vrai statut est revérifié
// chez CinetPay avant de marquer la réservation comme payée.

// CinetPay teste d'abord l'adresse avec un GET : il faut répondre 200.
export async function GET() {
  return new Response('OK', { status: 200 });
}

export async function POST(req: Request) {
  const cfg = getCinetpayConfig();
  if (!cfg) return new Response('OK', { status: 200 });

  let transId = '';
  try {
    const type = req.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
      const json = (await req.json()) as { cpm_trans_id?: string };
      transId = String(json.cpm_trans_id ?? '');
    } else {
      const form = await req.formData();
      transId = String(form.get('cpm_trans_id') ?? '');
    }
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  if (!/^[A-Za-z0-9]{6,40}$/.test(transId)) {
    return new Response('Bad request', { status: 400 });
  }

  await syncPayment(cfg, serviceClient(cfg), transId);
  return new Response('OK', { status: 200 });
}
