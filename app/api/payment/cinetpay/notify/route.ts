import { getCinetpayConfig, serviceClient, syncPayment } from '@/lib/cinetpay';
import { paystackKey, paystackSignatureOk } from '@/lib/paystack';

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
  if (paystackKey()) {
    // Paystack : message JSON signé { event, data: { reference } }
    const raw = await req.text();
    if (!paystackSignatureOk(raw, req.headers.get('x-paystack-signature'))) return new Response('Forbidden', { status: 403 });
    try {
      transId = String((JSON.parse(raw) as { data?: { reference?: string } }).data?.reference ?? '');
    } catch {
      return new Response('Bad request', { status: 400 });
    }
  } else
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
