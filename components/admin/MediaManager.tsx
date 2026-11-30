'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminDb, BUCKET, removeFromStorage } from '@/lib/supabase-browser';
import { compressImage, imageExtension } from '@/lib/image';
import { btn, cardCls } from '@/lib/ui';

type Img = { id: string; image_url: string; is_main: boolean };
type Vid = { id: string; video_url: string };

const MAX_VIDEO_MB = 50; // limite de Supabase (offre gratuite)

function randomId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function MediaManager({ propertyId }: { propertyId: string }) {
  const [images, setImages] = useState<Img[]>([]);
  const [videos, setVideos] = useState<Vid[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [i, v] = await Promise.all([
      adminDb.from('property_images').select('id, image_url, is_main').eq('property_id', propertyId),
      adminDb.from('property_videos').select('id, video_url').eq('property_id', propertyId),
    ]);
    const imgs = ((i.data as unknown as Img[] | null) ?? []).sort(
      (a, b) => Number(b.is_main) - Number(a.is_main)
    );
    setImages(imgs);
    setVideos((v.data as unknown as Vid[] | null) ?? []);
  }, [propertyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function uploadPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError('');
    let hasMain = images.some((x) => x.is_main);
    const list = Array.from(files);

    for (let n = 0; n < list.length; n++) {
      setBusy(`Envoi de la photo ${n + 1} sur ${list.length}…`);
      try {
        const blob = await compressImage(list[n]);
        const ext = imageExtension(blob);
        if (!ext) throw new Error('Format de photo non accepté (utilisez JPG, PNG ou WebP).');

        const path = `${propertyId}/img-${randomId()}.${ext}`;
        const { error: upError } = await adminDb.storage
          .from(BUCKET)
          .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
        if (upError) throw new Error(upError.message);

        const url = adminDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        const { error: dbError } = await adminDb
          .from('property_images')
          .insert({ property_id: propertyId, image_url: url, is_main: !hasMain });
        if (dbError) throw new Error(dbError.message);
        hasMain = true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Une photo n'a pas pu être envoyée.");
      }
    }

    setBusy('');
    if (photoInput.current) photoInput.current.value = '';
    await load();
  }

  async function setMain(img: Img) {
    setError('');
    await adminDb.from('property_images').update({ is_main: false }).eq('property_id', propertyId);
    const { error: err } = await adminDb.from('property_images').update({ is_main: true }).eq('id', img.id);
    if (err) setError(err.message);
    await load();
  }

  async function removeImage(img: Img) {
    if (!window.confirm('Supprimer cette photo ?')) return;
    setError('');
    const { error: err } = await adminDb.from('property_images').delete().eq('id', img.id);
    if (err) return setError(err.message);
    await removeFromStorage([img.image_url]);

    // Si c'était la photo principale, la suivante prend le relais
    if (img.is_main) {
      const next = images.find((x) => x.id !== img.id);
      if (next) await adminDb.from('property_images').update({ is_main: true }).eq('id', next.id);
    }
    await load();
  }

  async function uploadVideo(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError('');

    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setError(`Vidéo trop lourde (maximum ${MAX_VIDEO_MB} Mo). Raccourcissez-la ou baissez la qualité.`);
      if (videoInput.current) videoInput.current.value = '';
      return;
    }

    setBusy('Envoi de la vidéo… (peut prendre une minute)');
    try {
      const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${propertyId}/vid-${randomId()}.${ext || 'mp4'}`;
      const { error: upError } = await adminDb.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type || 'video/mp4', cacheControl: '31536000' });
      if (upError) throw new Error(upError.message);

      const url = adminDb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      const { error: dbError } = await adminDb
        .from('property_videos')
        .insert({ property_id: propertyId, video_url: url });
      if (dbError) throw new Error(dbError.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "La vidéo n'a pas pu être envoyée.");
    }
    setBusy('');
    if (videoInput.current) videoInput.current.value = '';
    await load();
  }

  async function removeVideo(v: Vid) {
    if (!window.confirm('Supprimer cette vidéo ?')) return;
    setError('');
    const { error: err } = await adminDb.from('property_videos').delete().eq('id', v.id);
    if (err) return setError(err.message);
    await removeFromStorage([v.video_url]);
    await load();
  }

  return (
    <div className="space-y-4">
      {/* Photos */}
      <section className={`${cardCls} space-y-3`}>
        <h2 className="text-lg font-bold">📷 Photos ({images.length})</h2>
        <p className="text-sm text-gray-500">
          La photo marquée ⭐ est celle qu&apos;on voit sur l&apos;accueil. Les photos sont réduites
          automatiquement.
        </p>

        {images.length > 0 && (
          <ul className="grid grid-cols-2 gap-3">
            {images.map((img) => (
              <li key={img.id} className="overflow-hidden rounded-xl ring-1 ring-gray-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.image_url} alt="" loading="lazy" className="h-28 w-full object-cover" />
                <div className="grid grid-cols-2 gap-1 p-1">
                  <button
                    type="button"
                    disabled={img.is_main}
                    onClick={() => setMain(img)}
                    className="h-10 rounded-lg bg-brand-50 text-xs font-bold text-brand-700 disabled:bg-orange-100 disabled:text-orange-700"
                  >
                    {img.is_main ? '⭐ Principale' : '⭐ Choisir'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(img)}
                    className="h-10 rounded-lg bg-red-50 text-xs font-bold text-red-700"
                  >
                    🗑 Retirer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          id="photo-input"
          onChange={(e) => uploadPhotos(e.target.files)}
        />
        <label
          htmlFor="photo-input"
          className={`${btn('green')} w-full cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}
        >
          ➕ Ajouter des photos
        </label>
      </section>

      {/* Vidéos */}
      <section className={`${cardCls} space-y-3`}>
        <h2 className="text-lg font-bold">🎬 Vidéos ({videos.length})</h2>
        <p className="text-sm text-gray-500">Une vidéo courte (maximum {MAX_VIDEO_MB} Mo) suffit.</p>

        {videos.length > 0 && (
          <ul className="space-y-3">
            {videos.map((v) => (
              <li key={v.id} className="space-y-2">
                <video src={v.video_url} controls playsInline preload="none" className="w-full rounded-xl bg-black" />
                <button type="button" onClick={() => removeVideo(v)} className={`${btn('danger', 'sm')} w-full`}>
                  🗑 Retirer cette vidéo
                </button>
              </li>
            ))}
          </ul>
        )}

        <input
          ref={videoInput}
          type="file"
          accept="video/*"
          className="sr-only"
          id="video-input"
          onChange={(e) => uploadVideo(e.target.files)}
        />
        <label
          htmlFor="video-input"
          className={`${btn('light')} w-full cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}
        >
          ➕ Ajouter une vidéo
        </label>
      </section>

      {busy && (
        <p className="rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-800">⏳ {busy}</p>
      )}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">⚠️ {error}</p>}
    </div>
  );
}
