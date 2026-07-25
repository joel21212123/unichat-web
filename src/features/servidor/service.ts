import { supabase, db } from '../../shared/lib/supabase';

// ── Tipos ──────────────────────────────────────────────────────────────────────

export interface Espacio {
  id: string;
  nombre: string;
  descripcion: string | null;
  iconoTexto: string;
  colorHex: string;
  tipo: string;
  privacidad: 'abierto' | 'privado';
  creadoPor: string | null;
  miRol: 'propietario' | 'admin' | 'moderador' | 'miembro' | null;
  cursoNombre: string | null;
}

export interface Canal {
  id: string;
  nombre: string;
  tipo: 'texto' | 'voz';
  descripcion: string | null;
  posicion: number;
}

export interface VozParticipante {
  canalId: string;
  usuarioId: string;
  nombre: string;
  avatarUrl: string | null;
  muted: boolean;
  joinedAt: string | null;
}

export interface EspacioMiembro {
  usuarioId: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
  rol: 'propietario' | 'admin' | 'moderador' | 'miembro';
  joinedAt: string | null;
}

export interface InvitacionEspacio {
  id: string;
  codigo: string;
  creadoPor: string;
  usosMaximos: number | null;
  usosActuales: number;
  expiraEn: string | null;
  activo: boolean;
  createdAt: string;
}

export interface EspacioPreview {
  espacioId: string;
  nombre: string;
  descripcion: string | null;
  iconoTexto: string;
  colorHex: string;
  tipo: string;
  propietarioNombre: string;
  propietarioId: string;
  miembroCount: number;
}

// ── Servicios ──────────────────────────────────────────────────────────────────

/** Lista los espacios (servidores) a los que pertenece el usuario. */
export async function listMisEspacios(): Promise<Espacio[]> {
  const { data, error } = await supabase.rpc('rpc_mis_espacios');
  if (error) throw new Error(error.message);
  return ((data as any[]) ?? []).map((r) => ({
    id:          r.id,
    nombre:      r.nombre,
    descripcion: r.descripcion ?? null,
    iconoTexto:  r.icono_texto ?? r.nombre.slice(0, 2).toUpperCase(),
    colorHex:    r.color_hex ?? '#6c8ef5',
    tipo:        r.tipo,
    privacidad:  r.privacidad ?? 'abierto',
    creadoPor:   r.creado_por ?? null,
    miRol:       r.mi_rol ?? null,
    cursoNombre: r.curso_nombre ?? null,
  }));
}

/** Lista todos los canales activos de un espacio, ordenados por posición. */
export async function listCanalesEspacio(espacioId: string): Promise<Canal[]> {
  const { data, error } = await supabase
    .schema('chat')
    .from('canal')
    .select('id, nombre, tipo, descripcion, posicion')
    .eq('espacio_id', espacioId)
    .eq('activo', true)
    .order('posicion');
  if (error) throw new Error(error.message);
  return ((data as any[]) ?? []).map((r) => ({
    id:          r.id,
    nombre:      r.nombre,
    tipo:        r.tipo as 'texto' | 'voz',
    descripcion: r.descripcion ?? null,
    posicion:    r.posicion,
  }));
}

/** Obtiene (o crea si no existe) la conversación ligada a un canal de texto.
 *  Además inscribe al usuario como miembro de la conversación. */
export async function getOrCreateCanalConversacion(canalId: string): Promise<string> {
  const { data, error } = await supabase.rpc('rpc_get_canal_conversacion', {
    p_canal_id: canalId,
  });

  if (error) throw new Error(error.message);
  const row = ((data as any[]) ?? [])[0];
  if (!row?.conversacion_id) throw new Error('No se pudo preparar el canal de texto');
  return row.conversacion_id as string;
}

