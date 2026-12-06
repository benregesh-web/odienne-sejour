import Link from 'next/link';
import PayButton from '@/components/PayButton';
import { formatDateFR, formatPrice, UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { waLink } from '@/lib/whatsapp';

export const metadata = { title: 'Réservation envoyée — Odienné Séjour' };

type Summary = {
  id: string;
  title: string;
  type: 'hotel' | 'residence' | 'restaurant';
  address: string | null;
  client_name: string;
  check_in: string;
  check_out: string;
  guests: number;
  total_price: number;
  payment_method: 'cinetpay' | 'espece';
  payment_status: string;
  status: string;
  pay_mode: 'moitie' | 'totale';
  amount_due_now: number;
  paid_amount: number;
  room_name: string | null;
};

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  let booking: Summary | null = null;
  if (isSupabaseConfigured && id && UUID_RE.test(id)) {
    const { data } = await supabase.rpc('get_booking_summary', { p_id: id });
    booking = ((data as Summary[] | null) ?? [])[0] ?? null;
  }

  const isRestaurant = booking?.type === 'restaurant';
  const paid = booking?.payment_status === 'paye' || booking?.payment_status === 'acompte';
  const rest = booking ? booking.total_price - booking.paid_amount : 0;

  const whatsapp = booking
    ? waLink(
        process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
        isRestaurant
          ? `Bonjour, je suis ${booking.client_name}. J'ai réservé une table pour ${booking.guests} personne(s) le ${formatDateFR(booking.check_in)} chez ${booking.title} (réf. ${booking.id.slice(0, 8)}).`
          : `Bonjour, je suis ${booking.client_name}. J'ai réservé ${booking.room_name ? `${booking.room_name} à ` : ''}${booking.title} du ${formatDateFR(booking.check_in)} au ${formatDateFR(booking.check_out)} pour ${booking.guests} personne(s) (réf. ${booking.id.slice(0, 8)}).`
      )
    : null;

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="rounded-2xl bg-white p-6 text-center shadow-md">
        <p className="text-6xl">{paid && !isRestaurant ? '✅' : '⏳'}</p>
        <h1 className="mt-3 text-2xl font-extrabold">
          {paid && !isRestaurant ? 'Réservation confirmée' : 'Votre réservation est en attente'}
        </h1>
        <p className="mt-2 text-gray-600">
          Merci{booking ? ` ${booking.client_name.split(' ')[0]}` : ''} !{' '}
          {paid && !isRestaurant
            ? rest > 0
              ? `Votre paiement est bien reçu. Il reste ${formatPrice(rest)} à régler sur place à votre arrivée.`
              : 'Votre paiement est bien reçu, tout est réglé.'
            : isRestaurant
              ? 'Votre demande est bien reçue. Nous vous confirmons votre table très vite.'
              : 'Votre réservation sera confirmée dès que le paiement sera reçu.'}
        </p>
      </div>

      {booking && (
        <div className="mt-4 space-y-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Récapitulatif</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Établissement" value={booking.title} />
            {booking.room_name && <Row label="Chambre" value={booking.room_name} />}
            {booking.address && <Row label="Adresse" value={booking.address} />}
            {isRestaurant ? (
              <Row label="Date" value={formatDateFR(booking.check_in)} />
            ) : (
              <>
                <Row label="Arrivée" value={formatDateFR(booking.check_in)} />
                <Row label="Départ" value={formatDateFR(booking.check_out)} />
              </>
            )}
            <Row label="Personnes" value={String(booking.guests)} />
            {!isRestaurant && (
              <>
                <Row label="Total" value={formatPrice(booking.total_price)} strong />
                <Row
                  label={paid ? 'Déjà payé' : 'À payer maintenant'}
                  value={formatPrice(paid ? booking.paid_amount : booking.amount_due_now)}
                />
                <Row label="À payer sur place" value={formatPrice(paid ? rest : booking.total_price - booking.amount_due_now)} />
              </>
            )}
            <Row label="Référence" value={booking.id.slice(0, 8).toUpperCase()} />
          </dl>


        </div>
      )}

      {booking && booking.payment_method === 'cinetpay' && !isRestaurant && !paid && (
        <div className="mt-4 space-y-2">
          <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800">
            {booking.payment_status === 'echoue'
              ? '⚠️ Le paiement a échoué ou a été annulé. Vous pouvez réessayer.'
              : '💡 Paiement pas encore reçu. Si vous venez de payer, patientez une minute puis actualisez cette page.'}
          </p>
          <PayButton bookingId={booking.id} label={`📲 Payer ${formatPrice(booking.amount_due_now)} avec CinetPay`} />
        </div>
      )}

      <div className="mt-5 space-y-3">
        {whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 items-center justify-center rounded-xl bg-green-600 text-base font-bold text-white shadow active:bg-green-700"
          >
            💬 Écrire à Odienné Séjour sur WhatsApp
          </a>
        )}
        <Link
          href="/"
          className="flex h-12 items-center justify-center rounded-xl border-2 border-gray-300 font-bold text-gray-700 active:bg-gray-100"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-gray-500">{label}</dt>
      <dd className={`text-right ${strong ? 'text-base font-extrabold text-brand-700' : 'font-semibold'}`}>
        {value}
      </dd>
    </div>
  );
}
