import type { Metadata } from 'next';
import InstallPill from '@/components/InstallPill';

export const metadata: Metadata = { title: 'Espace livreur — Odienné Séjour', robots: { index: false, follow: false } };

export default function CourierLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <InstallPill area="livreur" />
    </>
  );
}
