import { supabase, db } from '../../shared/lib/supabase';
import { createClient } from '@supabase/supabase-js';
import { isInstitutionalEmail, institutionalDomains } from '../auth/model';
import type { Anuncio, CourseSummary } from './model';

// Cliente temporal para verificar correo institucional.
// persistSession: false evita sobreescribir la sesión del usuario principal.
const instSupabase = createClient(
  import.meta.env.VITE_SUPABASE_URL as string,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: 'unichat-inst-tmp',
    },
    global: { headers: { 'x-app': 'unichat-web' } },
  }
);


/**
 * Servicio del feature académico.
 * Lee anuncios reales de `ops.anuncio_institucional` y cursos del usuario
 * desde `academic.grupo_academico`. No hay datos de relleno inventados:
 * si la BD está vacía se muestra el estado vacío correspondiente.
 */

/** Paleta de gradientes para decorar anuncios reales sin imagen. */
const ANUNCIO_GRADIENTS: string[] = [
  'radial-gradient(circle at 30% 30%, #0ea5e9 0%, transparent 50%), radial-gradient(circle at 70% 60%, #ec4899 0%, transparent 60%), linear-gradient(135deg, #0b1320 0%, #1a0833 100%)',
  'radial-gradient(circle at 70% 30%, #a855f7 0%, transparent 50%), radial-gradient(circle at 20% 70%, #38bdf8 0%, transparent 55%), linear-gradient(135deg, #0a0a16 0%, #1a1240 100%)',
  'radial-gradient(circle at 50% 30%, #f59e0b 0%, transparent 45%), radial-gradient(circle at 80% 80%, #ef4444 0%, transparent 50%), linear-gradient(135deg, #110618 0%, #2a0a18 100%)',
  'radial-gradient(circle at 25% 25%, #10b981 0%, transparent 50%), radial-gradient(circle at 75% 75%, #6366f1 0%, transparent 50%), linear-gradient(135deg, #06121a 0%, #102640 100%)',
];

export async function listAnuncios(): Promise<Anuncio[]> {
  try {
    const { data, error } = await db('ops')
      .from('anuncio_institucional')
      .select('id, titulo, contenido, audiencia, fecha_inicio, created_at, imagen_url, activo')
      .eq('activo', true)
      .order('fecha_inicio', { ascending: false })
      .limit(8);

    if (error) throw error;
    if (!data || !data.length) return [];

    return (data as any[]).map((row) => ({
      id: row.id,
      titulo: row.titulo,
      contenido: row.contenido,
      audiencia: row.audiencia as 'Todos' | 'Alumno' | 'Docente',
      publishedAt: row.fecha_inicio ?? row.created_at,
      tag: (row.audiencia as string)?.toUpperCase() ?? 'TODOS',
      gradient: pickGradient(row.id),
      imageUrl: row.imagen_url || undefined,
    }));
  } catch {
    return [];
  }
}

const COURSE_COLORS = [
  '#ef4444', '#ec4899', '#a855f7', '#f59e0b',
  '#10b981', '#3b82f6', '#0ea5e9', '#6366f1',
];

function pickColor(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COURSE_COLORS[h % COURSE_COLORS.length];
}

