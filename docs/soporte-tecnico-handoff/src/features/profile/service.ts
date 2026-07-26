import { supabase, db } from '../../shared/lib/supabase';

// ─── Perfil público ────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  nombre: string;
  rol: 'Alumno' | 'Docente' | 'Administrador' | 'Soporte';
  estado: string;
  handle: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bio: string | null;
  pronombres: string | null;
  presencia: 'online' | 'away' | 'busy' | 'offline';
  lastSeenAt: string | null;
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const [{ data: base }, { data: perfil }, { data: estados }] = await Promise.all([
    db('identity').from('usuario_base')
      .select('id, nombre, rol, estado').eq('id', userId).maybeSingle(),
    db('identity').from('perfil_usuario')
      .select('handle, avatar_url, banner_url, bio, pronombres').eq('user_id', userId).maybeSingle(),
    // RPC en schema public — evita 406 sobre social.estado_usuario
    supabase.rpc('rpc_get_estados', { p_user_ids: [userId] }),
  ]);

  if (!base) return null;
  const estado = (estados ?? [])[0] ?? null;
  return {
    id:          base.id,
    nombre:      base.nombre,
    rol:         base.rol,
    estado:      base.estado,
    handle:      perfil?.handle ?? null,
    avatarUrl:   perfil?.avatar_url ?? null,
    bannerUrl:   perfil?.banner_url ?? null,
    bio:         perfil?.bio ?? null,
    pronombres:  perfil?.pronombres ?? null,
    presencia:   (estado?.estado ?? 'offline') as UserProfile['presencia'],
    lastSeenAt:  estado?.last_seen_at ?? null,
  };
}

// ─── MyProfile ─────────────────────────────────────────────────────────────

export interface MyProfile {
  id: string;
  nombre: string;
  email: string;
  personalEmail: string | null;
  personalEmailVerified: boolean;
  personalEmailVerifiedAt: string | null;
  rol: 'Alumno' | 'Docente' | 'Administrador' | 'Soporte';
  estado: 'Activo' | 'Suspendido' | 'Pendiente' | 'Eliminado';
  handle: string | null;
  avatarUrl: string | null;
}

export async function fetchMyProfile(userId: string): Promise<MyProfile | null> {
  const [{ data: base }, { data: profile }] = await Promise.all([
    db('identity').from('usuario_base')
      .select('id, nombre, institutional_email, rol, estado').eq('id', userId).maybeSingle(),
    Promise.all([
      db('identity').from('perfil_usuario')
        .select('handle, avatar_url').eq('user_id', userId).maybeSingle(),
      db('identity').from('correo_personal')
        .select('email, verificado, verificado_at').eq('user_id', userId).maybeSingle(),
    ]).then(([publicProfile, personalEmail]) => ({
      data: { ...(publicProfile.data ?? {}), personal: personalEmail.data ?? null },
    })),
  ]);

  if (!base) return null;
  return {
    id: base.id,
    nombre: base.nombre,
    email: base.institutional_email,
    personalEmail: profile?.personal?.email ?? null,
    personalEmailVerified: profile?.personal?.verificado === true,
    personalEmailVerifiedAt: profile?.personal?.verificado_at ?? null,
    rol: base.rol,
    estado: base.estado,
    handle: profile?.handle ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  };
}

export async function updateProfile(
  userId: string,
  updates: { nombre?: string; handle?: string; avatarUrl?: string },
): Promise<void> {
  const tasks: Promise<any>[] = [];

  if (updates.nombre !== undefined) {
    tasks.push(
      db('identity').from('usuario_base')
        .update({ nombre: updates.nombre })
        .eq('id', userId),
    );
  }

  const perfilFields: Record<string, any> = { user_id: userId, updated_at: new Date().toISOString() };
  if (updates.handle !== undefined) perfilFields.handle = updates.handle || null;
  if (updates.avatarUrl !== undefined) perfilFields.avatar_url = updates.avatarUrl;

  if (Object.keys(perfilFields).length > 2) {
    tasks.push(
      db('identity').from('perfil_usuario')
        .upsert(perfilFields, { onConflict: 'user_id' }),
    );
  }

  if (tasks.length === 0) return;

  const results = await Promise.all(tasks);
  for (const r of results) {
    if (r.error) throw new Error(r.error.message ?? 'Error al guardar el perfil');
  }
}

export async function uploadAvatar(file: File, userId: string): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
  const path = `${userId}/avatar.${ext}`;

  const { error } = await supabase.storage.from('avatars').upload(path, file, {
    upsert: true,
    cacheControl: '1',
  });
  if (error) throw new Error(error.message ?? 'No se pudo subir la imagen');

  // Intentar URL pública primero; fallback a URL firmada si el bucket es privado
  const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(path);
  if (publicData?.publicUrl) return `${publicData.publicUrl}?t=${Date.now()}`;

  const { data: signed } = await supabase.storage.from('avatars').createSignedUrl(path, 31536000); // 1 año
  if (signed?.signedUrl) return signed.signedUrl;
  throw new Error('No se pudo obtener URL del avatar.');
}
