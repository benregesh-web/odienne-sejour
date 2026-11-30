import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <p className="text-6xl">🔎</p>
      <h1 className="mt-4 text-2xl font-extrabold">Page introuvable</h1>
      <p className="mt-2 text-gray-600">
        Cette adresse n&apos;existe plus ou n&apos;est plus disponible.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand-600 px-6 font-bold text-white"
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
