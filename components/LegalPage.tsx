import Link from 'next/link';

// Mise en page commune des pages légales (conditions, remboursement, confidentialité)
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/" className="text-sm font-semibold text-brand-700">← Retour à l’accueil</Link>
      <h1 className="mb-1 mt-3 text-2xl font-extrabold">{title}</h1>
      <p className="mb-5 text-xs text-gray-500">Dernière mise à jour : {updated}</p>
      <div className="space-y-4 text-[15px] leading-relaxed text-gray-800 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}
