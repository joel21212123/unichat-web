import { supabase, db } from '../../shared/lib/supabase';

export interface Subsala {
  id: string;
  nombre: string;
  curso_id: string | null;
  course_name: string;
  topic: string | null;
  capacity: number;
  active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface CourseStudentAssignment {
  usuario_id: string;
  nombre: string;
  subsala_id: string | null;
  subsala_nombre: string | null;
}

export async function listSubsalas(): Promise<Subsala[]> {
  const { data, error } = await db('chat')
    .from('subsala')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Subsala[];
}

export async function createSubsalas(params: {
  nombreBase: string;
  cursoId: string;
  cantidad: number;
}): Promise<Subsala[]> {
  const { data, error } = await (supabase as any).schema('chat').rpc('crear_subsalas_curso', {
    p_curso_id: params.cursoId,
    p_nombre_base: params.nombreBase,
    p_cantidad: params.cantidad,
  });
  if (error) throw error;
  return (data ?? []) as Subsala[];
}

export async function listCourseStudentsForSubsalas(
  cursoId: string,
): Promise<CourseStudentAssignment[]> {
  const { data, error } = await (supabase as any).schema('chat').rpc('listar_alumnos_subsalas_curso', {
    p_curso_id: cursoId,
  });
  if (error) throw error;
  return (data ?? []) as CourseStudentAssignment[];
}

export async function assignStudentsToSubsala(
  subsalaId: string,
  userIds: string[],
): Promise<void> {
  const { error } = await (supabase as any).schema('chat').rpc('asignar_alumnos_subsala', {
    p_subsala_id: subsalaId,
    p_usuario_ids: userIds,
  });
  if (error) throw error;
}

export async function toggleSubsalaActive(id: string, active: boolean): Promise<void> {
  const { error } = await db('chat')
    .from('subsala')
    .update({ active })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteSubsala(id: string): Promise<void> {
  const { error } = await db('chat')
    .from('subsala')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
