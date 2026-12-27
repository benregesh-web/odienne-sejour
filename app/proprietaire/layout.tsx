import type { Metadata } from 'next';
import InstallPill from '@/components/InstallPill';

export const metadata: Metadata = { title: 'Espace propriétaire', robots: { index: false, follow: false } };

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <InstallPill area="proprietaire" />
    </>
  );
}