export async function listCourses(): Promise<CourseSummary[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const [{ data: taught }, { data: memberships }] = await Promise.all([
    db('academic').from('curso').select('id,nombre,codigo,ciclo_id').eq('docente_id', user.id).eq('activo', true),
    db('academic').from('grupo_miembro').select('grupo_id').eq('usuario_id', user.id),
  ]);
  const groupIds = (memberships ?? []).map((m: any) => m.grupo_id);
  const { data: groups } = groupIds.length
    ? await db('academic').from('grupo_academico').select('id,curso_id').in('id', groupIds)
    : { data: [] };
  const studentCourseIds = [...new Set((groups ?? []).map((g: any) => g.curso_id).filter(Boolean))];
  const { data: enrolled } = studentCourseIds.length
    ? await db('academic').from('curso').select('id,nombre,codigo,ciclo_id').in('id', studentCourseIds).eq('activo', true)
    : { data: [] };

  const courseMap = new Map<string, any>();
  for (const course of [...(taught ?? []), ...(enrolled ?? [])] as any[]) courseMap.set(course.id, course);
  const courses = [...courseMap.values()];
  if (!courses.length) return [];

  const courseIds = courses.map((c) => c.id);
  const cicloIds = [...new Set(courses.map((c) => c.ciclo_id).filter(Boolean))];
  const [{ data: ciclos }, { data: convs }, { data: courseGroups }] = await Promise.all([
    cicloIds.length ? db('academic').from('ciclo').select('id,nombre,carrera_id').in('id', cicloIds) : Promise.resolve({ data: [] }),
    db('chat').from('conversacion').select('id,curso_id,chat_habilitado').in('curso_id', courseIds).is('grupo_id', null).is('canal_id', null).eq('tipo', 'grupal'),
    db('academic').from('grupo_academico').select('id,curso_id').in('curso_id', courseIds),
  ]);
  const carreraIds = [...new Set((ciclos ?? []).map((c: any) => c.carrera_id).filter(Boolean))];
  const { data: carreras } = carreraIds.length
    ? await db('academic').from('carrera').select('id,nombre').in('id', carreraIds)
    : { data: [] };
  const allGroupIds = (courseGroups ?? []).map((g: any) => g.id);
  const { data: members } = allGroupIds.length
    ? await db('academic').from('grupo_miembro').select('grupo_id').in('grupo_id', allGroupIds)
    : { data: [] };

  const cicloMap = new Map((ciclos ?? []).map((x: any) => [x.id, x]));
  const carreraMap = new Map((carreras ?? []).map((x: any) => [x.id, x]));
  const convMap = new Map((convs ?? []).map((x: any) => [x.curso_id, x]));
  const groupCourse = new Map((courseGroups ?? []).map((x: any) => [x.id, x.curso_id]));
  const memberCount = new Map<string, number>();
  for (const member of (members ?? []) as any[]) {
    const courseId = groupCourse.get(member.grupo_id) as string | undefined;
    if (courseId) memberCount.set(courseId, (memberCount.get(courseId) ?? 0) + 1);
  }

  return courses.map((course) => {
    const ciclo: any = cicloMap.get(course.ciclo_id);
    const carrera: any = ciclo ? carreraMap.get(ciclo.carrera_id) : null;
    const conv: any = convMap.get(course.id);
    return {
      id: course.id, cursoId: course.id, conversacionId: conv?.id,
      chatHabilitado: conv?.chat_habilitado === true,
      nombre: course.nombre, codigo: course.codigo ?? '—',
      carrera: carrera?.nombre ?? 'Sin carrera', ciclo: ciclo?.nombre ?? 'Sin ciclo',
      miembros: memberCount.get(course.id) ?? 0,
      iconText: course.nombre.slice(0, 2).toUpperCase(), colorHex: pickColor(course.id),
    } satisfies CourseSummary;
  });
}

