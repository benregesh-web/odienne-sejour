'use client';

import Link from 'next/link';
import PropertyForm from '@/components/admin/PropertyForm';

export default function NewPropertyPage() {
  return (
    <div className="space-y-4">
      <Link href="/admin/properties" className="text-sm font-semibold text-brand-700">
        ← Retour aux adresses
      </Link>
      <h1 className="text-2xl font-extrabold">Nouvelle adresse</h1>
      <p className="text-sm text-gray-500">
        Remplissez les informations, puis les photos et vidéos s&apos;ajoutent à l&apos;étape suivante.
      </p>
      <PropertyForm />
    </div>
  );
}
