// Virements CinetPay vers le Mobile Money des livreurs (côté serveur uniquement).
// Nécessite : CINETPAY_API_KEY + CINETPAY_TRANSFER_PASSWORD (mot de passe API du compte CinetPay),
// et le service « Transferts » activé sur le compte CinetPay. Sans cela, on paie à la main.

const API = 'https://client.cinetpay.com/v1';

export function transferConfigured(): boolean {
  return Boolean(process.env.CINETPAY_API_KEY && process.env.CINETPAY_TRANSFER_PASSWORD);
}

type Json = Record<string, unknown>;

async function call(path: string, init?: RequestInit): Promise<Json> {
  const res = await fetch(`${API}${path}`, { ...init, cache: 'no-store' });
  return ((await res.json().catch(() => ({}))) as Json) ?? {};
}

function first(data: unknown): Json {
  let d: unknown = data;
  while (Array.isArray(d)) d = d[0];
  return (d as Json) ?? {};
}

async function login(): Promise<string> {
  const body = new URLSearchParams({
    apikey: process.env.CINETPAY_API_KEY ?? '',
    password: process.env.CINETPAY_TRANSFER_PASSWORD ?? '',
  });
  const r = await call('/auth/login', { method: 'POST', body });
  const token = (r.data as Json | undefined)?.token;
  if (typeof token !== 'string') {
    throw new Error(`Connexion CinetPay impossible (${String(r.message ?? r.status ?? 'identifiants')}).`);
  }
  return token;
}

// "0700000000", "+225 07 00 00 00 00" ou "2250700000000" -> { prefix: '225', phone: '0700000000' }
export function splitPhone(raw: string): { prefix: string; phone: string } {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('225') && d.length > 10) return { prefix: '225', phone: d.slice(3) };
  return { prefix: '225', phone: d };
}

export type TransferResult = { ok: true; providerRef: string; status: 'paye' | 'en_cours' } | { ok: false; error: string };

export async function sendToMobileMoney(opts: {
  fullName: string;
  phone: string;
  amount: number;
  clientRef: string;
  notifyUrl: string;
}): Promise<TransferResult> {
  try {
    const token = await login();
    const { prefix, phone } = splitPhone(opts.phone);
    const parts = opts.fullName.trim().split(/\s+/);

    // Le bénéficiaire doit exister dans les contacts CinetPay (si déjà présent, l'erreur est ignorée)
    await call(`/transfer/contact?token=${token}&lang=fr`, {
      method: 'POST',
      body: new URLSearchParams({
        data: JSON.stringify([
          {
            prefix,
            phone,
            name: parts[0] || 'Livreur',
            surname: parts.slice(1).join(' ') || parts[0] || 'Odienne',
            email: `livreur${phone}@odienne-sejour.ci`,
          },
        ]),
      }),
    });

    const sent = await call(`/transfer/money/send/contact?token=${token}&lang=fr`, {
      method: 'POST',
      body: new URLSearchParams({
        data: JSON.stringify([
          { prefix, phone, amount: opts.amount, client_transaction_id: opts.clientRef, notify_url: opts.notifyUrl },
        ]),
      }),
    });
    const row = first(sent.data);
    const code = Number(row.code ?? sent.code);
    if (code !== 0) return { ok: false, error: String(row.message ?? row.status ?? sent.message ?? 'Virement refusé par CinetPay.') };
    return { ok: true, providerRef: String(row.transaction_id ?? ''), status: 'en_cours' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erreur CinetPay.' };
  }
}

// Vérifie l'état d'un virement : VAL = payé, REJ = refusé, sinon encore en cours
export async function checkTransfer(providerRef: string): Promise<'paye' | 'echoue' | 'en_cours'> {
  try {
    const token = await login();
    const r = await call(`/transfer/check/money?token=${token}&lang=fr&transaction_id=${encodeURIComponent(providerRef)}`);
    const st = String(first(r.data).treatment_status ?? '').toUpperCase();
    if (st === 'VAL') return 'paye';
    if (st === 'REJ' || st === 'REJECTED') return 'echoue';
    return 'en_cours';
  } catch {
    return 'en_cours';
  }
}