export async function listCoursesLegacy(): Promise<CourseSummary[]> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    // 1. Grupos a los que pertenece el usuario
    const { data: memberships, error: e1 } = await db('academic')
      .from('grupo_miembro')
      .select('grupo_id')
      .eq('usuario_id', user.id);

    if (e1 || !memberships?.length) return [];

    const grupoIds: string[] = (memberships as any[]).map((m) => m.grupo_id);

    // 2. Datos de cada grupo
    const { data: grupos, error: e2 } = await db('academic')
      .from('grupo_academico')
      .select('id, nombre, curso_id')
      .in('id', grupoIds);

    if (e2 || !grupos?.length) return [];

    // 3. Cantidad de miembros por grupo
    const { data: allMembers } = await db('academic')
      .from('grupo_miembro' as any)
      .select('grupo_id')
      .in('grupo_id', grupoIds);

    const countMap: Record<string, number> = {};
    for (const m of (allMembers ?? []) as any[]) {
      countMap[m.grupo_id] = (countMap[m.grupo_id] ?? 0) + 1;
    }

    // 4. Cursos asociados
    const cursoIds = [...new Set((grupos as any[]).map((g) => g.curso_id).filter(Boolean))];
    const { data: cursos } = cursoIds.length
      ? await db('academic').from('curso').select('id, nombre, codigo, ciclo_id').in('id', cursoIds)
      : { data: [] };

    // 5. Ciclos
    const cicloIds = [...new Set((cursos ?? []).map((c: any) => c.ciclo_id).filter(Boolean))];
    const { data: ciclos } = cicloIds.length
      ? await db('academic').from('ciclo').select('id, nombre, carrera_id').in('id', cicloIds)
      : { data: [] };

    // 6. Carreras
    const carreraIds = [...new Set((ciclos ?? []).map((c: any) => c.carrera_id).filter(Boolean))];
    const { data: carreras } = carreraIds.length
      ? await db('academic').from('carrera').select('id, nombre').in('id', carreraIds)
      : { data: [] };

    // Lookups
    const cursoMap: Record<string, any> = Object.fromEntries((cursos ?? []).map((c: any) => [c.id, c]));
    const cicloMap: Record<string, any> = Object.fromEntries((ciclos ?? []).map((c: any) => [c.id, c]));
    const carreraMap: Record<string, any> = Object.fromEntries((carreras ?? []).map((c: any) => [c.id, c]));

    // 7. Conversación de chat para cada grupo
    const { data: convs } = await db('chat')
      .from('conversacion')
      .select('id, grupo_id')
      .in('grupo_id', grupoIds);

    const convByGrupo: Record<string, string> = {};
    for (const conv of (convs ?? []) as any[]) {
      if (conv.grupo_id) convByGrupo[conv.grupo_id] = conv.id;
    }

    // 8. Último mensaje y no leídos por conversación (best-effort)
    let lastMsgByConv: Record<string, string> = {};
    let unreadByConv: Record<string, number> = {};
    try {
      const convIds = Object.values(convByGrupo).filter(Boolean);
      if (convIds.length) {
        const [{ data: recentMsgs }, { data: lecturas }, { data: unreadMsgs }] = await Promise.all([
          db('chat').from('mensaje')
            .select('conversacion_id, created_at')
            .in('conversacion_id', convIds)
            .is('eliminado_at', null)
            .order('created_at', { ascending: false })
            .limit(convIds.length * 5),
          db('chat').from('mensaje_lectura')
            .select('mensaje_id')
            .eq('usuario_id', user.id),
          db('chat').from('mensaje')
            .select('id, conversacion_id')
            .in('conversacion_id', convIds)
            .is('eliminado_at', null)
            .neq('remitente_id', user.id),
        ]);

        for (const msg of (recentMsgs ?? []) as any[]) {
          if (!lastMsgByConv[msg.conversacion_id]) {
            lastMsgByConv[msg.conversacion_id] = msg.created_at;
          }
        }

        const leidasSet = new Set(((lecturas ?? []) as any[]).map((l: any) => l.mensaje_id));
        for (const msg of (unreadMsgs ?? []) as any[]) {
          if (!leidasSet.has(msg.id)) {
            unreadByConv[msg.conversacion_id] = (unreadByConv[msg.conversacion_id] ?? 0) + 1;
          }
        }
      }
    } catch { /* best-effort — no rompe el listado de cursos */ }

    return (grupos as any[]).map((g) => {
      const curso   = cursoMap[g.curso_id]         ?? null;
      const ciclo   = curso ? cicloMap[curso.ciclo_id]     : null;
      const carrera = ciclo ? carreraMap[ciclo.carrera_id] : null;
      const nombre  = curso?.nombre ?? g.nombre;
      const convId  = convByGrupo[g.id];
      return {
        id:             g.id,
        cursoId:        g.curso_id ?? null,
        conversacionId: convId,
        chatHabilitado: true,
        nombre,
        codigo:         curso?.codigo ?? '—',
        carrera:        carrera?.nombre ?? 'Sin carrera',
        ciclo:          ciclo?.nombre ?? 'Sin ciclo',
        miembros:       countMap[g.id] ?? 0,
        iconText:       nombre.slice(0, 2).toUpperCase(),
        colorHex:       pickColor(g.id),
        unread:         convId ? (unreadByConv[convId] || undefined) : undefined,
        lastMessageAt:  convId ? lastMsgByConv[convId] : undefined,
      } satisfies CourseSummary;
    });
  } catch {
    return [];
  }
}

/**
 * Asegura que cada grupo académico tenga una conversación de chat y que el
 * usuario esté registrado como miembro.
 * Debe llamarse FUERA de listCourses como efecto separado (CQS).
 */
export async function ensureGroupConversations(
  courses: CourseSummary[],
  userId: string,
): Promise<Record<string, string>> {
  const convByGroup: Record<string, string> = Object.fromEntries(
    courses
      .filter((c): c is CourseSummary & { conversacionId: string } => Boolean(c.conversacionId))
      .map((c) => [c.id, c.conversacionId]),
  );

  try {
    const grupoIds = courses.map((c) => c.id);

    const sinConversacion = courses.filter((c) => !c.conversacionId);
    if (sinConversacion.length) {
      await db('chat')
        .from('conversacion')
        .insert(sinConversacion.map((c) => ({
          titulo: c.nombre,
          tipo: 'grupal',
          grupo_id: c.id,
          curso_id: c.cursoId ?? null,
        })))
        .select('id, grupo_id');
    }

    const { data: convs } = grupoIds.length
      ? await db('chat')
          .from('conversacion')
          .select('id, grupo_id')
          .in('grupo_id', grupoIds)
      : { data: [] };

    for (const conv of (convs ?? []) as any[]) {
      if (conv.grupo_id && conv.id) convByGroup[conv.grupo_id] = conv.id;
    }

    const convIds = Object.values(convByGroup).filter(Boolean);
    if (convIds.length) {
      await db('chat')
        .from('conversacion_miembro')
        .upsert(
          convIds.map((convId) => ({ conversacion_id: convId, usuario_id: userId })),
          { onConflict: 'conversacion_id,usuario_id', ignoreDuplicates: true },
        );
    }
  } catch { /* best-effort */ }

  return convByGroup;
}

