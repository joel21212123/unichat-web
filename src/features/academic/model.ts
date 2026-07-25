/**
 * Tipos del feature académico.
 */

export interface Anuncio {
  id: string;
  titulo: string;
  contenido: string;
  audiencia: 'Todos' | 'Alumno' | 'Docente';
  publishedAt: string;
  imageUrl?: string;
  /** Gradiente de respaldo cuando no hay imagen */
  gradient?: string;
  tag?: string;
}

export interface CourseSummary {
  id: string;              // curso_id
  cursoId?: string | null; // curso_id del grupo (para asociar documentos al curso)
  conversacionId?: string; // chat.conversacion.id para mensajes
  chatHabilitado: boolean;
  nombre: string;
  codigo: string;
  carrera: string;
  ciclo: string;
  miembros: number;
  iconText: string;
  colorHex: string;
  unread?: number;
  lastMessageText?: string;
  lastMessageAt?: string;
}
