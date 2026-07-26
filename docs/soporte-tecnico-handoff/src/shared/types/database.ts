/**
 * Tipos de la base de datos UniChat (subset).
 * Generados a mano a partir de unichat_supabase_clean.sql.
 * Cuando Supabase CLI esté configurado, regenerar con:
 *   npx supabase gen types typescript --project-id <id> > database.ts
 */

export type Rol = 'Alumno' | 'Docente' | 'Administrador' | 'Soporte';
export type EstadoCuenta = 'Activo' | 'Suspendido' | 'Pendiente' | 'Eliminado';
export type EstadoCiclo = 'Abierto' | 'Cerrado';
export type Privacidad = 'normal' | 'privado' | 'solo_contactos';
export type EstadoOTP = 'PENDIENTE' | 'VALIDO' | 'INVALIDO' | 'EXPIRADO';

export type TipoConversacion = 'grupal' | 'privada' | 'institucional' | 'canal' | 'canal_personal';
export type TipoMensaje = 'texto' | 'documento' | 'sistema';
export type EstadoEscaneo = 'PENDING' | 'CLEAN' | 'SUSPICIOUS' | 'MALICIOUS' | 'FAILED';

export type EstadoPresencia = 'online' | 'away' | 'busy' | 'offline';

export interface UsuarioBase {
  id: string;
  institutional_email: string;
  nombre: string;
  rol: Rol;
  estado: EstadoCuenta;
  phone_country_code: string | null;
  phone_number: string | null;
  phone_verified_at: string | null;
  email_verified_at: string | null;
  created_at: string;
}

export interface PerfilUsuario {
  user_id: string;
  handle: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  personal_email: string | null;
  pronombres: string | null;
  privacidad: Privacidad;
  updated_at: string;
}