function pickGradient(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ANUNCIO_GRADIENTS[h % ANUNCIO_GRADIENTS.length];
}

// ===================== Email gate =====================

const KEY_VERIFIED = 'unichat.inst_email_verified'; // ⚠️ SOLO caché — NUNCA fuente de autoridad
const KEY_EMAIL    = 'unichat.inst_email';

/**
 * ⚠️  NO USAR como fuente de verdad para decisiones de seguridad.
 * La autoridad real es identity.perfil_usuario.institutional_email_verified
 * leída por SessionProvider y expuesta como `institutionalVerified`.
 * Esta función es SOLO para inicialización de UI antes de que cargue la BD.
 */
export function isInstitutionalVerified(): boolean {
  try { return localStorage.getItem(KEY_VERIFIED) === '1'; } catch { return false; }
}

export function getInstitutionalEmail(): string | null {
  try { return localStorage.getItem(KEY_EMAIL); } catch { return null; }
}

export function clearInstitutionalEmail() {
  try {
    localStorage.removeItem(KEY_VERIFIED);
    localStorage.removeItem(KEY_EMAIL);
  } catch { /* noop */ }
}

export async function requestInstitutionalOtp(email: string): Promise<void> {
  const clean = email.trim().toLowerCase();

  // CRÍTICO-1: Validar dominio institucional ANTES de invocar el OTP.
  // Sin esta guarda, signInWithOtp con shouldCreateUser:true crearía registros
  // fantasma en auth.users para cualquier email arbitrario.
  if (!isInstitutionalEmail(clean)) {
    const domains = institutionalDomains().join(', ');
    throw new Error(`Solo se aceptan correos institucionales (${domains || 'dominio no configurado'})`);
  }

  // Usa signInWithOtp para que Supabase envíe el código por su propio SMTP.
  // El cliente instSupabase tiene persistSession:false → no toca la sesión del usuario.
  // shouldCreateUser:true es necesario porque el correo institucional puede no tener
  // cuenta Supabase propia; el OTP actúa solo como prueba de titularidad del buzón.
  const { error } = await instSupabase.auth.signInWithOtp({
    email: clean,
    options: { shouldCreateUser: true },
  });
  if (error) throw new Error(error.message ?? 'No se pudo enviar el código');
  try { localStorage.setItem(KEY_EMAIL, clean); } catch { /* noop */ }
}

export async function verifyInstitutionalOtp(code: string): Promise<{ ok: boolean; reason?: string }> {
  const email = getInstitutionalEmail();
  if (!email) return { ok: false, reason: 'Solicita un código primero' };

  const { error } = await instSupabase.auth.verifyOtp({
    email,
    token: code.trim(),
    type: 'email',
  });
  if (error) return { ok: false, reason: error.message };

  // ⚠️  localStorage es SOLO caché de UI — la autoridad real está en la BD
  // (identity.perfil_usuario.institutional_email_verified).
  // SessionProvider.loadProfile() la lee y la expone como `institutionalVerified`.
  // useInstitutionalGate() usa `dbVerified` (de SessionProvider) como fuente definitiva.
  try { localStorage.setItem(KEY_VERIFIED, '1'); } catch { /* noop */ }

  // Persistir verificación en BD (fuente de verdad server-side).
  // Intentar PRIMERO con la sesión principal del usuario.
  // Si no hay sesión activa (ej: EmailGate antes del login académico completo),
  // intentar con la sesión del cliente institucional como fallback.
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await db('identity')
        .from('perfil_usuario')
        .update({ institutional_email_verified: true })
        .eq('user_id', user.id);
    } else {
      // Fallback: la sesión institucional temporal puede tener el user
      const { data: { user: instUser } } = await instSupabase.auth.getUser();
      if (instUser) {
        await db('identity')
          .from('perfil_usuario')
          .update({ institutional_email_verified: true })
          .eq('user_id', instUser.id);
      }
    }
  } catch { /* best-effort — SessionProvider recargará en la siguiente visibilidad */ }

  return { ok: true };
}

