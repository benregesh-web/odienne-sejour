// Paiement Paystack (côté serveur uniquement). Variable Vercel : PAYSTACK_SECRET_KEY (sk_live_... en vrai, sk_test_... pour essayer).
// Pour le franc CFA (XOF), Paystack demande le montant multiplié par 100 (100 F = 10000).
import { createHmac, timingSafeEqual } from 'crypto';

const API = 'https://api.paystack.co';

export function paystackKey(): string | null {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || null;
}

export async function paystackInit(input: {
  reference: string;
  amount: number;
  returnUrl: string;
  customerPhone: string;
  description: string;
}): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  const key = paystackKey();
  if (!key) return { ok: false, error: 'Paystack non configuré.' };
  const res = await fetch(`${API}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `${input.reference.toLowerCase()}@clients.odienne-sejour.com`,
      amount: Math.round(input.amount) * 100,
      currency: 'XOF',
      reference: input.reference,
      callback_url: input.returnUrl,
      metadata: { phone: input.customerPhone, description: input.description },
    }),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: { authorization_url?: string } };
  if (json.status && json.data?.authorization_url) return { ok: true, paymentUrl: json.data.authorization_url };
  return { ok: false, error: json.message || 'Paystack a refusé la demande.' };
}

// Vérifie le paiement chez Paystack. On renvoie le même format que CinetPay pour réutiliser le reste du code.
export async function paystackVerify(reference: string): Promise<{
  code?: string;
  data?: { status?: string; amount?: number };
}> {
  const key = paystackKey();
  if (!key) return {};
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${key}` },
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; data?: { status?: string; amount?: number } };
  if (!json.status || !json.data) return {};
  const st = json.data.status;
  return {
    code: '00',
    data: {
      status: st === 'success' ? 'ACCEPTED' : st === 'failed' ? 'REFUSED' : 'WAITING',
      amount: Number(json.data.amount ?? 0) / 100,
    },
  };
}

// Vérifie que le message vient bien de Paystack (signature HMAC-SHA512 du corps avec la clé secrète)
export function paystackSignatureOk(rawBody: string, signature: string | null): boolean {
  const key = paystackKey();
  if (!key || !signature) return false;
  const expected = createHmac('sha512', key).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
