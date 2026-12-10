import Link from 'next/link';
import CourseForm from '@/components/CourseForm';

export const metadata = { title: 'Envoyer un colis — Odienné Séjour' };

export default function CoursePage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-5">
      <Link href="/" className="text-sm font-semibold text-brand-700">← Retour</Link>
      <div className="mb-5 mt-3">
        <h1 className="text-2xl font-extrabold leading-tight">🛵 Envoyer un colis</h1>
        <p className="text-gray-600">
          Un livreur récupère votre colis et le dépose où vous voulez dans Odienné : maison, chantier, bureau, boutique.
        </p>
      </div>
      <CourseForm />
    </div>
  );
}