export type PersonalEmailErrorCode =
  | 'UNAUTHORIZED' | 'INVALID_EMAIL' | 'ACADEMIC_EMAIL_NOT_CONFIRMED'
  | 'PERSONAL_EMAIL_EQUALS_ACADEMIC' | 'PERSONAL_EMAIL_ALREADY_IN_USE'
  | 'TOO_MANY_REQUESTS' | 'RESEND_NOT_AVAILABLE' | 'INVALID_CODE'
  | 'CODE_EXPIRED' | 'CODE_ALREADY_USED' | 'TOO_MANY_ATTEMPTS'
  | 'EMAIL_SEND_FAILED' | 'INTERNAL_ERROR';

export interface PersonalEmailStatus {
  email: string;
  verified: boolean;
  verifiedAt: string | null;
  updatedAt: string;
}

interface PersonalEmailFunctionResponse {
  ok: boolean;
  retryAfter?: number;
  status?: PersonalEmailStatus | null;
  error?: { code: PersonalEmailErrorCode; message: string };
}

export class PersonalEmailVerificationError extends Error {
  readonly code: PersonalEmailErrorCode;

  constructor(code: PersonalEmailErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'PersonalEmailVerificationError';
  }
}

async function invokePersonalEmail(body: Record<string, string>): Promise<PersonalEmailFunctionResponse> {
  const { data, error } = await supabase.functions.invoke<PersonalEmailFunctionResponse>('personal-email-otp', { body });
  if (data?.error) throw new PersonalEmailVerificationError(data.error.code, data.error.message);
  if (error) {
    const message = await getFunctionErrorMessage(error, 'No se pudo completar la operación.');
    throw new PersonalEmailVerificationError('INTERNAL_ERROR', message);
  }
  if (!data?.ok) throw new PersonalEmailVerificationError('INTERNAL_ERROR', 'No se pudo completar la operación.');
  return data;
}

export async function getPersonalEmailStatus(): Promise<PersonalEmailStatus | null> {
  const data = await invokePersonalEmail({ action: 'status' });
  return data.status ?? null;
}

export async function requestPersonalEmailVerification(email: string): Promise<number> {
  const clean = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw new Error('Ingresa un correo personal valido.');
  }
  if (isInstitutionalEmail(clean)) {
    throw new Error('Ingresa un correo personal, distinto al correo institucional.');
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('No se encontro tu sesion. Vuelve a iniciar sesion.');
  }

  const data = await invokePersonalEmail({ action: 'request', email: clean });
  return data.retryAfter ?? 60;
}

export const changePersonalEmail = requestPersonalEmailVerification;

export async function verifyPersonalEmailCode(code: string): Promise<PersonalEmailStatus> {
  if (!/^\d{6}$/.test(code.trim())) {
    throw new PersonalEmailVerificationError('INVALID_CODE', 'El código debe tener seis dígitos.');
  }
  await invokePersonalEmail({ action: 'verify', code: code.trim() });
  const status = await getPersonalEmailStatus();
  if (!status?.verified) {
    throw new PersonalEmailVerificationError('INTERNAL_ERROR', 'No se pudo confirmar el estado del correo.');
  }
  return status;
}

async function getFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const maybeError = error as { message?: string; context?: unknown };
  const context = maybeError?.context;
  if (context instanceof Response) {
    try {
      const payload = await context.clone().json() as {
        error?: string | { message?: string };
        message?: string;
      };
      if (typeof payload.error === 'object' && payload.error?.message) return payload.error.message;
      if (typeof payload.error === 'string') return payload.error;
      return payload.message ?? maybeError.message ?? fallback;
    } catch {
      try {
        const text = await context.clone().text();
        const cleanText = text.trim();
        if (cleanText) return parseErrorText(cleanText) ?? cleanText;
      } catch { /* noop */ }
    }
  }
  return maybeError?.message ?? fallback;
}

function parseErrorText(text: string): string | null {
  try {
    const payload = JSON.parse(text) as { error?: unknown; message?: unknown };
    if (typeof payload.error === 'string') return payload.error;
    if (payload.error && typeof payload.error === 'object' && 'message' in payload.error) {
      const message = (payload.error as { message?: unknown }).message;
      if (typeof message === 'string') return message;
    }
    if (typeof payload.message === 'string') return payload.message;
  } catch {
    return null;
  }
  return null;
}
