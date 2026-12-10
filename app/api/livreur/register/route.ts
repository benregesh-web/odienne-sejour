import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Création d'un compte livreur (dossier « incomplet » tant que les papiers ne sont pas envoyés).
// Utilise SUPABASE_SERVICE_ROLE_KEY : le compte est créé sans confirmation par email.
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) {
    return NextResponse.json({ error: "Le service n'est pas configuré (clé manquante)." }, { status: 500 });
  }

  const body = (await req.json().catch(() => null)) as {
    fullName?: string; phone?: string; email?: string; password?: string; vehicle?: string;
  } | null;

  const fullName = (body?.fullName ?? '').trim();
  const email = (body?.email ?? '').trim().toLowerCase();
  const password = body?.password ?? '';
  const vehicle = body?.vehicle === 'tricycle' || body?.vehicle === 'voiture' ? body.vehicle : 'moto';
  let phone = (body?.phone ?? '').replace(/\D/g, '');
  if (phone.length === 10) phone = `225${phone}`;

  if (fullName.length < 3) return NextResponse.json({ error: 'Indiquez votre nom complet.' }, { status: 400 });
  if (phone.length < 8 || phone.length > 15) return NextResponse.json({ error: 'Numéro de téléphone invalide.' }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Email invalide.' }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: 'Mot de passe : 8 caractères minimum.' }, { status: 400 });

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!created.data.user) {
    const msg = created.error?.message ?? '';
    return NextResponse.json(
      { error: /already|registered|exists/i.test(msg) ? 'Cet email a déjà un compte. Connectez-vous sur /livreur.' : msg || 'Création impossible.' },
      { status: 400 }
    );
  }

  const { error } = await db.from('couriers').insert({
    user_id: created.data.user.id,
    full_name: fullName,
    phone,
    email,
    vehicle,
  });
  if (error) {
    await db.auth.admin.deleteUser(created.data.user.id);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
