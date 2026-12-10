import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Espace livreur — Odienné Séjour', robots: { index: false, follow: false } };

export default function CourierLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
