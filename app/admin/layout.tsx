import type { Metadata } from 'next';

// Espace caché : jamais indexé par Google, aucun lien depuis le site public.
export const metadata: Metadata = {
  title: 'Espace gestion',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
