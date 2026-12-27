import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import InstallClient from '@/components/InstallClient';

const AREAS: Record<string, { name: string; icon: string; href: string; text: string }> = {
  admin: { name: 'Odienné Admin', icon: '🛠️', href: '/admin', text: 'Votre espace administrateur, directement sur votre écran.' },
  proprietaire: { name: 'Odienné Propriétaire', icon: '🔑', href: '/proprietaire', text: 'Suivez vos réservations et commandes en un clic.' },
  livreur: { name: 'Odienné Livreur', icon: '🛵', href: '/livreur', text: 'Recevez les courses et gérez vos gains.' },
};

export async function generateMetadata({ params }: { params: Promise<{ espace: string }> }): Promise<Metadata> {
  const { espace } = await params;
  const area = AREAS[espace];
  if (!area) return {};
  return {
    title: `Installer ${area.name}`,
    manifest: `/manifest-${espace}.json`,
    robots: { index: false, follow: false },
    appleWebApp: { capable: true, title: area.name.replace('Odienné ', '') },
  };
}

export default async function InstallPage({ params }: { params: Promise<{ espace: string }> }) {
  const { espace } = await params;
  const area = AREAS[espace];
  if (!area) notFound();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 px-4 py-10">
      <div className="text-center">
        <p className="text-6xl">{area.icon}</p>
        <h1 className="mt-3 text-2xl font-extrabold">{area.name}</h1>
        <p className="mt-1 text-gray-600">{area.text}</p>
      </div>
      <InstallClient name={area.name} openHref={area.href} />
    </main>
  );
}