export interface CorreoPersonal {
  user_id: string;
  email: string;
  verificado: boolean;
  verificado_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Carrera { id: string; nombre: string; codigo: string; activa: boolean; }
export interface Ciclo   { id: string; nombre: string; carrera_id: string; estado: EstadoCiclo; anio: number; periodo: number; }
export interface Curso   { id: string; nombre: string; carrera_id: string; ciclo_id: string; docente_id: string | null; codigo: string | null; descripcion: string | null; }
export interface GrupoAcademico { id: string; curso_id: string; nombre: string; docente_id: string | null; }

export interface EspacioDetalleRpc {
  id: string;
  nombre: string;
  descripcion: string | null;
  icono_texto: string;
  color_hex: string;
  tipo: string;
  privacidad: 'abierto' | 'privado';
  creado_por: string | null;
  mi_rol: 'propietario' | 'admin' | 'moderador' | 'miembro' | null;
}

export interface Conversacion {
  id: string;
  titulo: string | null;
  tipo: TipoConversacion;
  curso_id: string | null;
  grupo_id: string | null;
  creado_por: string | null;
  created_at: string;
}

export interface Mensaje {
  id: string;
  conversacion_id: string;
  remitente_id: string | null;
  tipo: TipoMensaje;
  ciphertext: string | null;
  metadata_json: Record<string, unknown> | null;
  created_at: string;
}

/* ── Helpers para schema access ──────────────────────────────────────────── */

type Schema = {
  Tables: Record<string, { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> }>;
  Views: Record<string, Record<string, unknown>>;
  Functions: Record<string, { Args: Record<string, unknown>; Returns: unknown }>;
  Enums: Record<string, unknown>;
  CompositeTypes: Record<string, unknown>;
};

/**
 * Database root — usado por createClient<Database>.
 * Schemas extra (social, ops, security, storage) añadidos como generic Schema
 * para que `db('ops').from('ticket_soporte')` no falle en tiempo de compilación.
 */
export interface Database {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: {
      rpc_get_estados:            { Args: { p_user_ids: string[] }; Returns: { user_id: string; estado: string; last_seen_at: string | null }[] };
      rpc_get_silenciados:        { Args: { p_user_id: string }; Returns: { target_user_id: string }[] };
      rpc_get_contactos:          { Args: { p_user_id: string }; Returns: { solicitante_id: string; receptor_id: string; estado: string }[] };
      rpc_get_relacion:           { Args: { p_my_id: string; p_other_id: string }; Returns: { solicitante_id: string; receptor_id: string; estado: string }[] };
      rpc_get_historias_activas:  { Args: { p_user_ids: string[] }; Returns: { id: string; usuario_id: string; texto: string | null; imagen_url: string | null; color: string; expires_at: string; created_at: string }[] };
      rpc_get_historias_vistas:   { Args: { p_user_id: string }; Returns: { historia_id: string }[] };
      rpc_enviar_solicitud:       { Args: { p_solicitante: string; p_receptor: string }; Returns: void };
      rpc_aceptar_solicitud:      { Args: { p_solicitante: string; p_receptor: string }; Returns: void };
      rpc_rechazar_solicitud:     { Args: { p_solicitante: string; p_receptor: string }; Returns: void };
      rpc_eliminar_contacto:      { Args: { p_user1: string; p_user2: string }; Returns: void };
      rpc_silenciar:              { Args: { p_user_id: string; p_target_id: string }; Returns: void };
      rpc_desilenciar:            { Args: { p_user_id: string; p_target_id: string }; Returns: void };
      rpc_set_presencia:          { Args: { p_user_id: string; p_estado: string }; Returns: void };
      rpc_crear_historia:         { Args: { p_user_id: string; p_texto: string | null; p_imagen_url: string | null; p_color: string }; Returns: { id: string }[] };
      rpc_eliminar_historia:      { Args: { p_historia_id: string }; Returns: { imagen_url: string | null }[] };
      rpc_marcar_historia_vista:  { Args: { p_historia_id: string; p_user_id: string }; Returns: void };
      rpc_crear_canal:            { Args: { p_espacio_id: string; p_nombre: string; p_tipo: string; p_descripcion: string | null }; Returns: { id: string }[] };
      rpc_get_canal_conversacion: { Args: { p_canal_id: string }; Returns: { conversacion_id: string }[] };
      rpc_mis_espacios:           { Args: Record<string, never>; Returns: { id: string; nombre: string; tipo: string }[] };
      rpc_voz_participantes_espacio: { Args: { p_espacio_id: string }; Returns: { usuario_id: string; muted: boolean; deafened: boolean }[] };
      rpc_crear_espacio:         { Args: { p_nombre: string; p_descripcion?: string | null; p_icono_texto?: string | null; p_color_hex?: string | null; p_tipo?: string; p_privacidad?: string }; Returns: { espacio_id: string }[] };
      rpc_unirse_espacio:        { Args: { p_codigo: string }; Returns: { espacio_id: string }[] };
      rpc_get_invitacion_espacio: { Args: { p_codigo: string }; Returns: { espacio_id: string; espacio_nombre: string; espacio_descripcion: string | null; icono_texto: string; color_hex: string; tipo: string; propietario_nombre: string; propietario_id: string; miembro_count: number }[] };
      rpc_crear_invitacion_espacio: { Args: { p_espacio_id: string; p_usos_maximos?: number | null; p_expira_en?: string | null }; Returns: { id: string; codigo: string }[] };
      rpc_list_invitaciones_espacio: { Args: { p_espacio_id: string }; Returns: { id: string; codigo: string; creado_por: string; usos_maximos: number | null; usos_actuales: number; expira_en: string | null; activo: boolean; created_at: string }[] };
      rpc_get_espacio_detalle:     { Args: { p_espacio_id: string }; Returns: EspacioDetalleRpc[] };
      rpc_update_espacio_admin:    { Args: { p_espacio_id: string; p_nombre: string; p_descripcion?: string | null; p_icono_texto?: string | null; p_color_hex?: string | null; p_privacidad?: string }; Returns: EspacioDetalleRpc[] };
      rpc_archivar_espacio_admin:  { Args: { p_espacio_id: string }; Returns: { ok: boolean }[] };
      is_auth_email_allowed:       { Args: { p_email: string }; Returns: boolean };
      is_admin:                   { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
  identity: {
    Tables: {
      usuario_base: { Row: UsuarioBase; Insert: Partial<UsuarioBase> & Pick<UsuarioBase, 'institutional_email' | 'nombre'>; Update: Partial<UsuarioBase> };
      perfil_usuario: { Row: PerfilUsuario; Insert: Partial<PerfilUsuario> & Pick<PerfilUsuario, 'user_id'>; Update: Partial<PerfilUsuario> };
      notificacion: { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
    };
    Views: Record<string, never>;
    Functions: { is_admin: { Args: Record<string, never>; Returns: boolean } };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
  academic: {
    Tables: {
      carrera:         { Row: Carrera;        Insert: Partial<Carrera> & Pick<Carrera, 'nombre' | 'codigo'>; Update: Partial<Carrera> };
      ciclo:           { Row: Ciclo;          Insert: Partial<Ciclo> & Pick<Ciclo, 'nombre' | 'carrera_id'>; Update: Partial<Ciclo> };
      curso:           { Row: Curso;          Insert: Partial<Curso> & Pick<Curso, 'nombre' | 'carrera_id' | 'ciclo_id'>; Update: Partial<Curso> };
      grupo_academico: { Row: GrupoAcademico; Insert: Partial<GrupoAcademico> & Pick<GrupoAcademico, 'curso_id' | 'nombre'>; Update: Partial<GrupoAcademico> };
      grupo_miembro:   { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      documento:       { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      matricula:       { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
    };
    Views: Record<string, never>; Functions: Record<string, never>; Enums: Record<string, never>; CompositeTypes: Record<string, never>;
  };
  chat: {
    Tables: {
      conversacion:         { Row: Conversacion; Insert: Partial<Conversacion> & Pick<Conversacion, 'tipo'>; Update: Partial<Conversacion> };
      conversacion_miembro: { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      mensaje:              { Row: Mensaje;      Insert: Partial<Mensaje> & Pick<Mensaje, 'conversacion_id'>; Update: Partial<Mensaje> };
      mensaje_reaccion:     { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      mensaje_lectura:      { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      mensaje_voto:         { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      sticker_pack:         { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      sticker:              { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      canal:                { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      subsala:              { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      sala_voz_participante:{ Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      espacio:              { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      espacio_miembro:      { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      signalr_conexion:     { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
      signalr_grupo:        { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> };
    };
    Views: {
      v_mis_conversaciones: { Row: { id: string; titulo: string | null; tipo: string; curso_id: string | null; grupo_id: string | null; created_at: string; last_message_at: string | null; last_message_text: string | null } };
    };
    Functions: Record<string, never>; Enums: Record<string, never>; CompositeTypes: Record<string, never>;
  };
  social: Schema;
  ops: Schema;
  security: Schema;
  storage: Schema;
}
