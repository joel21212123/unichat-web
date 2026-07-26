import { supabase, db } from '../../../shared/lib/supabase';
import type {
  AdminUser, CarreraAdmin, CicloAdmin, CursoAdmin, GrupoAdmin, GrupoMiembro,
  AnuncioAdmin, SolicitudAdmin, AuditEventAdmin, DashboardMetrics, ReportRow, CanalVozAdmin,
  TicketAdmin, TicketEstado, TicketCategoria,
} from '../types';

// Schema-aware helper

// Wraps a promise with a timeout so admin calls never hang indefinitely
function withTimeout<T>(p: Promise<T>, ms = 4000, fallback: T): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function adminErrorMessage(message?: string, code?: string): string {
  if (code === '23503') {
    return 'No se puede eliminar porque tiene elementos relacionados. Elimina o reasigna primero sus dependencias.';
  }
  if (message?.includes('violates foreign key constraint')) {
    return 'No se puede eliminar porque tiene elementos relacionados. Elimina o reasigna primero sus dependencias.';
  }
  return message ?? 'La operación no se pudo completar';
}

function throwIfSupabaseError(error: { message?: string; code?: string } | null | undefined): void {
  if (error) throw new Error(adminErrorMessage(error.message, error.code));
}

function startOfDayIso(date: string): string {
  return new Date(`${date}T00:00:00.000`).toISOString();
}

function nextDayIso(date: string): string {
  const d = new Date(`${date}T00:00:00.000`);
  d.setDate(d.getDate() + 1);
  return d.toISOString();
}

function localDateKey(timestamp: string): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeAuditAction(action: string): string {
  return action === 'INSERT' ? 'CREATE' : action;
}

async function archiveAcademicEntity(entidad: 'carrera' | 'ciclo' | 'curso' | 'grupo', id: string): Promise<void> {
  const { data, error } = await supabase.rpc('rpc_admin_archivar_academico' as any, {
    p_entidad: entidad,
    p_id: id,
  } as any);
  if (error) throw new Error(error.message);
  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) throw new Error(result?.error ?? 'No se pudo eliminar el registro');
}

// ============================================================
// DASHBOARD
// ============================================================

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const empty = { count: null };
  const [u, g, m, sol] = await withTimeout(
    Promise.all([
      db('identity').from('usuario_base').select('id', { count: 'exact', head: true }).eq('estado', 'Activo'),
      db('academic').from('grupo_academico').select('id', { count: 'exact', head: true }),
      db('chat').from('mensaje').select('id', { count: 'exact', head: true })
        .gte('created_at', new Date(Date.now() - 86_400_000).toISOString()),
      db('security').from('solicitud_eliminacion').select('usuario_id', { count: 'exact', head: true }).eq('estado', 'Pendiente'),
    ]),
    8000,
    [empty, empty, empty, empty],
  );
  return {
    totalUsuarios: u.count ?? 0,
    totalGrupos: g.count ?? 0,
    mensajes24h: m.count ?? 0,
    solicitudesPendientes: sol.count ?? 0,
  };
}

export async function getLatestDeletionRequests(limit = 3) {
  const { data } = await db('security').from('solicitud_eliminacion')
    .select('usuario_id, estado, solicitado_at, motivo')
    .order('solicitado_at', { ascending: false })
    .limit(limit);

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  // Fetch user info from identity schema separately (cross-schema join not supported by PostgREST)
  const ids = rows.map((r) => r.usuario_id);
  const { data: usuarios } = await db('identity').from('usuario_base')
    .select('id, nombre, rol').in('id', ids);
  const userMap: Record<string, any> = {};
  for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u;

  return rows.map((r) => ({
    usuario_id: r.usuario_id,
    estado: r.estado,
    solicitado_at: r.solicitado_at,
    motivo: r.motivo,
    identity_usuario_base: userMap[r.usuario_id]
      ? { nombre: userMap[r.usuario_id].nombre, rol: userMap[r.usuario_id].rol }
      : null,
  }));
}

export async function getLatestDocenteMessages(limit = 3) {
  // CRÍTICO-4: PostgREST no soporta joins cross-schema.
  // `mensaje` está en `chat` y el perfil en `identity` → dos queries + merge en JS.
  const { data: msgs } = await db('chat').from('mensaje')
    .select('id, metadata_json, created_at, conversacion_id, remitente_id')
    .eq('tipo', 'texto')
    .is('eliminado_at', null)
    .order('created_at', { ascending: false })
    .limit(limit * 10);

  if (!msgs?.length) return [];

  const remitenteIds = [...new Set((msgs as any[]).map((m) => m.remitente_id).filter(Boolean))];
  const { data: perfiles } = await db('identity').from('perfil_usuario')
    .select('user_id, rol')
    .in('user_id', remitenteIds);

  const { data: bases } = await db('identity').from('usuario_base')
    .select('id, nombre')
    .in('id', remitenteIds);

  const rolMap: Record<string, string>    = Object.fromEntries(((perfiles ?? []) as any[]).map((p) => [p.user_id, p.rol]));
  const nombreMap: Record<string, string> = Object.fromEntries(((bases    ?? []) as any[]).map((b) => [b.id,      b.nombre]));

  return (msgs as any[])
    .filter((m) => rolMap[m.remitente_id] === 'Docente')
    .slice(0, limit)
    .map((m) => ({
      ...m,
      remitente: { nombre: nombreMap[m.remitente_id] ?? 'Docente', rol: 'Docente' },
    }));
}

