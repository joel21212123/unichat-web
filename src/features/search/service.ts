import { db } from '../../shared/lib/supabase';

export interface SearchResultUser {
  type: 'usuario';
  id: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
}

export interface SearchResultConversation {
  type: 'conversacion';
  id: string;
  titulo: string;
  tipo: string;
}

export interface SearchResultDocumento {
  type: 'documento';
  id: string;
  nombre: string;
  grupoId: string;
}

export interface SearchResultMensaje {
  type: 'mensaje';
  id: string;
  text: string;
  conversacionId: string;
  conversacionTitulo: string;
  createdAt: string;
}

export type SearchResult =
  | SearchResultUser
  | SearchResultConversation
  | SearchResultDocumento
  | SearchResultMensaje;

export interface SearchResults {
  usuarios: SearchResultUser[];
  conversaciones: SearchResultConversation[];
  documentos: SearchResultDocumento[];
  mensajes: SearchResultMensaje[];
}


export async function globalSearch(query: string): Promise<SearchResults> {
  const q = query.trim();
  if (!q || q.length < 2) {
    return { usuarios: [], conversaciones: [], documentos: [], mensajes: [] };
  }

  // Escapar wildcards de SQL LIKE para prevenir pattern injection
  const safe = q.replace(/[%_\\]/g, '\\$&');
  const pattern = `%${safe}%`;

  const [usersRes, convsRes, docsRes, msgsRes] = await Promise.allSettled([
    // Usuarios: join usuario_base + perfil_usuario
    db('identity')
      .from('usuario_base')
      .select('id, nombre, perfil_usuario(handle, avatar_url)')
      .ilike('nombre', pattern)
      .limit(5),

    // Conversaciones: view mis conversaciones
    db('chat')
      .from('v_mis_conversaciones')
      .select('id, titulo, tipo')
      .ilike('titulo', pattern)
      .limit(5),

    // Documentos académicos
    db('academic')
      .from('documento')
      .select('id, nombre, grupo_id')
      .ilike('nombre', pattern)
      .limit(5),

    // Mensajes — buscar en metadata_json->>'text'
    db('chat')
      .from('mensaje')
      .select('id, conversacion_id, metadata_json, created_at')
      .ilike('metadata_json->>text', pattern)
      .eq('tipo', 'texto')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  // Usuarios
  const usuarios: SearchResultUser[] = [];
  if (usersRes.status === 'fulfilled' && usersRes.value.data) {
    for (const u of usersRes.value.data as any[]) {
      const p = Array.isArray(u.perfil_usuario) ? u.perfil_usuario[0] : u.perfil_usuario;
      usuarios.push({
        type: 'usuario',
        id: u.id,
        nombre: u.nombre,
        handle: p?.handle ?? null,
        avatarUrl: p?.avatar_url ?? null,
      });
    }
  }

  // Conversaciones
  const conversaciones: SearchResultConversation[] = [];
  if (convsRes.status === 'fulfilled' && convsRes.value.data) {
    for (const c of convsRes.value.data as any[]) {
      conversaciones.push({
        type: 'conversacion',
        id: c.id,
        titulo: c.titulo ?? 'Conversación',
        tipo: c.tipo ?? '',
      });
    }
  }

  // Documentos
  const documentos: SearchResultDocumento[] = [];
  if (docsRes.status === 'fulfilled' && docsRes.value.data) {
    for (const d of docsRes.value.data as any[]) {
      documentos.push({
        type: 'documento',
        id: d.id,
        nombre: d.nombre,
        grupoId: d.grupo_id,
      });
    }
  }

  // Mensajes — necesitamos cargar los títulos de las conversaciones
  const mensajes: SearchResultMensaje[] = [];
  if (msgsRes.status === 'fulfilled' && msgsRes.value.data) {
    const rows = msgsRes.value.data as any[];
    // Buscar títulos de conversaciones únicas
    const convIds = [...new Set(rows.map((r) => r.conversacion_id as string))];
    let titlesMap: Record<string, string> = {};
    if (convIds.length) {
      const { data: convs } = await db('chat')
        .from('v_mis_conversaciones')
        .select('id, titulo')
        .in('id', convIds);
      if (convs) {
        for (const c of convs as any[]) titlesMap[c.id] = c.titulo ?? 'Conversación';
      }
    }
    for (const m of rows) {
      const text = typeof m.metadata_json?.text === 'string' ? m.metadata_json.text : '';
      mensajes.push({
        type: 'mensaje',
        id: m.id,
        text,
        conversacionId: m.conversacion_id,
        conversacionTitulo: titlesMap[m.conversacion_id] ?? 'Conversación',
        createdAt: m.created_at,
      });
    }
  }

  return { usuarios, conversaciones, documentos, mensajes };
}
