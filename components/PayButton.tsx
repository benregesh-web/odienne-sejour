'use client';

import { useState } from 'react';

// Bouton "Payer maintenant" : lance (ou relance) le paiement CinetPay.
// Sert pour une réservation (bookingId) ou pour une commande de repas (orderId).
export default function PayButton({
  bookingId,
  orderId,
  courseId,
  label,
}: {
  bookingId?: string;
  orderId?: string;
  courseId?: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function pay() {
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch(
        courseId
          ? '/api/payment/cinetpay/course/init'
          : orderId
            ? '/api/payment/cinetpay/order/init'
            : '/api/payment/cinetpay/init',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(courseId ? { courseId } : orderId ? { orderId } : { bookingId }),
        }
      );
      const json = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        paymentUrl?: string;
        error?: string;
      };

      if (json.paymentUrl) {
        window.location.href = json.paymentUrl;
        return;
      }
      setMessage(
        json.configured === false
          ? 'Le paiement en ligne sera bientôt disponible. Le propriétaire vous contactera pour finaliser.'
          : json.error || 'Le paiement n’a pas pu démarrer. Réessayez.'
      );
    } catch {
      setMessage('Connexion impossible. Vérifiez votre internet et réessayez.');
    }
    setLoading(false);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        className="h-14 w-full rounded-xl bg-accent-500 text-base font-bold text-white shadow active:bg-accent-600 disabled:opacity-60"
      >
        {loading ? 'Ouverture du paiement…' : label ?? '📲 Payer maintenant avec CinetPay'}
      </button>
      {message && <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">{message}</p>}
    </div>
  );
}