export async function getDashboardAlerts(): Promise<string[]> {
  const alerts: string[] = [];
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const empty = { count: null };
  const [r1, r2] = await withTimeout(
    Promise.all([
      db('security').from('solicitud_eliminacion')
        .select('usuario_id', { count: 'exact', head: true })
        .eq('estado', 'Pendiente')
        .lt('solicitado_at', sevenDaysAgo),
      db('identity').from('usuario_base')
        .select('id', { count: 'exact', head: true })
        .eq('estado', 'Suspendido'),
    ]),
    4000,
    [empty, empty],
  );
  if ((r1.count ?? 0) > 0) alerts.push(`${r1.count} solicitudes de eliminación pendientes por más de 7 días`);
  if ((r2.count ?? 0) > 0) alerts.push(`${r2.count} usuarios con estado Suspendido requieren revisión`);
  return alerts;
}

// ============================================================
// USUARIOS
// ============================================================

export const USERS_PAGE_SIZE = 25;

export interface PagedUsers {
  users: AdminUser[];
  total: number;
}

export async function getAllUsers(page = 0): Promise<PagedUsers> {
  const from = page * USERS_PAGE_SIZE;
  const to   = from + USERS_PAGE_SIZE - 1;
  const { data, count } = await db('identity').from('usuario_base')
    .select('id, institutional_email, nombre, rol, estado, email_verified_at, phone_number, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);
  return { users: (data ?? []) as AdminUser[], total: count ?? 0 };
}

export async function searchUsers(
  term: string,
  rol?: string,
  estado?: string,
  page = 0,
): Promise<PagedUsers> {
  const from = page * USERS_PAGE_SIZE;
  const to   = from + USERS_PAGE_SIZE - 1;
  let q = db('identity').from('usuario_base')
    .select('id, institutional_email, nombre, rol, estado, email_verified_at, phone_number, created_at', { count: 'exact' });
  // CRÍTICO-7: Sanitizar term antes de interpolarlo en el filtro PostgREST.
  // Los caracteres ()%, tienen semántica especial en la cadena .or() y permitirían
  // inyectar condiciones arbitrarias si se pasaran sin escapar.
  if (term) {
    const safe = term.replace(/[(),%]/g, '');
    if (safe) q = q.or(`nombre.ilike.%${safe}%,institutional_email.ilike.%${safe}%`);
  }
  if (rol && rol !== 'Todos')  q = q.eq('rol', rol);
  if (estado && estado !== 'Todos') q = q.eq('estado', estado);
  const { data, count } = await q.order('created_at', { ascending: false }).range(from, to);
  return { users: (data ?? []) as AdminUser[], total: count ?? 0 };
}

export async function updateUserRole(userId: string, rol: string) {
  const { error: e1 } = await db('identity').from('usuario_base').update({ rol }).eq('id', userId);
  if (e1) throw new Error(e1.message ?? 'Error al actualizar el rol');

  // Upsert (no update) — el row de perfil_usuario puede no existir todavía
  const nivel_admin = rol === 'Administrador' ? 'universitario' : null;
  const { error: e2 } = await db('identity').from('perfil_usuario')
    .upsert({ user_id: userId, nivel_admin, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (e2) throw new Error(e2.message ?? 'Error al actualizar nivel_admin');
}

export async function resetUserPassword(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth`,
  });
}

export async function requestAdminPasswordChange(targetEmail: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo: `${window.location.origin}/auth/recover`,
  });
  if (error) throw new Error(error.message ?? 'No se pudo enviar la solicitud');
}

export async function updateUserStatus(userId: string, estado: string) {
  return db('identity').from('usuario_base').update({ estado }).eq('id', userId);
}

export async function deleteUser(userId: string): Promise<{ nombre: string }> {
  const { data, error } = await supabase.rpc(
    'eliminar_usuario_definitivo' as any,
    { target_user_id: userId } as any,
  );
  if (error) throw new Error(`RPC error: ${error.message}`);
  const result = data as { ok: boolean; error?: string; nombre?: string } | null;
  if (!result) throw new Error('La función no devolvió resultado. Verifica que existe en la base de datos.');
  if (!result.ok) throw new Error(result.error ?? 'No se pudo eliminar el usuario');
  return { nombre: result.nombre ?? '' };
}

export async function getUserStats() {
  // PERF-1: contar server-side con head:true en lugar de traer todas las filas a JS.
  const base = () => db('identity').from('usuario_base').select('*', { count: 'exact', head: true });
  const [total, activos, suspendidos, docentes, alumnos, verificados] = await Promise.all([
    base(),
    base().eq('estado', 'Activo'),
    base().eq('estado', 'Suspendido'),
    base().eq('rol', 'Docente'),
    base().eq('rol', 'Alumno'),
    base().not('email_verified_at', 'is', null),
  ]);
  return {
    total:       total.count       ?? 0,
    activos:     activos.count     ?? 0,
    suspendidos: suspendidos.count ?? 0,
    docentes:    docentes.count    ?? 0,
    alumnos:     alumnos.count     ?? 0,
    verificados: verificados.count ?? 0,
  };
}

// ============================================================
// CATÁLOGO ACADÉMICO — CARRERAS
// ============================================================

export async function getCarreras(): Promise<CarreraAdmin[]> {
  const { data } = await db('academic').from('carrera').select('*').eq('activa', true).order('nombre');
  return (data ?? []) as CarreraAdmin[];
}

export async function createCarrera(carrera: Omit<CarreraAdmin, 'id' | 'created_at'>) {
  const { data, error } = await db('academic').from('carrera').insert(carrera).select().single();
  throwIfSupabaseError(error);
  return { data, error: null };
}

export async function updateCarrera(id: string, updates: Partial<CarreraAdmin>) {
  const { data, error } = await db('academic').from('carrera')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó la carrera. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function deleteCarrera(id: string) {
  await archiveAcademicEntity('carrera', id);
}

// ============================================================
// CICLOS
// ============================================================

export async function getCiclos(): Promise<CicloAdmin[]> {
  const { data } = await db('academic').from('ciclo')
    .select('*, carrera:carrera_id(nombre)')
    .eq('activo', true)
    .order('anio', { ascending: false });
  return ((data ?? []) as any[]).map((c) => ({ ...c, carrera_nombre: c.carrera?.nombre ?? 'Sin carrera' }));
}

export async function createCiclo(ciclo: Omit<CicloAdmin, 'id' | 'carrera_nombre'>) {
  const { carrera_nombre: _n, ...rest } = ciclo as any;
  const { data, error } = await db('academic').from('ciclo').insert(rest).select().single();
  throwIfSupabaseError(error);
  return { data, error: null };
}

export async function updateCiclo(id: string, updates: Partial<CicloAdmin>) {
  const { carrera_nombre: _n, ...rest } = updates as any;
  const { data, error } = await db('academic').from('ciclo').update(rest).eq('id', id).select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó el ciclo. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function deleteCiclo(id: string) {
  await archiveAcademicEntity('ciclo', id);
}

// ============================================================
// CURSOS
// ============================================================

export async function getCursos(): Promise<CursoAdmin[]> {
  const { data } = await db('academic').from('curso')
    .select('*, carrera:carrera_id(nombre), ciclo:ciclo_id(nombre)')
    .eq('activo', true)
    .order('nombre');

  const cursos = ((data ?? []) as any[]).map((c) => ({
    ...c,
    carrera_nombre: c.carrera?.nombre ?? '',
    ciclo_nombre: c.ciclo?.nombre ?? '',
    docente_nombre: 'Sin asignar',
    chat_habilitado: false,
  }));

  const cursoIds = cursos.map((c) => c.id);
  if (cursoIds.length) {
    const { data: chats } = await db('chat').from('conversacion')
      .select('curso_id,chat_habilitado').in('curso_id', cursoIds)
      .is('grupo_id', null).is('canal_id', null).eq('tipo', 'grupal');
    const chatMap = new Map((chats ?? []).map((chat: any) => [chat.curso_id, chat.chat_habilitado]));
    for (const c of cursos) c.chat_habilitado = chatMap.get(c.id) === true;
  }

  // Fetch docente nombres from identity schema separately
  const docenteIds = [...new Set(cursos.filter((c) => c.docente_id).map((c) => c.docente_id))];
  if (docenteIds.length > 0) {
    const { data: docentes } = await db('identity').from('usuario_base')
      .select('id, nombre')
      .in('id', docenteIds);
    const docenteMap: Record<string, string> = {};
    for (const d of (docentes ?? []) as any[]) docenteMap[d.id] = d.nombre;
    for (const c of cursos) if (c.docente_id) c.docente_nombre = docenteMap[c.docente_id] ?? 'Sin asignar';
  }

  return cursos;
}

export async function createCurso(curso: Omit<CursoAdmin, 'id' | 'carrera_nombre' | 'ciclo_nombre' | 'docente_nombre' | 'fecha_creacion'>) {
  const { carrera_nombre: _a, ciclo_nombre: _b, docente_nombre: _c, ...rest } = curso as any;
  const { data, error } = await db('academic').from('curso').insert(rest).select().single();
  throwIfSupabaseError(error);
  return { data, error: null };
}

export async function updateCurso(id: string, updates: Partial<CursoAdmin>) {
  const { carrera_nombre: _a, ciclo_nombre: _b, docente_nombre: _c, fecha_creacion: _d, chat_habilitado: _e, ...rest } = updates as any;
  const { data, error } = await db('academic').from('curso').update(rest).eq('id', id).select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó el curso. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function deleteCurso(id: string) {
  await archiveAcademicEntity('curso', id);
}

export async function setCursoChatHabilitado(cursoId: string, habilitado: boolean) {
  const { data, error } = await db('chat').from('conversacion')
    .update({ chat_habilitado: habilitado })
    .eq('curso_id', cursoId).is('grupo_id', null).is('canal_id', null).eq('tipo', 'grupal')
    .select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('Asigna un docente para crear el chat del curso.');
}

// ============================================================
// GRUPOS ACADÉMICOS
// ============================================================

export async function getGrupos(): Promise<GrupoAdmin[]> {
  const { data } = await db('academic').from('grupo_academico')
    .select('*, curso:curso_id(nombre)')
    .eq('activo', true)
    .order('nombre');
  const grupos = ((data ?? []) as any[]).map((g) => ({
    ...g, curso_nombre: g.curso?.nombre ?? '', docente_nombre: 'Sin asignar',
  }));

  // Fetch docente nombres from identity schema separately
  const docenteIds = [...new Set(grupos.filter((g) => g.docente_id).map((g) => g.docente_id))];
  if (docenteIds.length > 0) {
    const { data: docentes } = await db('identity').from('usuario_base')
      .select('id, nombre')
      .in('id', docenteIds);
    const docenteMap: Record<string, string> = {};
    for (const d of (docentes ?? []) as any[]) docenteMap[d.id] = d.nombre;
    for (const g of grupos) if (g.docente_id) g.docente_nombre = docenteMap[g.docente_id] ?? 'Sin asignar';
  }

  // PERF-2: una sola query para todos los grupos en lugar de N queries independientes.
  const grupoIds = grupos.map((g) => g.id);
  const { data: allMembers } = grupoIds.length
    ? await db('academic').from('grupo_miembro').select('grupo_id').in('grupo_id', grupoIds)
    : { data: [] };
  const countMap: Record<string, number> = {};
  for (const m of (allMembers ?? []) as any[]) {
    countMap[m.grupo_id] = (countMap[m.grupo_id] ?? 0) + 1;
  }
  return grupos.map((g) => ({ ...g, cantidad_miembros: countMap[g.id] ?? 0 }));
}

export async function createGrupo(grupo: { nombre: string; curso_id: string; docente_id?: string | null }) {
  const { data, error } = await db('academic').from('grupo_academico').insert(grupo).select().single();
  throwIfSupabaseError(error);
  if (!data) throw new Error('No se pudo crear el grupo');
  // La conversación y su mensaje inicial se crean atómicamente mediante
  // trg_grupo_crea_conversacion en la misma transacción del INSERT.
  return { data, error: null };
}

export async function updateGrupo(id: string, updates: { nombre?: string; docente_id?: string | null }) {
  const { data, error } = await db('academic').from('grupo_academico').update(updates).eq('id', id).select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó el grupo. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function deleteGrupo(id: string) {
  await archiveAcademicEntity('grupo', id);
}

export async function getGrupoMembers(grupoId: string): Promise<GrupoMiembro[]> {
  const { data } = await db('academic').from('grupo_miembro')
    .select('usuario_id, rol_en_grupo')
    .eq('grupo_id', grupoId);
  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  const ids = rows.map((m) => m.usuario_id);
  const { data: usuarios } = await db('identity').from('usuario_base')
    .select('id, nombre, institutional_email, rol')
    .in('id', ids);
  const userMap: Record<string, any> = {};
  for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u;

  return rows.map((m) => ({
    usuario_id: m.usuario_id,
    nombre: userMap[m.usuario_id]?.nombre ?? '',
    institutional_email: userMap[m.usuario_id]?.institutional_email ?? '',
    rol: userMap[m.usuario_id]?.rol ?? '',
    rol_en_grupo: m.rol_en_grupo,
  }));
}

export async function addGrupoMember(grupoId: string, usuarioId: string, rol = 'Alumno') {
  const { data, error } = await db('academic').from('grupo_miembro')
    .upsert({ grupo_id: grupoId, usuario_id: usuarioId, rol_en_grupo: rol });
  throwIfSupabaseError(error);
  return { data, error: null };
}

export async function removeGrupoMember(grupoId: string, usuarioId: string) {
  const { data, error } = await db('academic').from('grupo_miembro')
    .delete()
    .eq('grupo_id', grupoId)
    .eq('usuario_id', usuarioId)
    .select('usuario_id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se eliminó el miembro. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function getAvailableUsers(grupoId: string): Promise<AdminUser[]> {
  // Get current members to exclude
  const { data: members } = await db('academic').from('grupo_miembro')
    .select('usuario_id').eq('grupo_id', grupoId);
  const memberIds = ((members ?? []) as any[]).map((m) => m.usuario_id);

  let q = db('identity').from('usuario_base')
    .select('id, nombre, institutional_email, rol, estado, email_verified_at, phone_number, created_at')
    .eq('estado', 'Activo');
  // PERF-3: un solo filtro NOT IN en vez de N filtros .neq() encadenados.
  if (memberIds.length > 0) {
    q = q.not('id', 'in', `(${memberIds.join(',')})`);
  }
  const { data } = await q.order('nombre').limit(100);
  return (data ?? []) as AdminUser[];
}

// ============================================================
// CANALES DE VOZ
// ============================================================

export async function getVoiceChannels(): Promise<CanalVozAdmin[]> {
  const { data } = await db('chat').from('canal')
    .select('id, nombre, espacio_id, activo, tipo, posicion')
    .eq('tipo', 'voz')
    .eq('activo', true)
    .order('posicion');

  const canales = (data ?? []) as any[];
  if (canales.length === 0) return [];

  // Fetch espacio names from chat schema
  const espacioIds = [...new Set(canales.filter((c) => c.espacio_id).map((c) => c.espacio_id))];
  let espacioMap: Record<string, any> = {};
  if (espacioIds.length > 0) {
    const { data: espacios } = await db('chat').from('espacio')
      .select('id, nombre, curso_id, tipo').in('id', espacioIds);
    for (const e of (espacios ?? []) as any[]) espacioMap[e.id] = e;

    // Fetch curso names from academic schema
    const cursoIds = [...new Set(Object.values(espacioMap).filter((e: any) => e.curso_id).map((e: any) => e.curso_id))];
    if (cursoIds.length > 0) {
      const { data: cursos } = await db('academic').from('curso')
        .select('id, nombre').in('id', cursoIds);
      const cursoMap: Record<string, string> = {};
      for (const c of (cursos ?? []) as any[]) cursoMap[c.id] = c.nombre;
      for (const e of Object.values(espacioMap) as any[]) e.curso_nombre = cursoMap[e.curso_id] ?? '';
    }
  }

  return canales
    .filter((c) => espacioMap[c.espacio_id]?.tipo === 'academico' && espacioMap[c.espacio_id]?.curso_id)
    .map((c) => ({
    id: c.id, nombre: c.nombre, espacio_id: c.espacio_id,
    espacio_nombre: espacioMap[c.espacio_id]?.nombre ?? '',
    curso_nombre: espacioMap[c.espacio_id]?.curso_nombre ?? '',
    activo: c.activo, tipo: c.tipo, posicion: c.posicion,
    }));
}

export async function updateChannelStatus(id: string, activo: boolean) {
  const { data, error } = await db('chat').from('canal').update({ activo }).eq('id', id).select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó el canal. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function createVoiceChannel(data: {
  espacio_id: string; nombre: string; descripcion?: string; posicion?: number;
}) {
  const { data: row, error } = await db('chat').from('canal').insert({
    espacio_id: data.espacio_id,
    nombre: data.nombre,
    descripcion: data.descripcion ?? null,
    tipo: 'voz',
    solo_lectura: false,
    activo: true,
    posicion: data.posicion ?? 10,
  }).select().single();
  throwIfSupabaseError(error);
  return { data: row, error: null };
}

export async function updateVoiceChannel(id: string, updates: { nombre?: string; descripcion?: string; activo?: boolean }) {
  const { data, error } = await db('chat').from('canal').update(updates).eq('id', id).select('id');
  throwIfSupabaseError(error);
  if (!data?.length) throw new Error('No se actualizó el canal. Verifica tus permisos o recarga la lista.');
  return { data, error: null };
}

export async function deleteVoiceChannel(id: string) {
  const { data, error } = await supabase.rpc('rpc_admin_archivar_canal_voz' as any, {
    p_canal_id: id,
  } as any);
  if (error) throw new Error(error.message);
  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) throw new Error(result?.error ?? 'No se pudo eliminar el canal');
}

export async function getEspacios(): Promise<Array<{ id: string; nombre: string; curso_id: string | null }>> {
  const { data } = await db('chat')
    .from('espacio')
    .select('id, nombre, curso_id')
    .eq('activo', true)
    .eq('tipo', 'academico')
    .not('curso_id', 'is', null)
    .order('nombre');
  return (data ?? []) as any[];
}

export async function getVoiceChannelUsers(canalId: string) {
  const { data } = await db('chat').from('sala_voz_participante')
    .select('usuario_id, muted, deafened, joined_at')
    .eq('canal_id', canalId);

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.usuario_id);
  const { data: usuarios } = await db('identity').from('usuario_base')
    .select('id, nombre').in('id', ids);
  const userMap: Record<string, string> = {};
  for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u.nombre;

  return rows.map((r) => ({
    ...r,
    usuario: { nombre: userMap[r.usuario_id] ?? 'Usuario' },
  }));
}

// ============================================================
// ANUNCIOS INSTITUCIONALES
// ============================================================

export async function getAnuncios(): Promise<AnuncioAdmin[]> {
  const { data } = await db('ops').from('anuncio_institucional')
    .select('*')
    .order('prioridad', { ascending: false })
    .order('created_at', { ascending: false });

  const anuncios = (data ?? []) as any[];

  // Fetch creator names from identity schema separately
  const creadorIds = [...new Set(anuncios.filter((a) => a.creado_por).map((a) => a.creado_por))];
  if (creadorIds.length > 0) {
    const { data: usuarios } = await db('identity').from('usuario_base')
      .select('id, nombre').in('id', creadorIds);
    const userMap: Record<string, string> = {};
    for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u.nombre;
    return anuncios.map((a) => ({ ...a, nombre_creador: userMap[a.creado_por] ?? 'Sistema' }));
  }

  return anuncios.map((a) => ({ ...a, nombre_creador: 'Sistema' }));
}

export async function createAnuncio(anuncio: Omit<AnuncioAdmin, 'id' | 'created_at' | 'updated_at' | 'nombre_creador'>) {
  const { nombre_creador: _n, ...rest } = anuncio as any;
  return db('ops').from('anuncio_institucional').insert(rest).select().single();
}

export async function updateAnuncio(id: string, updates: Partial<AnuncioAdmin>) {
  const { nombre_creador: _n, ...rest } = updates as any;
  return db('ops').from('anuncio_institucional').update(rest).eq('id', id);
}

export async function deleteAnuncio(id: string) {
  return db('ops').from('anuncio_institucional').delete().eq('id', id);
}

export async function toggleAnuncio(id: string, activo: boolean) {
  return db('ops').from('anuncio_institucional').update({ activo }).eq('id', id);
}

// ============================================================
// SOLICITUDES DE ELIMINACIÓN
// ============================================================

export async function getSolicitudes(): Promise<SolicitudAdmin[]> {
  const { data } = await db('security').from('solicitud_eliminacion')
    .select('usuario_id, estado, solicitado_at, aprobado_at, motivo, aprobado_por')
    .order('solicitado_at', { ascending: false });

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  // Fetch user info from identity schema separately
  const ids = rows.map((r) => r.usuario_id);
  const { data: usuarios } = await db('identity').from('usuario_base')
    .select('id, nombre, institutional_email, rol').in('id', ids);
  const userMap: Record<string, any> = {};
  for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u;

  return rows.map((r) => ({
    usuario_id: r.usuario_id,
    nombre_usuario: userMap[r.usuario_id]?.nombre ?? 'Desconocido',
    email: userMap[r.usuario_id]?.institutional_email ?? '',
    rol: userMap[r.usuario_id]?.rol ?? '',
    motivo: r.motivo,
    estado: r.estado,
    solicitado_at: r.solicitado_at,
    aprobado_at: r.aprobado_at,
    aprobado_por: r.aprobado_por,
  }));
}

export async function approveSolicitud(usuarioId: string, aprobadoPorId: string) {
  // CRÍTICO-5: Eliminar PRIMERO, luego marcar como aprobada.
  // Si se invierte, otro proceso podría leer estado='Aprobada' y volver a invocar
  // deleteUser antes de que la primera llamada termine (TOCTOU).
  await deleteUser(usuarioId);
  return db('security').from('solicitud_eliminacion').update({
    estado: 'Aprobada', aprobado_at: new Date().toISOString(), aprobado_por: aprobadoPorId,
  }).eq('usuario_id', usuarioId);
}

export async function rejectSolicitud(usuarioId: string) {
  return db('security').from('solicitud_eliminacion').update({ estado: 'Rechazada' }).eq('usuario_id', usuarioId);
}

// ============================================================
// AUDITORÍA
// ============================================================

export async function getAuditEvents(opts: {
  desde: string; hasta: string; accion?: string; busqueda?: string; limit?: number;
}): Promise<AuditEventAdmin[]> {
  const from = startOfDayIso(opts.desde);
  const until = nextDayIso(opts.hasta);
  let q = db('security').from('auditoria')
    .select('id, created_at, actor_id, accion, entidad, entidad_id, detalle_json')
    .gte('created_at', from)
    .lt('created_at', until)
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 500);

  if (opts.accion && opts.accion !== 'Todas') {
    q = opts.accion === 'CREATE'
      ? q.in('accion', ['CREATE', 'INSERT'])
      : q.eq('accion', opts.accion);
  }
  const { data, error } = await q;
  throwIfSupabaseError(error);
  const rows = (data ?? []) as any[];

  // Fetch actor names from identity schema separately
  const actorIds = [...new Set(rows.filter((r) => r.actor_id).map((r) => r.actor_id))];
  const actorMap: Record<string, string> = {};
  if (actorIds.length > 0) {
    const { data: actores } = await db('identity').from('usuario_base')
      .select('id, nombre').in('id', actorIds);
    for (const a of (actores ?? []) as any[]) actorMap[a.id] = a.nombre;
  }

  return rows.map((e) => ({
    id: e.id, created_at: e.created_at,
    actor_nombre: actorMap[e.actor_id] ?? 'Sistema',
    accion: normalizeAuditAction(e.accion), entidad: e.entidad, entidad_id: e.entidad_id, detalle_json: e.detalle_json ?? {},
  }));
}

export async function getAuditStats(desde: string, hasta: string) {
  const { data, error } = await db('security').from('auditoria')
    .select('accion')
    .gte('created_at', startOfDayIso(desde))
    .lt('created_at', nextDayIso(hasta));
  throwIfSupabaseError(error);
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as any[]) {
    const action = normalizeAuditAction(row.accion);
    counts[action] = (counts[action] ?? 0) + 1;
  }
  return counts;
}

// ============================================================
// REPORTES
// ============================================================

export async function getReportData(desde: string, hasta: string): Promise<ReportRow[]> {
  const from = startOfDayIso(desde);
  const until = nextDayIso(hasta);
  const fetchCreatedAt = async (schema: string, table: string): Promise<Array<{ created_at: string }>> => {
    const pageSize = 1000;
    const rows: Array<{ created_at: string }> = [];
    for (let fromIndex = 0; ; fromIndex += pageSize) {
      const { data, error } = await db(schema).from(table)
        .select('created_at')
        .gte('created_at', from)
        .lt('created_at', until)
        .order('created_at', { ascending: true })
        .range(fromIndex, fromIndex + pageSize - 1);
      throwIfSupabaseError(error);
      rows.push(...((data ?? []) as Array<{ created_at: string }>));
      if (!data || data.length < pageSize) break;
    }
    return rows;
  };

  const [usuarios, grupos, mensajes, anuncios] = await Promise.all([
    fetchCreatedAt('identity', 'usuario_base'),
    fetchCreatedAt('academic', 'grupo_academico'),
    fetchCreatedAt('chat', 'mensaje'),
    fetchCreatedAt('ops', 'anuncio_institucional'),
  ]);

  const aggregate = (rows: any[], cat: string, desc: string): ReportRow[] => {
    const byDate: Record<string, number> = {};
    for (const r of rows) {
      const d = r.created_at ? localDateKey(r.created_at) : '';
      if (d) byDate[d] = (byDate[d] ?? 0) + 1;
    }
    return Object.entries(byDate).map(([fecha, valor]) => ({ fecha, categoria: cat, descriptor: desc, valor }));
  };

  return [
    ...aggregate(usuarios, 'Usuarios', 'Usuarios nuevos'),
    ...aggregate(grupos, 'Grupos', 'Grupos creados'),
    ...aggregate(mensajes, 'Mensajes', 'Mensajes enviados'),
    ...aggregate(anuncios, 'Anuncios', 'Anuncios publicados'),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ============================================================
// TICKETS DE SOPORTE
// ============================================================

// ── helper para enriquecer tickets con datos de usuario (reutilizado por soporteService) ──
export async function enrichTickets(tickets: any[]): Promise<TicketAdmin[]> {
  if (!tickets.length) return [];
  const ids = [...new Set(tickets.filter((t) => t.usuario_id).map((t) => t.usuario_id))];
  const userMap: Record<string, any> = {};
  if (ids.length) {
    const { data: usuarios } = await db('identity').from('usuario_base')
      .select('id, nombre, institutional_email, rol').in('id', ids);
    for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u;
  }
  return tickets.map((t) => ({
    ...t,
    nombre_usuario: userMap[t.usuario_id]?.nombre ?? 'Usuario desconocido',
    email_usuario:  userMap[t.usuario_id]?.institutional_email ?? '',
    rol_usuario:    userMap[t.usuario_id]?.rol ?? '',
  }));
}

// Solicitudes derivadas por Soporte al Admin Universitario (suspensión/reactivación/eliminación)
export async function getSolicitudesDerivadas(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('derivado_admin_uni', true)
    .eq('accion_ejecutada', false)
    .order('derivado_admin_uni_at', { ascending: false });
  return enrichTickets((data ?? []) as any[]);
}

export async function resolverSolicitudDerivada(ticketId: string, decision: 'aprobar' | 'rechazar') {
  const { data, error } = await supabase.rpc('admin_uni_resolver_derivada' as any, {
    p_ticket_id: ticketId, p_decision: decision,
  } as any);
  if (error) throw new Error(error.message);
  if (!(data as any)?.ok) throw new Error((data as any)?.error ?? 'No se pudo resolver la solicitud');
  return data;
}

export async function resolverEliminacionDerivada(ticketId: string, decision: 'aprobar' | 'rechazar') {
  const { data, error } = await supabase.rpc('admin_uni_resolver_eliminacion' as any, {
    p_ticket_id: ticketId, p_decision: decision,
  } as any);
  if (error) throw new Error(error.message);
  if (!(data as any)?.ok) throw new Error((data as any)?.error ?? 'No se pudo resolver la solicitud');
  return data;
}

// Tickets de soporte general (excluyendo solicitudes de cuenta)
export async function getTickets(filtroEstado?: TicketEstado | 'todos'): Promise<TicketAdmin[]> {
  let q = db('ops').from('ticket_soporte')
    .select('*')
    .is('tipo_solicitud', null)           // solo soporte general
    .order('created_at', { ascending: false });

  if (filtroEstado && filtroEstado !== 'todos') {
    q = q.eq('estado', filtroEstado);
  }
  const { data } = await q;
  return enrichTickets((data ?? []) as any[]);
}

// Solicitudes de cuenta dirigidas al Admin Universitario
export async function getSolicitudesUni(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .not('tipo_solicitud', 'is', null)
    .eq('nivel', 'uni')
    .order('created_at', { ascending: false });
  return enrichTickets((data ?? []) as any[]);
}

// Solicitudes escaladas al Super Admin
export async function getSolicitudesSuper(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .not('tipo_solicitud', 'is', null)
    .eq('nivel', 'super')
    .order('created_at', { ascending: false });
  return enrichTickets((data ?? []) as any[]);
}

// Marcar como leído (solo si está abierto)
export async function marcarTicketLeido(id: string) {
  return db('ops').from('ticket_soporte')
    .update({ estado: 'leido', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', 'abierto');
}

// Admin Uni aprueba → escalada al Super Admin
export async function aprobarSolicitudUni(ticketId: string) {
  const { data: orig } = await db('ops').from('ticket_soporte')
    .select('*').eq('id', ticketId).single();
  const t = orig as any;
  if (!t) throw new Error('Ticket no encontrado');
  const now = new Date().toISOString();

  await db('ops').from('ticket_soporte')
    .update({ estado: 'en_curso', updated_at: now })
    .eq('id', ticketId);

  await db('ops').from('ticket_soporte').insert({
    usuario_id:     t.usuario_id,
    asunto:         `[Escalado] ${t.asunto}`,
    descripcion:    t.descripcion,
    categoria:      t.categoria,
    prioridad:      'alta',
    estado:         'abierto',
    tipo_solicitud: t.tipo_solicitud,
    nivel:          'super',
    ticket_padre_id: ticketId,
    accion_ejecutada: false,
  });
}

// Admin Uni rechaza
export async function rechazarSolicitudUni(ticketId: string, motivo: string) {
  const now = new Date().toISOString();
  return db('ops').from('ticket_soporte').update({
    estado: 'cerrado',
    respuesta_admin: motivo || 'Solicitud rechazada por el administrador universitario.',
    resuelto_at: now,
    updated_at: now,
  }).eq('id', ticketId);
}

// Super Admin aprueba → ejecuta acción automáticamente
export async function aprobarSolicitudSuper(ticketId: string) {
  const { data: orig } = await db('ops').from('ticket_soporte')
    .select('*').eq('id', ticketId).single();
  const t = orig as any;
  if (!t) throw new Error('Ticket no encontrado');
  const now = new Date().toISOString();

  const mensajes: Record<string, string> = {
    eliminacion:  'Tu solicitud de eliminación de cuenta fue aprobada. Tu cuenta ha sido eliminada definitivamente del sistema.',
    suspension:   'Tu solicitud de suspensión de cuenta fue aprobada. Tu cuenta ha quedado suspendida. No podrás iniciar sesión hasta que sea reactivada.',
    reactivacion: 'Tu solicitud de reactivación de cuenta fue aprobada. Tu cuenta está activa nuevamente y puedes iniciar sesión.',
  };
  const autoMsg = mensajes[t.tipo_solicitud as string] ?? 'Tu solicitud fue procesada correctamente.';

  // Ejecutar la acción según tipo
  if (t.tipo_solicitud === 'eliminacion') {
    const { data: res, error: rpcErr } = await supabase.rpc('eliminar_usuario_definitivo' as any, { target_user_id: t.usuario_id } as any);
    if (rpcErr) throw new Error(rpcErr.message);
    if (!(res as any)?.ok) throw new Error((res as any)?.error ?? 'Error al eliminar usuario');
  } else if (t.tipo_solicitud === 'suspension') {
    const { error: rpcErr } = await supabase.rpc('suspender_usuario' as any, { target_user_id: t.usuario_id } as any);
    if (rpcErr) throw new Error(rpcErr.message);
  } else if (t.tipo_solicitud === 'reactivacion') {
    const { error: rpcErr } = await supabase.rpc('reactivar_usuario' as any, { target_user_id: t.usuario_id } as any);
    if (rpcErr) throw new Error(rpcErr.message);
  }

  // Marcar ticket super como resuelto
  await db('ops').from('ticket_soporte').update({
    estado: 'resuelto', accion_ejecutada: true, resuelto_at: now, updated_at: now,
    respuesta_admin: `Acción ejecutada: ${autoMsg}`,
  }).eq('id', ticketId);

  // Cerrar ticket original (padre) con respuesta al usuario
  if (t.ticket_padre_id) {
    await db('ops').from('ticket_soporte').update({
      estado: 'resuelto', resuelto_at: now, updated_at: now,
      respuesta_admin: autoMsg,
    }).eq('id', t.ticket_padre_id);
  }
}

// Super Admin rechaza solicitud escalada
export async function rechazarSolicitudSuper(ticketId: string, motivo: string) {
  const { data: orig } = await db('ops').from('ticket_soporte')
    .select('ticket_padre_id').eq('id', ticketId).single();
  const t = orig as any;
  const now = new Date().toISOString();
  const msg = motivo || 'Tu solicitud no fue aprobada por el administrador.';

  await db('ops').from('ticket_soporte').update({
    estado: 'cerrado', resuelto_at: now, updated_at: now,
    respuesta_admin: `Rechazado: ${msg}`,
  }).eq('id', ticketId);

  if (t?.ticket_padre_id) {
    await db('ops').from('ticket_soporte').update({
      estado: 'cerrado', resuelto_at: now, updated_at: now,
      respuesta_admin: msg,
    }).eq('id', t.ticket_padre_id);
  }
}

// Usuario crea ticket de solicitud de cuenta
export async function crearTicketSolicitud(
  usuarioId: string,
  tipo: import('../types').TipoSolicitud, // eslint-disable-line @typescript-eslint/no-explicit-any
  motivo: string,
) {
  const asuntos: Record<string, string> = {
    eliminacion:  'Solicitud de eliminación de cuenta',
    suspension:   'Solicitud de suspensión de cuenta',
    reactivacion: 'Solicitud de reactivación de cuenta',
  };
  return db('ops').from('ticket_soporte').insert({
    usuario_id:     usuarioId,
    asunto:         asuntos[tipo],
    descripcion:    motivo,
    categoria:      'administrativo',
    prioridad:      'media',
    estado:         'abierto',
    tipo_solicitud: tipo,
    nivel:          'uni',
    accion_ejecutada: false,
  });
}

// Usuario ve sus propios tickets de solicitud de cuenta
export async function getMisTickets(usuarioId: string): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('usuario_id', usuarioId)
    .eq('nivel', 'uni')
    .order('created_at', { ascending: false });
  return (data ?? []) as any[];
}

// Usuario crea ticket de soporte general
export async function crearTicketSoporte(
  usuarioId: string,
  asunto: string,
  descripcion: string,
  categoria: TicketCategoria,
): Promise<void> {
  const { error } = await db('ops').from('ticket_soporte').insert({
    usuario_id:  usuarioId,
    asunto:      asunto.trim(),
    descripcion: descripcion.trim() || null,
    categoria,
    prioridad:   'media',
    estado:      'abierto',
  });
  if (error) throw new Error(error.message);
}

// Usuario ve sus propios tickets de soporte general
export async function getMisTicketsSoporte(usuarioId: string): Promise<TicketAdmin[]> {
  const { data, error } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('usuario_id', usuarioId)
    .is('tipo_solicitud', null)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as TicketAdmin[];
}

export async function updateTicketEstado(id: string, estado: TicketEstado) {
  const updates: Record<string, unknown> = { estado, updated_at: new Date().toISOString() };
  if (estado === 'resuelto' || estado === 'cerrado') {
    updates.resuelto_at = new Date().toISOString();
  }
  return db('ops').from('ticket_soporte').update(updates).eq('id', id);
}

export async function updateTicketRespuesta(id: string, respuesta_admin: string) {
  return db('ops').from('ticket_soporte').update({
    respuesta_admin,
    estado: 'en_curso',
    updated_at: new Date().toISOString(),
  }).eq('id', id);
}

// ============================================================
// MEDIA UPLOAD (Supabase Storage)
// ============================================================

export async function uploadAnuncioMedia(file: File): Promise<{ url: string; tipo: 'imagen' | 'video' } | null> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const tipo: 'imagen' | 'video' = file.type.startsWith('video/') ? 'video' : 'imagen';
  const path = `anuncios/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('anuncios-media').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) return null;
  const { data: { publicUrl } } = supabase.storage.from('anuncios-media').getPublicUrl(path);
  return { url: publicUrl, tipo };
}

export async function getTicketStats(): Promise<Record<string, number>> {
  const { data } = await db('ops').from('ticket_soporte').select('estado');
  const counts: Record<string, number> = { abierto: 0, en_curso: 0, resuelto: 0, cerrado: 0 };
  for (const row of (data ?? []) as any[]) {
    counts[row.estado] = (counts[row.estado] ?? 0) + 1;
  }
  return counts;
}