/** Crea un nuevo canal dentro de un espacio. */
export async function createCanal(
  espacioId: string,
  nombre: string,
  tipo: 'texto' | 'voz',
  descripcion?: string,
): Promise<string> {
  const safeNombre = nombre.trim();
  if (!safeNombre) throw new Error('El nombre del canal es obligatorio');

  const { data, error } = await supabase.rpc('rpc_crear_canal', {
    p_espacio_id:  espacioId,
    p_nombre:      safeNombre,
    p_tipo:        tipo,
    p_descripcion: descripcion?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const row = ((data as any[]) ?? [])[0];
  if (!row?.id) throw new Error('No se pudo crear el canal');
  return row.id as string;
}

/** Obtiene información básica de un espacio por su ID. */
export async function getEspacio(espacioId: string): Promise<Espacio | null> {
  const { data, error } = await supabase.rpc('rpc_get_espacio_detalle', {
    p_espacio_id: espacioId,
  });
  if (error || !data?.length) return null;
  const r = (data as any[])[0];
  if (!r) return null;
  return {
    id:          r.id,
    nombre:      r.nombre,
    descripcion: r.descripcion ?? null,
    iconoTexto:  r.icono_texto ?? r.nombre.slice(0, 2).toUpperCase(),
    colorHex:    r.color_hex ?? '#6c8ef5',
    tipo:        r.tipo,
    privacidad:  r.privacidad ?? 'abierto',
    creadoPor:   r.creado_por ?? null,
    miRol:       r.mi_rol ?? null,
    cursoNombre: null,
  };
}

/** Lista los miembros permanentes de un servidor con su perfil visible. */
export async function listEspacioMiembros(espacioId: string): Promise<EspacioMiembro[]> {
  const { data: memberships, error } = await db('chat')
    .from('espacio_miembro')
    .select('usuario_id, rol, joined_at')
    .eq('espacio_id', espacioId)
    .order('joined_at', { ascending: true });
  if (error) throw new Error(error.message);
  if (!memberships?.length) return [];

  const ids = [...new Set((memberships as Array<{ usuario_id: string }>).map((row) => row.usuario_id))];
  const [{ data: users }, { data: profiles }] = await Promise.all([
    db('identity').from('usuario_base').select('id, nombre').in('id', ids),
    db('identity').from('perfil_usuario').select('user_id, handle, avatar_url').in('user_id', ids),
  ]);
  const userById = new Map<string, { id: string; nombre: string }>(
    (users ?? []).map((row: { id: string; nombre: string }) => [row.id, row]),
  );
  const profileById = new Map<string, { user_id: string; handle: string | null; avatar_url: string | null }>(
    (profiles ?? []).map((row: { user_id: string; handle: string | null; avatar_url: string | null }) => [row.user_id, row]),
  );

  return (memberships as Array<{ usuario_id: string; rol: EspacioMiembro['rol']; joined_at: string | null }>).map((row) => {
    const user = userById.get(row.usuario_id);
    const profile = profileById.get(row.usuario_id);
    return {
      usuarioId: row.usuario_id,
      nombre: user?.nombre ?? profile?.handle ?? 'Usuario',
      handle: profile?.handle ?? null,
      avatarUrl: profile?.avatar_url ?? null,
      rol: row.rol,
      joinedAt: row.joined_at,
    };
  });
}

export interface UpdateEspacioInput {
  nombre: string;
  descripcion?: string | null;
  iconoTexto?: string | null;
  colorHex?: string | null;
  privacidad: 'abierto' | 'privado';
}

export async function updateEspacio(espacioId: string, input: UpdateEspacioInput): Promise<Espacio> {
  const safeNombre = input.nombre.trim();
  if (safeNombre.length < 2) throw new Error('El nombre del servidor debe tener al menos 2 caracteres');

  const { data, error } = await supabase.rpc('rpc_update_espacio_admin', {
    p_espacio_id: espacioId,
    p_nombre: safeNombre,
    p_descripcion: input.descripcion?.trim() || null,
    p_icono_texto: input.iconoTexto?.trim() || null,
    p_color_hex: input.colorHex ?? null,
    p_privacidad: input.privacidad,
  });
  if (error) throw new Error(error.message);

  const row = ((data as any[]) ?? [])[0];
  if (!row?.id) throw new Error('No se pudo actualizar el servidor');

  return {
    id:          row.id,
    nombre:      row.nombre,
    descripcion: row.descripcion ?? null,
    iconoTexto:  row.icono_texto ?? row.nombre.slice(0, 2).toUpperCase(),
    colorHex:    row.color_hex ?? '#6c8ef5',
    tipo:        row.tipo,
    privacidad:  row.privacidad ?? 'abierto',
    creadoPor:   row.creado_por ?? null,
    miRol:       row.mi_rol ?? null,
    cursoNombre: null,
  };
}

export async function archiveEspacio(espacioId: string): Promise<void> {
  const { data, error } = await supabase.rpc('rpc_archivar_espacio_admin', {
    p_espacio_id: espacioId,
  });
  if (error) throw new Error(error.message);

  const row = ((data as any[]) ?? [])[0];
  if (!row?.ok) throw new Error('No se pudo eliminar el servidor');
}

/** Participantes activos en canales de voz de un espacio. */
export async function listVozParticipantesEspacio(espacioId: string): Promise<VozParticipante[]> {
  const { data: canales, error: canalesError } = await db('chat')
    .from('canal')
    .select('id')
    .eq('espacio_id', espacioId)
    .eq('tipo', 'voz')
    .eq('activo', true);

  if (canalesError || !canales?.length) return [];

  const canalIds = ((canales as any[]) ?? []).map((c) => c.id).filter(Boolean);
  if (!canalIds.length) return [];

  const { data: rows, error } = await db('chat')
    .from('sala_voz_participante')
    .select('canal_id, usuario_id, muted, deafened, joined_at')
    .in('canal_id', canalIds)
    .order('joined_at', { ascending: true });

  if (error || !rows?.length) return [];

  const participantes = (rows as any[]).filter((r) => r.usuario_id);
  const userIds = [...new Set(participantes.map((r) => r.usuario_id as string))];

  const usuarioMap: Record<string, { nombre: string }> = {};
  const perfilMap: Record<string, { avatarUrl: string | null; handle: string | null }> = {};

  if (userIds.length) {
    const { data: usuarios } = await db('identity')
      .from('usuario_base')
      .select('id, nombre')
      .in('id', userIds);

    for (const u of (usuarios ?? []) as any[]) {
      usuarioMap[u.id] = { nombre: u.nombre ?? 'Usuario' };
    }

    const { data: perfiles } = await db('identity')
      .from('perfil_usuario')
      .select('user_id, avatar_url, handle')
      .in('user_id', userIds);

    for (const p of (perfiles ?? []) as any[]) {
      perfilMap[p.user_id] = {
        avatarUrl: p.avatar_url ?? null,
        handle: p.handle ?? null,
      };
    }
  }

  return participantes.map((r) => {
    const userId = r.usuario_id as string;
    const perfil = perfilMap[userId];
    return {
      canalId:   r.canal_id,
      usuarioId: userId,
      nombre:    usuarioMap[userId]?.nombre ?? perfil?.handle ?? 'Usuario',
      avatarUrl: perfil?.avatarUrl ?? null,
      muted:     r.muted ?? false,
      joinedAt:  r.joined_at ?? null,
    };
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// Servidores personales + Invitaciones
// ══════════════════════════════════════════════════════════════════════════════

/** Crea un nuevo espacio (servidor) personal y retorna su ID. */
export async function createEspacio(
  nombre: string,
  descripcion?: string,
  iconoTexto?: string,
  colorHex?: string,
  tipo: 'academico' | 'libre' = 'libre',
  privacidad: 'privado' | 'abierto' = 'abierto',
): Promise<string> {
  const safeNombre = nombre.trim();
  if (!safeNombre) throw new Error('El nombre del servidor es obligatorio');

  const { data, error } = await supabase.rpc('rpc_crear_espacio', {
    p_nombre: safeNombre,
    p_descripcion: descripcion?.trim() || null,
    p_icono_texto: iconoTexto?.trim() || null,
    p_color_hex: colorHex ?? null,
    p_tipo: tipo,
    p_privacidad: privacidad,
  });
  if (error) throw new Error(error.message);
  const row = ((data as any[]) ?? [])[0];
  if (!row?.espacio_id) throw new Error('No se pudo crear el servidor');
  return row.espacio_id as string;
}

/** Obtiene el preview de un servidor via código de invitación. */
export async function getInvitacionEspacio(code: string): Promise<EspacioPreview | null> {
  const codigo = code.trim();
  if (!codigo) return null;

  const { data, error } = await supabase.rpc('rpc_get_invitacion_espacio', {
    p_codigo: codigo,
  });
  if (error || !data?.length) return null;
  const r = (data as any[])[0];
  return {
    espacioId:          r.out_espacio_id,
    nombre:             r.out_espacio_nombre,
    descripcion:        r.out_espacio_descripcion ?? null,
    iconoTexto:         r.out_icono_texto,
    colorHex:           r.out_color_hex,
    tipo:               r.out_tipo,
    propietarioNombre:  r.out_propietario_nombre,
    propietarioId:      r.out_propietario_id,
    miembroCount:       Number(r.out_miembro_count ?? 0),
  };
}

/** Se une a un espacio via código de invitación. Retorna el espacio_id. */
export async function unirseEspacio(code: string): Promise<string> {
  const codigo = code.trim();
  if (!codigo) throw new Error('Código de invitación requerido');

  const { data, error } = await supabase.rpc('rpc_unirse_espacio', {
    p_codigo: codigo,
  });
  if (error) throw new Error(error.message);
  const row = ((data as any[]) ?? [])[0];
  if (!row?.out_espacio_id) throw new Error('No se pudo unir al servidor');
  return row.out_espacio_id as string;
}

/** Crea una invitación para un espacio. */
export async function createInvitacionEspacio(
  espacioId: string,
  usosMaximos?: number,
  expiraEn?: string,
): Promise<{ id: string; codigo: string }> {
  if (usosMaximos != null && (!Number.isInteger(usosMaximos) || usosMaximos < 1)) {
    throw new Error('El límite de usos debe ser un número mayor a cero');
  }

  const { data, error } = await supabase.rpc('rpc_crear_invitacion_espacio', {
    p_espacio_id: espacioId,
    p_usos_maximos: usosMaximos ?? null,
    p_expira_en: expiraEn ?? null,
  });
  if (error) throw new Error(error.message);
  const row = ((data as any[]) ?? [])[0];
  const id = row?.inv_id ?? row?.id;
  const codigo = row?.inv_codigo ?? row?.codigo;
  if (!id || !codigo) throw new Error('No se pudo crear la invitación');
  return { id, codigo };
}

/** Lista todas las invitaciones de un espacio. */
export async function listInvitacionesEspacio(espacioId: string): Promise<InvitacionEspacio[]> {
  const { data, error } = await supabase.rpc('rpc_list_invitaciones_espacio', {
    p_espacio_id: espacioId,
  });
  if (error) throw new Error(error.message);
  return ((data as any[]) ?? []).map((r) => ({
    id:          r.id,
    codigo:      r.codigo,
    creadoPor:   r.creado_por,
    usosMaximos: r.usos_maximos ?? null,
    usosActuales: r.usos_actuales ?? 0,
    expiraEn:    r.expira_en ?? null,
    activo:      r.activo ?? true,
    createdAt:   r.created_at,
  }));
}

/** Actualiza una invitación (toggle activo, cambiar límites). */
export async function updateInvitacionEspacio(
  inviteId: string,
  patch: { activo?: boolean; usos_maximos?: number | null; expira_en?: string | null },
): Promise<void> {
  const { error } = await db('chat')
    .from('invitacion_espacio')
    .update(patch)
    .eq('id', inviteId);
  if (error) throw new Error(error.message);
}

/** Elimina una invitación. */
export async function deleteInvitacionEspacio(inviteId: string): Promise<void> {
  const { error } = await db('chat')
    .from('invitacion_espacio')
    .delete()
    .eq('id', inviteId);
  if (error) throw new Error(error.message);
}

/** Construye la URL completa de invitación a un servidor. */
export function buildServerInviteUrl(code: string): string {
  return `${window.location.origin}/app/join-server/${encodeURIComponent(code)}`;
}
