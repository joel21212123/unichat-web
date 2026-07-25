import { supabase, db } from '../../shared/lib/supabase';

const BUCKET = 'documentos';

// ─── Tipos ─────────────────────────────────────────────────────────────────

export type DocTipo = 'pdf' | 'doc' | 'sheet' | 'slide' | 'image' | 'video' | 'zip' | 'otro';

export interface Documento {
  id: string;
  grupoId: string;
  cursoId: string | null;
  subidoPor: string;
  subidonombre: string | null;  // nombre del usuario (joined)
  nombre: string;
  storagePath: string;
  mimeType: string | null;
  sizeBytes: number | null;
  tipo: DocTipo;
  createdAt: string;
  /** Nombre del curso para mostrar en la UI */
  cursoNombre: string | null;
}

// ─── Helper: detectar tipo por MIME ────────────────────────────────────────

export function mimeToTipo(mime: string | null | undefined): DocTipo {
  if (!mime) return 'otro';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.includes('zip') || mime.includes('compressed') || mime.includes('tar') || mime.includes('rar')) return 'zip';
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) return 'sheet';
  if (mime.includes('presentation') || mime.includes('powerpoint')) return 'slide';
  if (mime.includes('word') || mime.includes('document') || mime.includes('text')) return 'doc';
  return 'otro';
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Queries ───────────────────────────────────────────────────────────────

/** Carga todos los documentos de los grupos del usuario, con nombre del curso. */
export async function listDocuments(grupoIds: string[]): Promise<Documento[]> {
  if (!grupoIds.length) return [];

  const { data, error } = await db('academic')
    .from('documento')
    .select('*')
    .in('grupo_id', grupoIds)
    .order('created_at', { ascending: false });

  if (error) throw error;
  if (!data?.length) return [];

  // Nombres de usuario (best-effort)
  const userIds = [...new Set((data as any[]).map((d) => d.subido_por))];
  const { data: users } = await db('identity')
    .from('usuario_base')
    .select('id, nombre')
    .in('id', userIds);
  const userMap = new Map<string, string>((users ?? []).map((u: any) => [u.id as string, u.nombre as string]));

  // Nombres de cursos (best-effort)
  const cursoIds = [...new Set((data as any[]).map((d) => d.curso_id).filter(Boolean))];
  const { data: cursos } = cursoIds.length
    ? await db('academic').from('curso').select('id, nombre').in('id', cursoIds)
    : { data: [] };
  const cursoMap = new Map<string, string>((cursos ?? []).map((c: any) => [c.id as string, c.nombre as string]));

  return (data as any[]).map((d) => ({
    id:           d.id,
    grupoId:      d.grupo_id,
    cursoId:      d.curso_id ?? null,
    subidoPor:    d.subido_por,
    subidonombre: userMap.get(d.subido_por) ?? null,
    nombre:       d.nombre,
    storagePath:  d.storage_path,
    mimeType:     d.mime_type ?? null,
    sizeBytes:    d.size_bytes ?? null,
    tipo:         mimeToTipo(d.mime_type),
    createdAt:    d.created_at,
    cursoNombre:  d.curso_id ? (cursoMap.get(d.curso_id) ?? null) : null,
  }));
}

/** Sube un archivo al bucket y registra los metadatos. */
export async function uploadDocument(
  file: File,
  grupoId: string,
  cursoId: string | null,
  userId: string,
): Promise<Documento> {
  const ext  = file.name.split('.').pop() ?? '';
  const path = `${grupoId}/${crypto.randomUUID()}${ext ? '.' + ext : ''}`;

  const { error: storageErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type || undefined, upsert: false });

  if (storageErr) throw new Error(storageErr.message);

  const { data, error: dbErr } = await db('academic')
    .from('documento')
    .insert({
      grupo_id:     grupoId,
      curso_id:     cursoId ?? null,
      subido_por:   userId,
      nombre:       file.name,
      storage_path: path,
      mime_type:    file.type || null,
      size_bytes:   file.size,
    })
    .select('*')
    .single();

  if (dbErr) {
    // Si falla la BD, intentar limpiar el archivo subido
    await supabase.storage.from(BUCKET).remove([path]);
    throw new Error(dbErr.message);
  }

  return {
    id:           data.id,
    grupoId:      data.grupo_id,
    cursoId:      data.curso_id ?? null,
    subidoPor:    data.subido_por,
    subidonombre: null,
    nombre:       data.nombre,
    storagePath:  data.storage_path,
    mimeType:     data.mime_type ?? null,
    sizeBytes:    data.size_bytes ?? null,
    tipo:         mimeToTipo(data.mime_type),
    createdAt:    data.created_at,
    cursoNombre:  null,
  };
}

/** Genera una URL firmada válida por 60 s para descargar el archivo. */
export async function getDownloadUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 60);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

/** Elimina el archivo del Storage y el registro de la BD. */
export async function deleteDocument(id: string, storagePath: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([storagePath]);
  await db('academic').from('documento').delete().eq('id', id);
}
