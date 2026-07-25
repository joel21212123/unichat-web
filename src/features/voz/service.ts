import { supabase, db } from '../../shared/lib/supabase';


export interface CanalVoz {
  id: string;
  nombre: string;
  descripcion: string | null;
  espacioNombre: string | null;
  cursoNombre: string | null;
  participantes: number;
}

/**
 * Lista únicamente los canales de voz de cursos activos asignados al usuario:
 * como docente directo del curso o como estudiante miembro de un grupo.
 */
export async function listVozChannels(): Promise<CanalVoz[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const [{ data: taught, error: taughtError }, { data: memberships, error: membershipsError }] = await Promise.all([
    db('academic')
      .from('curso')
      .select('id')
      .eq('docente_id', user.id)
      .eq('activo', true),
    db('academic')
      .from('grupo_miembro')
      .select('grupo_id')
      .eq('usuario_id', user.id),
  ]);
  if (taughtError || membershipsError) return [];

  const groupIds = (memberships ?? []).map((row: any) => row.grupo_id).filter(Boolean);
  const { data: groups, error: groupsError } = groupIds.length
    ? await db('academic')
        .from('grupo_academico')
        .select('curso_id')
        .in('id', groupIds)
    : { data: [], error: null };
  if (groupsError) return [];

  const candidateCourseIds = [...new Set([
    ...(taught ?? []).map((row: any) => row.id),
    ...(groups ?? []).map((row: any) => row.curso_id),
  ].filter(Boolean))] as string[];
  if (!candidateCourseIds.length) return [];

  // Confirmar que el curso siga activo antes de mostrar sus canales.
  const { data: courses, error: coursesError } = await db('academic')
    .from('curso')
    .select('id, nombre')
    .in('id', candidateCourseIds)
    .eq('activo', true);
  if (coursesError || !courses?.length) return [];

  const courseMap: Record<string, string> = {};
  for (const course of courses as any[]) courseMap[course.id] = course.nombre;
  const assignedCourseIds = Object.keys(courseMap);

  const { data: espacios, error: espaciosError } = await db('chat')
    .from('espacio')
    .select('id, nombre, curso_id')
    .eq('tipo', 'academico')
    .eq('activo', true)
    .in('curso_id', assignedCourseIds);
  if (espaciosError || !espacios?.length) return [];

  const espacioMap: Record<string, { nombre: string; curso_id: string }> = {};
  for (const espacio of espacios as any[]) {
    if (espacio.curso_id) espacioMap[espacio.id] = { nombre: espacio.nombre, curso_id: espacio.curso_id };
  }
  const espacioIds = Object.keys(espacioMap);
  if (!espacioIds.length) return [];

  const { data: canales, error } = await db('chat')
    .from('canal')
    .select('id, nombre, descripcion, espacio_id')
    .eq('tipo', 'voz')
    .eq('activo', true)
    .in('espacio_id', espacioIds)
    .order('posicion');

  if (error || !canales?.length) return [];
  const rows = canales as any[];

  const canalIds = rows.map((r) => r.id);
  const { data: parts } = await db('chat')
    .from('sala_voz_participante')
    .select('canal_id')
    .in('canal_id', canalIds);
  const partCount: Record<string, number> = {};
  for (const p of (parts ?? []) as any[]) {
    partCount[p.canal_id] = (partCount[p.canal_id] ?? 0) + 1;
  }

  return rows.map((c) => {
    const espacio = c.espacio_id ? espacioMap[c.espacio_id] : null;
    return {
      id: c.id,
      nombre: c.nombre,
      descripcion: c.descripcion ?? null,
      espacioNombre: espacio?.nombre ?? null,
      cursoNombre: espacio ? (courseMap[espacio.curso_id] ?? null) : null,
      participantes: partCount[c.id] ?? 0,
    };
  });
}

/** Registra al usuario como participante activo en un canal académico. */
export async function joinVozChannel(canalId: string, userId: string): Promise<void> {
  await db('chat')
    .from('sala_voz_participante')
    .upsert(
      { canal_id: canalId, usuario_id: userId, muted: false, deafened: false },
      { onConflict: 'canal_id,usuario_id' },
    );
}

/** Elimina al usuario de la lista de participantes al salir del canal. */
export async function leaveVozChannel(canalId: string, userId: string): Promise<void> {
  await db('chat')
    .from('sala_voz_participante')
    .delete()
    .match({ canal_id: canalId, usuario_id: userId });
}

/** Actualiza el estado de silencio del usuario en el canal. */
export async function updateVozMuted(canalId: string, userId: string, muted: boolean): Promise<void> {
  await db('chat')
    .from('sala_voz_participante')
    .upsert(
      { canal_id: canalId, usuario_id: userId, muted },
      { onConflict: 'canal_id,usuario_id' },
    );
}

/** Solicita un token JWT de LiveKit a la Edge Function. */
export async function getLiveKitToken(
  roomName: string,
  participantName: string,
  participantIdentity: string,
): Promise<{ token: string; url: string }> {
  const { data, error } = await supabase.functions.invoke('livekit-token', {
    body: { roomName, participantName, participantIdentity },
  });
  if (error) throw new Error(error.message ?? 'Error al obtener token de voz');
  if (data?.error) throw new Error(data.error);
  return data as { token: string; url: string };
}
