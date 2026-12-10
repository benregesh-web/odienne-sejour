import { notifyCouriers } from '@/lib/dispatch';
import { paystackInit, paystackKey, paystackVerify } from '@/lib/paystack';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// ---------------------------------------------------------------------
// Paiement CinetPay (côté serveur uniquement)
// Les clés se mettent dans les variables d'environnement (voir README) :
//   CINETPAY_API_KEY, CINETPAY_SITE_ID, SUPABASE_SERVICE_ROLE_KEY
// Tant qu'elles sont absentes, le site fonctionne : le paiement en ligne
// est simplement indisponible et le propriétaire contacte le client.
// ---------------------------------------------------------------------

const API = 'https://api-checkout.cinetpay.com/v2';

export type CinetpayConfig = {
  apikey: string;
  siteId: string;
  supabaseUrl: string;
  serviceKey: string;
};

export function getCinetpayConfig(): CinetpayConfig | null {
  // Paystack a la priorité s'il est configuré ; sinon CinetPay
  const apikey = process.env.CINETPAY_API_KEY ?? '';
  const siteId = process.env.CINETPAY_SITE_ID ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !supabaseUrl) return null;
  if (!paystackKey() && (!apikey || !siteId)) return null;
  return { apikey, siteId, serviceKey, supabaseUrl };
}

// Client avec tous les droits : utilisé UNIQUEMENT dans les routes serveur.
export function serviceClient(cfg: CinetpayConfig): SupabaseClient {
  return createClient(cfg.supabaseUrl, cfg.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Adresse publique du site (pour que CinetPay puisse nous rappeler)
export function siteOrigin(req: Request): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? 'localhost:3000';
  const proto = req.headers.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// Enlève accents et caractères interdits par CinetPay (# / $ _ &)
export function plain(text: string, fallback: string): string {
  const cleaned = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

type InitResponse = {
  code?: string;
  message?: string;
  description?: string;
  data?: { payment_url?: string; payment_token?: string };
};

export async function createPayment(
  cfg: CinetpayConfig,
  input: {
    transactionId: string;
    amount: number;
    description: string;
    notifyUrl: string;
    returnUrl: string;
    customerName: string;
    customerSurname: string;
    customerPhone: string;
  }
): Promise<{ ok: true; paymentUrl: string } | { ok: false; error: string }> {
  if (paystackKey()) {
    return paystackInit({
      reference: input.transactionId,
      amount: input.amount,
      returnUrl: input.returnUrl,
      customerPhone: input.customerPhone,
      description: input.description,
    });
  }
  const res = await fetch(`${API}/payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apikey: cfg.apikey,
      site_id: cfg.siteId,
      transaction_id: input.transactionId,
      amount: input.amount, // entier, multiple de 5
      currency: 'XOF',
      description: input.description,
      notify_url: input.notifyUrl,
      return_url: input.returnUrl,
      channels: 'ALL',
      lang: 'fr',
      metadata: input.transactionId,
      // Obligatoires pour le paiement par carte bancaire
      customer_name: input.customerName,
      customer_surname: input.customerSurname,
      customer_phone_number: input.customerPhone,
      customer_email: process.env.CINETPAY_CUSTOMER_EMAIL || 'client@odienne-sejour.com',
      customer_address: 'Odienne',
      customer_city: 'Odienne',
      customer_country: 'CI',
      customer_state: 'CI',
      customer_zip_code: '00225',
    }),
  });

  const json = (await res.json().catch(() => ({}))) as InitResponse;
  if (json.code === '201' && json.data?.payment_url) {
    return { ok: true, paymentUrl: json.data.payment_url };
  }
  return { ok: false, error: json.description || json.message || 'CinetPay a refusé la demande.' };
}

type CheckResponse = {
  code?: string;
  message?: string;
  data?: { status?: string; amount?: string | number };
};

// Vérifie une transaction directement chez CinetPay (on ne fait jamais confiance
// à ce que reçoit le site : tout est revérifié de serveur à serveur).
export async function checkTransaction(cfg: CinetpayConfig, transactionId: string): Promise<CheckResponse> {
  if (paystackKey()) return paystackVerify(transactionId);
  const res = await fetch(`${API}/payment/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apikey: cfg.apikey, site_id: cfg.siteId, transaction_id: transactionId }),
  });
  return (await res.json().catch(() => ({}))) as CheckResponse;
}

