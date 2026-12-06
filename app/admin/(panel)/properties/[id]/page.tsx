'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import MediaManager from '@/components/admin/MediaManager';
import MenuManager from '@/components/admin/MenuManager';
import RoomManager from '@/components/admin/RoomManager';
import { CATEGORIES } from '@/lib/categories';
import PropertyForm from '@/components/admin/PropertyForm';
import { adminDb, removeFromStorage } from '@/lib/supabase-browser';
import { UUID_RE } from '@/lib/format';
import { btn, cardCls } from '@/lib/ui';
import type { Property } from '@/lib/types';

export default function EditPropertyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!UUID_RE.test(id)) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await adminDb.from('properties').select('*').eq('id', id).maybeSingle();
      setProperty((data as unknown as Property | null) ?? null);
      setLoading(false);
    })();
  }, [id]);

  async function onDelete() {
    if (!property) return;
    if (!window.confirm(`Supprimer définitivement « ${property.title} » avec ses photos et vidéos ?`)) return;

    setError('');
    setDeleting(true);

    // On note les fichiers avant de supprimer la ligne
    const [imgs, vids, roomImgs] = await Promise.all([
      adminDb.from('property_images').select('image_url').eq('property_id', id),
      adminDb.from('property_videos').select('video_url').eq('property_id', id),
      adminDb.from('room_images').select('image_url, rooms!inner(property_id)').eq('rooms.property_id', id),
    ]);
    const urls = [
      ...((imgs.data as { image_url: string }[] | null) ?? []).map((x) => x.image_url),
      ...((vids.data as { video_url: string }[] | null) ?? []).map((x) => x.video_url),
      ...((roomImgs.data as { image_url: string }[] | null) ?? []).map((x) => x.image_url),
    ];

    const { error: delError } = await adminDb.from('properties').delete().eq('id', id);
    if (delError) {
      setDeleting(false);
      // 23503 = des réservations existent encore pour cette adresse
      setError(
        delError.code === '23503'
          ? "Impossible de supprimer : cette adresse a déjà des réservations. Modifiez-la et décochez « Visible sur le site » pour la cacher."
          : delError.message
      );
      return;
    }

    await removeFromStorage(urls);
    router.replace('/admin/properties');
  }

  if (loading) return <p className="py-10 text-center text-gray-500">Chargement…</p>;

  if (!property) {
    return (
      <div className={`${cardCls} text-center`}>
        <p className="font-semibold">Adresse introuvable.</p>
        <Link href="/admin/properties" className={`${btn('green')} mt-3`}>
          Retour aux adresses
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link href="/admin/properties" className="text-sm font-semibold text-brand-700">
        ← Retour aux adresses
      </Link>
      <h1 className="text-2xl font-extrabold">{property.title}</h1>

      <PropertyForm property={property} />
      {CATEGORIES[property.type]?.mode === 'stay' && <RoomManager propertyId={property.id} />}
      {CATEGORIES[property.type]?.hasMenu && <MenuManager propertyId={property.id} type={property.type} />}
      <MediaManager propertyId={property.id} />

      <section className="space-y-2 rounded-2xl border-2 border-red-100 p-4">
        <h2 className="font-bold text-red-700">Zone dangereuse</h2>
        <p className="text-sm text-gray-600">
          La suppression efface aussi les photos et vidéos. Pour seulement la masquer, décochez
          « Visible sur le site ».
        </p>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
        <button type="button" disabled={deleting} onClick={onDelete} className={`${btn('danger')} w-full`}>
          {deleting ? 'Suppression…' : '🗑 Supprimer cette adresse'}
        </button>
      </section>
    </div>
  );
}
