import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Création / retrait d'un accès propriétaire. Réservé à l'admin.
// Nécessite SUPABASE_SERVICE_ROLE_KEY (variable Vercel, jamais exposée au navigateur).
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY n'est pas configurée dans Vercel." },
      { status: 500 }
    );
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Non connecté.' }, { status: 401 });

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: uErr } = await asUser.auth.getUser(token);
  if (uErr || !u.user) return NextResponse.json({ error: 'Session expirée.' }, { status: 401 });
  const { data: admin } = await asUser.from('admins').select('id').eq('id', u.user.id).maybeSingle();
  if (!admin) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });

  const body = (await req.json().catch(() => null)) as {
    action?: string; email?: string; password?: string; propertyId?: string; userId?: string;
  } | null;
  if (!body?.propertyId || !UUID_RE.test(body.propertyId)) {
    return NextResponse.json({ error: 'Adresse invalide.' }, { status: 400 });
  }

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  if (body.action === 'remove') {
    if (!body.userId || !UUID_RE.test(body.userId)) return NextResponse.json({ error: 'Compte invalide.' }, { status: 400 });
    const { error } = await db.from('property_owners').delete().eq('user_id', body.userId).eq('property_id', body.propertyId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body.action !== 'create') return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });
  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Email invalide.' }, { status: 400 });

  // Crée le compte ; s'il existe déjà, on le retrouve pour lui ajouter l'adresse
  let userId: string | null = null;
  if (password.length < 8) return NextResponse.json({ error: 'Mot de passe : 8 caractères minimum.' }, { status: 400 });
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
  } else {
    const { data: existing } = await db.from('property_owners').select('user_id').eq('email', email).limit(1).maybeSingle();
    if (existing) userId = existing.user_id as string;
    else return NextResponse.json({ error: created.error?.message ?? 'Création impossible.' }, { status: 400 });
  }

  const { error } = await db.from('property_owners').upsert({ user_id: userId, property_id: body.propertyId, email });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