// Vérifie chez CinetPay puis met à jour la réservation. Appelée par le webhook
// et au retour du client (au cas où le webhook arrive en retard).
export async function syncPayment(
  cfg: CinetpayConfig,
  db: SupabaseClient,
  transactionId: string
): Promise<'paye' | 'echoue' | 'en_attente' | 'inconnu'> {
  const { data: booking } = await db
    .from('bookings')
    .select('id, amount_due_now, pay_mode, payment_status, status')
    .eq('payment_ref', transactionId)
    .maybeSingle();
  if (!booking) return syncOrderPayment(cfg, db, transactionId);
  if (booking.payment_status === 'paye' || booking.payment_status === 'acompte') return 'paye'; // déjà traité

  const check = await checkTransaction(cfg, transactionId);
  const status = check.data?.status;
  const amount = Number(check.data?.amount);

  if (check.code === '00' && status === 'ACCEPTED' && amount >= Number(booking.amount_due_now)) {
    // Paiement reçu : la réservation est confirmée automatiquement
    await db
      .from('bookings')
      .update({
        paid_amount: booking.amount_due_now,
        payment_status: booking.pay_mode === 'totale' ? 'paye' : 'acompte',
        status: booking.status === 'en_attente' ? 'confirmee' : booking.status,
      })
      .eq('id', booking.id);
    return 'paye';
  }
  if (status === 'REFUSED' || check.code === '627') {
    await db.from('bookings').update({ payment_status: 'echoue' }).eq('id', booking.id);
    return 'echoue';
  }
  return 'en_attente';
}

// Même vérification pour une commande de repas : elle n'est « prise en compte »
// (statut "nouvelle") que quand l'acompte de 50 % ou la totalité est vraiment reçu.
export async function syncOrderPayment(
  cfg: CinetpayConfig,
  db: SupabaseClient,
  transactionId: string
): Promise<'paye' | 'echoue' | 'en_attente' | 'inconnu'> {
  const { data: order } = await db
    .from('orders')
    .select('id, amount_due_now, pay_mode, payment_status, status')
    .eq('payment_ref', transactionId)
    .maybeSingle();
  if (!order) return syncCoursePayment(cfg, db, transactionId);
  if (order.payment_status === 'acompte' || order.payment_status === 'paye') return 'paye';

  const check = await checkTransaction(cfg, transactionId);
  const status = check.data?.status;
  const amount = Number(check.data?.amount);

  if (check.code === '00' && status === 'ACCEPTED' && amount >= Number(order.amount_due_now)) {
    await db
      .from('orders')
      .update({
        paid_amount: order.amount_due_now,
        payment_status: order.pay_mode === 'totale' ? 'paye' : 'acompte',
        status: order.status === 'en_attente_paiement' ? 'nouvelle' : order.status,
      })
      .eq('id', order.id);
    return 'paye';
  }
  if (status === 'REFUSED' || check.code === '627') {
    await db.from('orders').update({ payment_status: 'echoue' }).eq('id', order.id);
    return 'echoue';
  }
  return 'en_attente';
}

// Même vérification pour une course libre : elle est envoyée aux livreurs (statut "nouvelle")
// seulement quand le paiement complet est vraiment reçu.
export async function syncCoursePayment(
  cfg: CinetpayConfig,
  db: SupabaseClient,
  transactionId: string
): Promise<'paye' | 'echoue' | 'en_attente' | 'inconnu'> {
  const { data: course } = await db
    .from('courses')
    .select('id, fee, payment_status, status')
    .eq('payment_ref', transactionId)
    .maybeSingle();
  if (!course) return 'inconnu';
  if (course.payment_status === 'paye') return 'paye';

  const check = await checkTransaction(cfg, transactionId);
  const status = check.data?.status;
  const amount = Number(check.data?.amount);

  if (check.code === '00' && status === 'ACCEPTED' && amount >= Number(course.fee)) {
    await db
      .from('courses')
      .update({
        paid_amount: course.fee,
        payment_status: 'paye',
        status: course.status === 'en_attente_paiement' ? 'nouvelle' : course.status,
      })
      .eq('id', course.id);
    try {
      await notifyCouriers(db, {
        title: '🛵 Nouvelle course !',
        body: 'Un colis est à livrer. Ouvrez l’application pour accepter.',
        url: '/livreur',
      });
    } catch {
      /* la course reste visible dans l'application des livreurs */
    }
    return 'paye';
  }
  if (status === 'REFUSED' || check.code === '627') {
    await db.from('courses').update({ payment_status: 'echoue' }).eq('id', course.id);
    return 'echoue';
  }
  return 'en_attente';
}
