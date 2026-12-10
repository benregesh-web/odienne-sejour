import Link from 'next/link';
import PayButton from '@/components/PayButton';
import { WEIGHTS } from '@/lib/delivery';
import { formatPrice, UUID_RE } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { waLink } from '@/lib/whatsapp';

export const metadata = { title: 'Votre course — Odienné Séjour' };
export const dynamic = 'force-dynamic';

type Summary = {
  id: string;
  client_name: string;
  pickup_address: string;
  dropoff_address: string;
  description: string;
  weight_class: string;
  distance_km: number;
  fee: number;
  paid_amount: number;
  payment_status: 'en_attente' | 'paye' | 'echoue';
  status: string;
};

export default async function CourseDonePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;

  let course: Summary | null = null;
  if (isSupabaseConfigured && id && UUID_RE.test(id)) {
    const { data } = await supabase.rpc('get_course_summary', { p_id: id });
    course = ((data as Summary[] | null) ?? [])[0] ?? null;
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-5xl">🤔</p>
        <h1 className="mt-4 text-xl font-extrabold">Course introuvable</h1>
        <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white">
          Retour à l&apos;accueil
        </Link>
      </div>
    );
  }

  const paid = course.payment_status === 'paye';
  const ref = course.id.slice(0, 8).toUpperCase();
  const weight = WEIGHTS.find((w) => w.value === course!.weight_class)?.label ?? '';
  const wa = waLink(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    `Bonjour, je suis ${course.client_name}. Ma course (réf. ${ref}) : de ${course.pickup_address} à ${course.dropoff_address}.`
  );

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="text-center">
        <p className="text-6xl">{paid ? '✅' : '⏳'}</p>
        <h1 className="mt-3 text-2xl font-extrabold">
          {paid ? 'Course prise en compte !' : 'Course en attente de paiement'}
        </h1>
        <p className="mt-2 text-gray-600">
          {paid
            ? 'Un livreur va être prévenu et viendra récupérer votre colis. Gardez votre téléphone à portée de main.'
            : 'Elle sera envoyée aux livreurs dès que le paiement est reçu.'}
        </p>
      </div>

      <div className="mt-6 space-y-2 rounded-2xl bg-white p-4 text-sm shadow-sm">
        <p><span className="text-gray-500">Départ :</span> <b>{course.pickup_address}</b></p>
        <p><span className="text-gray-500">Arrivée :</span> <b>{course.dropoff_address}</b></p>
        <p><span className="text-gray-500">Colis :</span> {course.description} · {weight}</p>
        <p><span className="text-gray-500">Distance :</span> {course.distance_km} km</p>
        <p className="border-t pt-2 text-base">
          <span className="font-bold">Prix</span> <b className="text-brand-700">{formatPrice(course.fee)}</b>
          {paid && <span className="ml-2 font-bold text-green-700">payé ✅</span>}
        </p>
        <p className="text-xs text-gray-500">Référence : {ref}</p>
      </div>

      <div className="mt-5 space-y-3">
        {!paid && course.status !== 'annulee' && (
          <PayButton courseId={course.id} label={`📲 Payer ${formatPrice(course.fee)} avec CinetPay`} />
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer"
            className="flex h-12 items-center justify-center rounded-xl border-2 border-green-600 font-bold text-green-700 active:bg-green-50">
            💬 Nous écrire sur WhatsApp
          </a>
        )}
        <Link href="/" className="flex h-12 items-center justify-center rounded-xl bg-brand-600 font-bold text-white">
          Retour à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
