export type NivelAdmin = 'universitario' | 'general';
export type RolUsuario = 'Alumno' | 'Docente' | 'Administrador' | 'Soporte';
export type EstadoUsuario = 'Activo' | 'Suspendido' | 'Pendiente' | 'Eliminado';

export interface AdminUser {
  id: string;
  institutional_email: string;
  nombre: string;
  rol: RolUsuario;
  estado: EstadoUsuario;
  email_verified_at: string | null;
  phone_number: string | null;
  created_at: string;
  username?: string | null;
  mfa_sms_enabled?: boolean;
}

export interface CarreraAdmin {
  id: string;
  nombre: string;
  codigo: string | null;
  descripcion: string | null;
  activa: boolean;
  created_at: string;
}

export interface CicloAdmin {
  id: string;
  nombre: string;
  carrera_id: string | null;
  carrera_nombre?: string;
  anio: number | null;
  periodo: number | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  activo: boolean;
  estado: string;
}

export interface CursoAdmin {
  id: string;
  nombre: string;
  codigo: string | null;
  descripcion: string | null;
  creditos: number | null;
  carrera_id: string;
  ciclo_id: string;
  docente_id: string | null;
  activo: boolean;
  carrera_nombre?: string;
  ciclo_nombre?: string;
  docente_nombre?: string;
  fecha_creacion: string;
  chat_habilitado?: boolean;
}

export interface GrupoAdmin {
  id: string;
  nombre: string;
  curso_id: string;
  docente_id: string | null;
  created_at: string;
  curso_nombre?: string;
  docente_nombre?: string;
  cantidad_miembros?: number;
}

export interface GrupoMiembro {
  usuario_id: string;
  nombre: string;
  institutional_email: string;
  rol: string;
  rol_en_grupo: string;
}

export interface AnuncioAdmin {
  id: string;
  titulo: string;
  contenido: string;
  imagen_url: string | null;
  audiencia: 'Todos' | 'Alumno' | 'Docente';
  prioridad: number;
  fecha_inicio: string;
  fecha_fin: string | null;
  activo: boolean;
  creado_por: string | null;
  created_at: string;
  updated_at: string;
  nombre_creador?: string;
}

export interface SolicitudAdmin {
  usuario_id: string;
  nombre_usuario: string;
  email: string;
  rol: string;
  motivo: string | null;
  estado: string;
  solicitado_at: string;
  aprobado_at: string | null;
  aprobado_por: string | null;
}

export interface AuditEventAdmin {
  id: number;
  created_at: string;
  actor_nombre: string;
  accion: string;
  entidad: string;
  entidad_id: string;
  detalle_json: Record<string, unknown>;
}

export interface DashboardMetrics {
  totalUsuarios: number;
  totalGrupos: number;
  mensajes24h: number;
  solicitudesPendientes: number;
}

export interface ReportRow {
  fecha: string;
  categoria: string;
  descriptor: string;
  valor: number;
}

export interface CanalVozAdmin {
  id: string;
  nombre: string;
  espacio_id: string;
  espacio_nombre?: string;
  curso_nombre?: string;
  activo: boolean;
  tipo: string;
  posicion: number;
}

export type TicketCategoria  = 'tecnico' | 'academico' | 'administrativo' | 'general';
export type TicketPrioridad  = 'baja' | 'media' | 'alta';
export type TicketEstado     = 'abierto' | 'leido' | 'en_curso' | 'resuelto' | 'cerrado';
export type TipoSolicitud    = 'eliminacion' | 'suspension' | 'reactivacion';
export type EstadoSoporte    = 'no_leido' | 'leido' | 'resuelto';

export interface TicketAdmin {
  id: string;
  usuario_id: string | null;
  asunto: string;
  descripcion: string | null;
  categoria: TicketCategoria;
  prioridad: TicketPrioridad;
  estado: TicketEstado;
  respuesta_admin: string | null;
  asignado_a: string | null;
  created_at: string;
  updated_at: string;
  resuelto_at: string | null;
  // cuenta-request workflow
  tipo_solicitud?: TipoSolicitud | null;
  nivel?: 'uni' | 'super';
  ticket_padre_id?: string | null;
  accion_ejecutada?: boolean;
  // flujo de Soporte Técnico
  estado_soporte?: EstadoSoporte | null;
  via_soporte?: boolean;
  codigo_seguimiento?: string | null;
  reasignado_de?: string | null;
  leido_en?: string | null;
  ultima_actividad_usuario_at?: string | null;
  derivado_admin_uni?: boolean;
  derivado_admin_uni_at?: string | null;
  eliminacion_ejecuta_en?: string | null;
  conversacion_id?: string | null;
  // enriched
  nombre_usuario?: string;
  email_usuario?: string;
  rol_usuario?: string;
  carrera_usuario?: string;
}
