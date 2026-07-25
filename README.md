# UniChat — Web

Plataforma universitaria de comunicación. Migración de la app de escritorio (WPF / .NET 8)
a la web, conectada directamente a Supabase (PostgreSQL + Auth + Realtime).

> Stack: React 19 · TypeScript · Vite 8 · Tailwind 4 · Framer Motion · Supabase JS · React Router 6

---

## Patrón arquitectónico

**Feature-based + capas internas.** En lugar de MVC clásico (que no encaja con el modelo
de componentes de React), cada feature tiene esta estructura interna:

| Capa        | Archivo / carpeta           | Responsabilidad                                   |
| ----------- | --------------------------- | ------------------------------------------------- |
| Modelo      | `model.ts`                  | Tipos del dominio + validaciones puras            |
| Servicio    | `service.ts`                | Única superficie con Supabase (data access)       |
| Controlador | `hooks.ts`                  | Estado + flujo (use-cases)                        |
| Vista       | `view/*.tsx`, `components/` | Presentación; nunca llama a Supabase directamente |

```
src/
├── app/                  Routing, providers (Session, Context Académico↔Personal)
├── features/
│   ├── welcome/          Pantalla de entrada (animación, decisión local)
│   ├── auth/             Login / Registro (split layout, 5 estados de input)
│   ├── shell/            Sidebar + outlet (Sidebar, ContextSwitch)
│   ├── chat/             Lista de conversaciones, mensajes con Realtime
│   └── profile/          Perfil del usuario actual
├── shared/
│   ├── components/       Logo, Button, Field, Avatar
│   ├── lib/supabase.ts   Cliente Supabase tipado (acceso multi-schema)
│   ├── types/database.ts Tipos derivados del SQL
│   └── utils/time.ts     Formato relativo en español
├── styles/global.css     Tokens de tema vía CSS variables
└── supabase/migrations/  Scripts SQL para aplicar en Supabase Studio
```

---

## Setup

```bash
npm install
npm run dev          # http://localhost:5190
npm run build
```

Las credenciales están en `.env.local` (excluido de git via `*.local`).

```dotenv
VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_INSTITUTIONAL_DOMAINS=ucvvirtual.edu.pe
```

---

## Configuración requerida en Supabase

Para que la app funcione end-to-end:

1. **Ejecutar `unichat_supabase_clean.sql`** en Supabase Studio → SQL Editor (esquema base).
2. **Ejecutar `supabase/migrations/02_phase2.sql`** (incluido en este repo): crea el
   trigger `auth.users → identity.usuario_base`, las políticas RLS mínimas, la vista
   `chat.v_mis_conversaciones` y agrega tablas a la publicación `supabase_realtime`.
3. **Project Settings → API → Exposed schemas:** añadir `chat, academic, identity, social`.
4. **Authentication → Providers → Email:** activar _Confirm email_.

Hasta que pasos 1-3 estén aplicados, el login funciona pero la sidebar mostrará
"No estás matriculado en grupos todavía" (estado vacío esperado).

---

## Estado actual

### Fase 1 — Entrada y autenticación

✓ Welcome con animación de logo + decisión local (`localStorage`).
✓ Login / Registro con layout dividido y slide horizontal.
✓ Inputs con 5 estados visuales + shake lateral en errores.
✓ Validación de dominio institucional (RF-01.2).
✓ Provider de sesión Supabase + rutas protegidas.
✓ Provider de contexto Académico ↔ Personal (CSS vars).

### Fase 2 — Shell + chat en tiempo real

✓ Shell con sidebar (marca, switch de contexto, lista de conversaciones, perfil del usuario).
✓ ContextSwitch animado con indicador deslizante.
✓ Lista de conversaciones filtrada por contexto (académico → grupales/institucionales,
personal → privadas) usando la vista `chat.v_mis_conversaciones`.
✓ Página de chat con header, lista de mensajes (agrupada por día y por bloques de remitente),
composer con auto-resize y atajos de teclado, avatares con iniciales.
✓ Realtime: nuevos mensajes aparecen automáticamente vía `postgres_changes` filtrado por
`conversacion_id`.
✓ Envío optimista (mensaje aparece "Enviando…" antes de la confirmación del servidor).

### Fase 4 — Panel de Administración ✓ COMPLETADO

Panel administrativo completo accesible en `/admin-panel`, protegido por el guard
`RequireAdmin` que verifica la columna `nivel_admin` en `identity.perfil_usuario`.

---

## Panel de Administración — `/admin-panel`

### Credenciales de administrador

| Rol                 | Email                          | Contraseña |
| ------------------- | ------------------------------ | ---------- |
| Super Admin         | `admin-general@unichat.edu.pe` | Configurar como secret de Supabase (`app.admin_gen_pwd`) |
| Admin Universitario | `admin-uni@unichat.edu.pe`     | Configurar como secret de Supabase (`app.admin_uni_pwd`) |

### Estructura de archivos

```
src/features/
├── admin/
│   └── view/
│       ├── AdminShell.tsx            ← Layout con sidebar de 9 secciones
│       ├── AdminDashboardPage.tsx
│       ├── AdminUsersPage.tsx
│       ├── AdminAcademicPage.tsx
│       ├── AdminAnunciosPage.tsx
│       ├── AdminSolicitudesPage.tsx
│       ├── AdminVozPage.tsx
│       ├── AdminAuditoriaPage.tsx
│       ├── AdminReportesPage.tsx
│       └── AdminTicketsPage.tsx
└── admin-institucional/
    ├── services/adminService.ts      ← Todas las funciones de acceso a datos
    └── types.ts                      ← Tipos TypeScript del panel admin
```

### Patrón cross-schema

PostgREST **no soporta joins entre esquemas distintos**. Todas las funciones
del servicio usan el patrón de consulta dividida:

```typescript
// ❌ Falla silenciosamente
await s('academic').from('curso').select('*, identity_usuario_base:docente_id(nombre)');

// ✅ Patrón correcto
const { data: cursos } = await s('academic').from('curso').select('*');
const ids = cursos.map((c) => c.docente_id).filter(Boolean);
const { data: docentes } = await s('identity')
  .from('usuario_base')
  .select('id, nombre')
  .in('id', ids);
const map = Object.fromEntries(docentes.map((d) => [d.id, d.nombre]));
return cursos.map((c) => ({ ...c, docente_nombre: map[c.docente_id] ?? 'Sin asignar' }));
```

Este patrón aplica a: `getCursos`, `getGrupos`, `getGrupoMembers`, `getAnuncios`,
`getSolicitudes`, `getVoiceChannels`, `getVoiceChannelUsers`, `getAuditEvents`,
`getTickets`, `getLatestDeletionRequests`.

---

### 1. Dashboard — `/admin-panel/dashboard`

Resumen en tiempo real del sistema universitario.

**Tarjetas de métricas (4):**

- Usuarios activos (`identity.usuario_base` WHERE estado = 'Activo')
- Grupos académicos totales (`academic.grupo_academico`)
- Mensajes en las últimas 24 h (`chat.mensaje`)
- Solicitudes de eliminación pendientes (`security.solicitud_eliminacion`)

**Alertas automáticas del sistema:**

- Solicitudes pendientes con más de 7 días sin resolver
- Usuarios con estado `Suspendido`

**Últimas solicitudes de eliminación:** tabla con nombre, rol y estado de los 5 más recientes.

**Acceso rápido:** botones directos a Usuarios, Académico, Anuncios y Auditoría.

Botón **Actualizar** para refrescar todas las métricas manualmente.

---

### 2. Usuarios — `/admin-panel/usuarios`

Gestión completa de todos los usuarios del sistema (`identity.usuario_base`).

**Funcionalidades:**

- Estadísticas: total, activos, suspendidos, docentes, alumnos, verificados por email
- Búsqueda en tiempo real por nombre o email institucional
- Filtros combinables por **Rol** (Alumno / Docente / Administrador) y **Estado** (Activo / Suspendido / Pendiente / Eliminado)
- Cambio de rol inline con `<select>`
- Cambio de estado inline con `<select>`
- Eliminar usuario (con confirmación `window.confirm`)

**Funciones del servicio:**

```typescript
getAllUsers()
searchUsers(term, rol?, estado?)
updateUserRole(userId, rol)
updateUserStatus(userId, estado)
deleteUser(userId)
getUserStats()
```

---

### 3. Catálogo Académico — `/admin-panel/academico`

CRUD completo en 4 pestañas (`academic.*`).

**Pestaña Carreras:** nombre, código, descripción, activa/inactiva. CRUD completo.

**Pestaña Ciclos:** carrera, año, periodo, fechas inicio/fin, estado.

- Estados válidos: `Abierto`, `Cerrado`, `Planificado` (constraint de BD)

**Pestaña Cursos:** nombre, código, carrera, ciclo, docente, créditos.

- El docente se resuelve de `identity.usuario_base` con split-query.

**Pestaña Grupos:** nombre, curso, docente, miembros.

- **Ver miembros**: modal con lista de integrantes (nombre, email, rol, rol en grupo)
- **Agregar miembro**: buscador de usuarios activos no miembros
- **Eliminar miembro**: botón de expulsión por usuario

**Funciones del servicio:**

```typescript
getCarreras() / createCarrera() / updateCarrera() / deleteCarrera();
getCiclos() / createCiclo() / updateCiclo() / deleteCiclo();
getCursos() / createCurso() / updateCurso() / deleteCurso();
getGrupos() / createGrupo() / updateGrupo() / deleteGrupo();
getGrupoMembers(grupoId);
addGrupoMember(grupoId, usuarioId, rol);
removeGrupoMember(grupoId, usuarioId);
getAvailableUsers(grupoId);
```

---

### 4. Anuncios — `/admin-panel/anuncios`

Gestión de comunicados institucionales (`ops.anuncio_institucional`).

**Funcionalidades:**

- Tabla con preview de contenido (2 líneas truncadas)
- Badges de prioridad: Normal (1) / Media (2) / Alta (3)
- Toggle activo/inactivo al instante
- Modal crear/editar con: título, contenido, audiencia (Todos/Alumno/Docente), prioridad, fechas inicio/fin, URL imagen, checkbox publicar

**Funciones del servicio:**

```typescript
getAnuncios();
createAnuncio(payload);
updateAnuncio(id, updates);
deleteAnuncio(id);
toggleAnuncio(id, activo);
```

---

### 5. Solicitudes de Eliminación — `/admin-panel/solicitudes`

Revisión de solicitudes de baja de cuenta (`security.solicitud_eliminacion`).

**Funcionalidades:**

- Alerta destacada cuando hay solicitudes pendientes
- Filtro por estado: Todas / Pendiente / Aprobada / Rechazada
- Aprobar: registra `aprobado_por` (ID del admin) y `aprobado_at`
- Rechazar: cambia estado a Rechazada

**Funciones del servicio:**

```typescript
getSolicitudes();
approveSolicitud(usuarioId, aprobadoPorId);
rejectSolicitud(usuarioId);
```

---

### 6. Canales de Voz — `/admin-panel/voz`

Monitoreo de canales de audio (`chat.canal` WHERE tipo = 'voz').

**Funcionalidades:**

- Estadísticas: total, activos, inactivos
- Toggle activo/inactivo por canal
- Modal participantes: lista de usuarios en canal con indicadores muted/deafened

**Funciones del servicio:**

```typescript
getVoiceChannels();
updateChannelStatus(id, activo);
getVoiceChannelUsers(canalId);
```

---

### 7. Auditoría — `/admin-panel/auditoria`

Registro de acciones del sistema (`security.auditoria`).

**Funcionalidades:**

- Chips de estadísticas por tipo de acción (LOGIN, LOGOUT, CREATE, UPDATE, DELETE, APPROVE, REJECT)
- Búsqueda por texto (actor, entidad, acción)
- Filtro por rango de fechas (recarga automática)
- Selector de acción específica
- Tabla: fecha/hora, actor, acción (badge), entidad, ID entidad (truncado)

**Funciones del servicio:**

```typescript
getAuditEvents({ desde, hasta, accion?, limit? })
getAuditStats(desde, hasta)
```

---

### 8. Reportes — `/admin-panel/reportes`

Estadísticas del sistema por rango de fechas (por defecto últimos 30 días).

**Funcionalidades:**

- Consulta 4 esquemas en paralelo y agrega por fecha
- Tarjetas de resumen con mini barras de progreso por categoría:
  - **Usuarios**: nuevos registros (`identity.usuario_base`)
  - **Grupos**: grupos creados (`academic.grupo_academico`)
  - **Mensajes**: mensajes enviados (`chat.mensaje`)
  - **Anuncios**: anuncios publicados (`ops.anuncio_institucional`)
- Tabla de datos crudos con fecha, categoría, descriptor y valor
- **Exportar CSV**: descarga `unichat-reporte-{desde}-{hasta}.csv`

**Funciones del servicio:**

```typescript
getReportData(desde, hasta);
```

---

### 9. Tickets de Soporte — `/admin-panel/tickets`

Gestión de solicitudes de soporte de alumnos y docentes (`ops.ticket_soporte`).

**Estructura de la tabla:**

```sql
ops.ticket_soporte (
  id UUID, usuario_id UUID, asunto TEXT, descripcion TEXT,
  categoria TEXT CHECK IN ('tecnico','academico','administrativo','general'),
  prioridad TEXT CHECK IN ('baja','media','alta'),
  estado    TEXT CHECK IN ('abierto','en_curso','resuelto','cerrado'),
  respuesta_admin TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ,
  resuelto_at TIMESTAMPTZ
)
```

**Panel izquierdo (lista):**

- Búsqueda por texto (asunto, nombre usuario, descripción)
- Filtros por estado: Todos / Abiertos / En curso / Resueltos / Cerrados
- Cada fila: asunto, nombre usuario, badge prioridad, badge estado, tiempo relativo

**Panel derecho (detalle):**

- Datos del usuario: nombre, email, rol
- Descripción original del usuario
- Respuesta admin enviada (panel azul) + textarea para actualizar
- Cambio de estado con botones (el activo se resalta con ring)
- "Guardar respuesta" pone el ticket en `en_curso` automáticamente

**Funciones del servicio:**

```typescript
getTickets(filtroEstado?)
updateTicketEstado(id, estado)      // Registra resuelto_at si es resuelto/cerrado
updateTicketRespuesta(id, respuesta)
getTicketStats()
```

---

## SQL adicional aplicado manualmente en Supabase

### Función `identity.is_admin()`

Verifica si el usuario actual tiene `nivel_admin` sin ser bloqueada por RLS.
Usar `SECURITY DEFINER` permite acceder a `identity.perfil_usuario` desde
contextos de otras políticas RLS.

```sql
CREATE OR REPLACE FUNCTION identity.is_admin()
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = identity, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM identity.perfil_usuario
    WHERE user_id = auth.uid() AND nivel_admin IS NOT NULL
  );
$$;
GRANT EXECUTE ON FUNCTION identity.is_admin() TO authenticated;
```

### Políticas RLS admin (aplicadas por tabla)

Patrón usado en todas las tablas del panel:

```sql
DROP POLICY IF EXISTS "admin_select" ON schema.tabla;
CREATE POLICY "admin_select" ON schema.tabla
  FOR SELECT TO authenticated USING (identity.is_admin());

DROP POLICY IF EXISTS "admin_update" ON schema.tabla;
CREATE POLICY "admin_update" ON schema.tabla
  FOR UPDATE TO authenticated USING (identity.is_admin());
```

Tablas que tienen políticas admin:

- `identity.usuario_base` — SELECT, UPDATE
- `academic.carrera`, `academic.ciclo`, `academic.curso` — SELECT, INSERT, UPDATE, DELETE
- `academic.grupo_academico`, `academic.grupo_miembro` — SELECT, INSERT, UPDATE, DELETE
- `ops.anuncio_institucional` — SELECT, INSERT, UPDATE, DELETE
- `ops.ticket_soporte` — SELECT, UPDATE
- `security.solicitud_eliminacion` — SELECT, UPDATE
- `security.auditoria` — SELECT
- `chat.canal` — SELECT, UPDATE
- `chat.espacio` — SELECT

---

## TAREA PENDIENTE — Dashboard de Soporte Técnico

> **Para el siguiente desarrollador:** Esta sección describe paso a paso qué
> construir, en qué orden y exactamente cómo hacerlo. Léela completa antes
> de escribir una sola línea de código.

### Visión general

El objetivo es crear un **Dashboard de Soporte Técnico** dedicado, separado
del panel admin general. Será accesible para un nuevo rol de usuario llamado
**Agente de Soporte**, que puede ver y gestionar tickets pero NO tiene acceso
al resto del panel admin (usuarios, académico, auditoría, etc.).

La ruta será `/soporte` (independiente de `/admin-panel`).

### Qué debe incluir el dashboard

1. **Métricas en tiempo real**: tickets por estado, tiempo de respuesta promedio, tickets resueltos hoy
2. **Cola de tickets**: lista priorizada de todos los tickets abiertos/en curso asignados al agente
3. **Vista de detalle con historial de mensajes**: conversación completa entre usuario y agente
4. **Sistema de mensajes internos**: múltiples respuestas por ticket (hilo de conversación)
5. **Asignación de tickets**: un agente puede tomar o reasignar un ticket
6. **Filtros avanzados**: por categoría, prioridad, fecha, agente asignado
7. **Notificaciones en tiempo real**: cuando llega un ticket nuevo o un usuario responde

---

### PASO 1 — Agregar el rol de Agente de Soporte en Supabase

Ejecutar en Supabase Studio → SQL Editor:

```sql
-- 1.1 Agregar 'soporte' como valor válido de nivel_admin
ALTER TABLE identity.perfil_usuario
  DROP CONSTRAINT IF EXISTS perfil_usuario_nivel_admin_check;

ALTER TABLE identity.perfil_usuario
  ADD CONSTRAINT perfil_usuario_nivel_admin_check
  CHECK (nivel_admin IN ('universitario', 'general', 'soporte'));

-- 1.2 Crear función helper para verificar si es agente de soporte
CREATE OR REPLACE FUNCTION identity.is_soporte()
RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = identity, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM identity.perfil_usuario
    WHERE user_id = auth.uid()
      AND nivel_admin IN ('soporte', 'general')
  );
$$;
GRANT EXECUTE ON FUNCTION identity.is_soporte() TO authenticated;

-- 1.3 Crear un usuario agente de soporte de ejemplo
DO $$
DECLARE
  sop_id uuid := gen_random_uuid();
  sop_mail text := 'soporte@unichat.edu.pe';
  sop_pwd  text := current_setting('app.soporte_pwd', true);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = sop_mail) THEN
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token,
      email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', sop_id,
      'authenticated', 'authenticated', sop_mail,
      crypt(sop_pwd, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nombre":"Agente Soporte","username":"soporte"}'::jsonb,
      NOW(), NOW(), '', '', '', ''
    );
    INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), sop_id, sop_id::text,
      jsonb_build_object('sub', sop_id::text, 'email', sop_mail),
      'email', NOW(), NOW(), NOW());
  END IF;

  UPDATE identity.usuario_base
    SET rol = 'Administrador', nombre = 'Agente de Soporte', estado = 'Activo'
  WHERE id = sop_id;

  INSERT INTO identity.perfil_usuario (user_id, handle, nivel_admin)
  VALUES (sop_id, 'soporte', 'soporte')
  ON CONFLICT (user_id) DO UPDATE SET nivel_admin = 'soporte';
END $$;
```

---

### PASO 2 — Crear las tablas nuevas en Supabase

La tabla actual `ops.ticket_soporte` tiene una sola columna `respuesta_admin`
(texto plano). Para un hilo de conversación real necesitas una tabla de mensajes
por ticket y la posibilidad de adjuntar archivos.

```sql
-- 2.1 Tabla de mensajes por ticket (hilo de conversación)
CREATE TABLE IF NOT EXISTS ops.ticket_mensaje (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id    UUID NOT NULL REFERENCES ops.ticket_soporte(id) ON DELETE CASCADE,
  autor_id     UUID NOT NULL,          -- usuario o agente que escribe
  tipo_autor   TEXT NOT NULL CHECK (tipo_autor IN ('usuario','agente')),
  contenido    TEXT NOT NULL,
  adjunto_url  TEXT,                   -- URL opcional de archivo adjunto
  leido        BOOLEAN DEFAULT FALSE,  -- si el destinatario lo leyó
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 2.2 Tabla de asignaciones de tickets a agentes
ALTER TABLE ops.ticket_soporte
  ADD COLUMN IF NOT EXISTS asignado_nombre TEXT,
  ADD COLUMN IF NOT EXISTS tiempo_primera_respuesta INTERVAL,
  ADD COLUMN IF NOT EXISTS sla_vence_at TIMESTAMPTZ;

-- 2.3 RLS para ticket_mensaje
ALTER TABLE ops.ticket_mensaje ENABLE ROW LEVEL SECURITY;

-- El usuario solo ve mensajes de sus tickets
DROP POLICY IF EXISTS "msg_select_own" ON ops.ticket_mensaje;
CREATE POLICY "msg_select_own" ON ops.ticket_mensaje
  FOR SELECT TO authenticated
  USING (
    ticket_id IN (
      SELECT id FROM ops.ticket_soporte WHERE usuario_id = auth.uid()
    )
  );

-- El usuario puede insertar mensajes en sus propios tickets
DROP POLICY IF EXISTS "msg_insert_own" ON ops.ticket_mensaje;
CREATE POLICY "msg_insert_own" ON ops.ticket_mensaje
  FOR INSERT TO authenticated
  WITH CHECK (
    autor_id = auth.uid()
    AND ticket_id IN (
      SELECT id FROM ops.ticket_soporte WHERE usuario_id = auth.uid()
    )
  );

-- Los agentes ven y escriben en todos los tickets
DROP POLICY IF EXISTS "msg_soporte_select" ON ops.ticket_mensaje;
CREATE POLICY "msg_soporte_select" ON ops.ticket_mensaje
  FOR SELECT TO authenticated USING (identity.is_soporte());

DROP POLICY IF EXISTS "msg_soporte_insert" ON ops.ticket_mensaje;
CREATE POLICY "msg_soporte_insert" ON ops.ticket_mensaje
  FOR INSERT TO authenticated WITH CHECK (identity.is_soporte());

-- 2.4 Permisos
GRANT SELECT, INSERT ON ops.ticket_mensaje TO authenticated;
GRANT SELECT, UPDATE ON ops.ticket_soporte TO authenticated;

-- 2.5 Activar Realtime en ticket_mensaje para notificaciones en vivo
ALTER PUBLICATION supabase_realtime ADD TABLE ops.ticket_mensaje;
ALTER PUBLICATION supabase_realtime ADD TABLE ops.ticket_soporte;

-- 2.6 SLA automático: calcular vencimiento según prioridad al crear ticket
CREATE OR REPLACE FUNCTION ops.fn_set_ticket_sla()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.sla_vence_at := NEW.created_at + CASE NEW.prioridad
    WHEN 'alta'  THEN interval '4 hours'
    WHEN 'media' THEN interval '24 hours'
    ELSE              interval '72 hours'
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_ticket_sla ON ops.ticket_soporte;
CREATE TRIGGER trg_ticket_sla
  BEFORE INSERT ON ops.ticket_soporte
  FOR EACH ROW EXECUTE FUNCTION ops.fn_set_ticket_sla();
```

---

### PASO 3 — Agregar tipos TypeScript

En el archivo `src/features/admin-institucional/types.ts`, agregar al final:

```typescript
// ── Soporte técnico ──────────────────────────────────────────────────────────

export interface TicketMensaje {
  id: string;
  ticket_id: string;
  autor_id: string;
  tipo_autor: 'usuario' | 'agente';
  contenido: string;
  adjunto_url: string | null;
  leido: boolean;
  created_at: string;
  // enriquecido
  autor_nombre?: string;
}

export interface SoporteMetrics {
  totalAbiertos: number;
  totalEnCurso: number;
  resueltos_hoy: number;
  sla_vencidos: number;
  tiempo_respuesta_promedio_min: number;
}
```

---

### PASO 4 — Agregar funciones al servicio

En el archivo `src/features/admin-institucional/services/adminService.ts`,
agregar al final las siguientes funciones:

```typescript
// ============================================================
// SOPORTE TÉCNICO — funciones para el dashboard de agentes
// ============================================================

/** Métricas del dashboard de soporte */
export async function getSoporteMetrics(): Promise<SoporteMetrics> {
  const hoyInicio = new Date();
  hoyInicio.setHours(0, 0, 0, 0);

  const [abiertos, enCurso, resueltosHoy, vencidos] = await Promise.all([
    s('ops')
      .from('ticket_soporte')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'abierto'),
    s('ops')
      .from('ticket_soporte')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'en_curso'),
    s('ops')
      .from('ticket_soporte')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'resuelto')
      .gte('resuelto_at', hoyInicio.toISOString()),
    s('ops')
      .from('ticket_soporte')
      .select('id', { count: 'exact', head: true })
      .in('estado', ['abierto', 'en_curso'])
      .lt('sla_vence_at', new Date().toISOString()),
  ]);

  return {
    totalAbiertos: abiertos.count ?? 0,
    totalEnCurso: enCurso.count ?? 0,
    resueltos_hoy: resueltosHoy.count ?? 0,
    sla_vencidos: vencidos.count ?? 0,
    tiempo_respuesta_promedio_min: 0, // calcular en siguiente iteración
  };
}

/** Cola de tickets asignados al agente actual o sin asignar */
export async function getTicketsCola(): Promise<TicketAdmin[]> {
  const { data } = await s('ops')
    .from('ticket_soporte')
    .select('*')
    .in('estado', ['abierto', 'en_curso'])
    .order('prioridad', { ascending: false }) // alta primero
    .order('created_at', { ascending: true }); // más antiguo primero

  const tickets = (data ?? []) as any[];
  if (tickets.length === 0) return [];

  const ids = [...new Set(tickets.map((t) => t.usuario_id))];
  const { data: usuarios } = await s('identity')
    .from('usuario_base')
    .select('id, nombre, institutional_email, rol')
    .in('id', ids);
  const userMap: Record<string, any> = {};
  for (const u of (usuarios ?? []) as any[]) userMap[u.id] = u;

  return tickets.map((t) => ({
    ...t,
    nombre_usuario: userMap[t.usuario_id]?.nombre ?? 'Desconocido',
    email_usuario: userMap[t.usuario_id]?.institutional_email ?? '',
    rol_usuario: userMap[t.usuario_id]?.rol ?? '',
  }));
}

/** Historial de mensajes de un ticket */
export async function getTicketMensajes(ticketId: string): Promise<TicketMensaje[]> {
  const { data } = await s('ops')
    .from('ticket_mensaje')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('created_at', { ascending: true });

  const rows = (data ?? []) as any[];
  if (rows.length === 0) return [];

  const autorIds = [...new Set(rows.map((r) => r.autor_id))];
  const { data: autores } = await s('identity')
    .from('usuario_base')
    .select('id, nombre')
    .in('id', autorIds);
  const autorMap: Record<string, string> = {};
  for (const a of (autores ?? []) as any[]) autorMap[a.id] = a.nombre;

  return rows.map((r) => ({ ...r, autor_nombre: autorMap[r.autor_id] ?? 'Usuario' }));
}

/** Enviar mensaje en un ticket */
export async function enviarMensajeTicket(
  ticketId: string,
  autorId: string,
  contenido: string,
  tipoAutor: 'usuario' | 'agente',
) {
  return s('ops').from('ticket_mensaje').insert({
    ticket_id: ticketId,
    autor_id: autorId,
    tipo_autor: tipoAutor,
    contenido,
  });
}

/** Asignar ticket al agente actual */
export async function asignarTicket(ticketId: string, agenteId: string, agenteNombre: string) {
  return s('ops')
    .from('ticket_soporte')
    .update({
      asignado_a: agenteId,
      asignado_nombre: agenteNombre,
      estado: 'en_curso',
      updated_at: new Date().toISOString(),
    })
    .eq('id', ticketId);
}

/** Marcar mensajes de un ticket como leídos */
export async function marcarMensajesLeidos(ticketId: string) {
  return s('ops')
    .from('ticket_mensaje')
    .update({ leido: true })
    .eq('ticket_id', ticketId)
    .eq('leido', false);
}
```

---

### PASO 5 — Crear el guard de ruta para agentes

En `src/app/routes.tsx`, agregar un nuevo guard antes de las rutas:

```typescript
/** Requiere nivel_admin = 'soporte' | 'general' */
function RequireSoporte({ children }: { children: ReactNode }) {
  const { session, loading, nivelAdmin } = useSession();
  if (loading) return <FullscreenSpinner />;
  if (!session) return <Navigate to="/auth" replace />;
  // 'general' también puede acceder (super admin)
  if (nivelAdmin !== 'soporte' && nivelAdmin !== 'general') {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}
```

Luego agregar la ruta en el árbol de Routes:

```tsx
{
  /* ── Dashboard Soporte ──────────────────────────── */
}
<Route
  path='/soporte'
  element={
    <RequireSoporte>
      <SoporteShell />
    </RequireSoporte>
  }
>
  <Route index element={<Navigate to='dashboard' replace />} />
  <Route path='dashboard' element={<SoporteDashboardPage />} />
  <Route path='tickets' element={<SoporteTicketsPage />} />
  <Route path='tickets/:id' element={<SoporteTicketDetallePage />} />
</Route>;
```

También actualizar `RedirectIfAuth` para redirigir agentes al dashboard de soporte:

```typescript
function RedirectIfAuth({ children }: { children: ReactNode }) {
  const { session, loading, nivelAdmin } = useSession();
  if (loading) return <FullscreenSpinner />;
  if (session) {
    if (nivelAdmin === 'general' || nivelAdmin === 'universitario') return <Navigate to="/admin-panel" replace />;
    if (nivelAdmin === 'soporte') return <Navigate to="/soporte" replace />;
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}
```

---

### PASO 6 — Actualizar SessionProvider

Verificar que en `src/app/providers/SessionProvider.tsx`, el tipo `NivelAdmin`
ya incluya `'soporte'`. Si no, actualizarlo:

```typescript
// En src/features/admin-institucional/types.ts
export type NivelAdmin = 'universitario' | 'general' | 'soporte';
```

Y en `SessionProvider.tsx`, asegurarse de que el fetch del perfil incluya
el valor `'soporte'` como válido (normalmente ya funciona si el tipo está correcto).

---

### PASO 7 — Crear el Shell de Soporte

Crear el archivo `src/features/soporte/view/SoporteShell.tsx`:

```tsx
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSession } from '../../../app/providers/SessionProvider';
import { Logo } from '../../../shared/components/Logo';
import { HomeIcon, ClipboardIcon, LogOutIcon } from '../../../shared/components/Icon';
import { Avatar } from '../../../shared/components/Avatar';

const NAV = [
  { to: 'dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: 'tickets', label: 'Cola de Tickets', icon: ClipboardIcon },
];

export function SoporteShell() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };
  const nombre = (user?.user_metadata?.nombre as string) ?? user?.email ?? 'Agente';

  return (
    <div className='flex h-full bg-[var(--c-bg)]'>
      <aside className='flex w-52 shrink-0 flex-col border-r border-[var(--c-border)] bg-[var(--c-bg-soft)]'>
        <div className='flex h-14 items-center gap-2.5 border-b border-[var(--c-border)] px-4'>
          <Logo size={22} />
          <div className='leading-none'>
            <p className='text-[11px] font-extrabold tracking-tight'>UniChat</p>
            <p className='text-[9px] font-semibold uppercase tracking-widest text-[var(--c-warning)]'>
              Soporte
            </p>
          </div>
        </div>
        <nav className='flex-1 overflow-y-auto px-2 py-3 space-y-0.5'>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  'flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13px] font-medium transition-colors',
                  isActive
                    ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
                    : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                ].join(' ')
              }
            >
              <Icon size={15} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className='border-t border-[var(--c-border)] p-3 space-y-2'>
          <div className='flex items-center gap-2'>
            <Avatar name={nombre} size={30} />
            <div className='min-w-0 flex-1'>
              <p className='truncate text-xs font-semibold'>{nombre}</p>
              <p className='truncate text-[10px] text-[var(--c-text-subtle)]'>{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className='flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-danger)]'
          >
            <LogOutIcon size={13} /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className='flex min-w-0 flex-1 flex-col overflow-auto'>
        <Outlet />
      </main>
    </div>
  );
}
```

---

### PASO 8 — Crear SoporteDashboardPage

Crear `src/features/soporte/view/SoporteDashboardPage.tsx`.

Esta página debe tener:

**Fila de métricas (4 tarjetas):**

- Tickets abiertos (sin asignar o asignados)
- Tickets en curso
- Resueltos hoy
- SLA vencidos (en rojo si > 0)

**Gráfico de tickets por categoría (barras):**

- Usar el mismo mini-chart de barras de progreso relativa que usa AdminReportesPage
- Categorías: Técnico, Académico, Administrativo, General

**Tabla de tickets con SLA próximo a vencer:**

- Mostrar tickets donde `sla_vence_at < NOW() + interval '2 hours'`
- Columnas: asunto, usuario, prioridad, tiempo restante (en rojo si < 1h)
- Botón para ir directamente al ticket

**Código base:**

```tsx
import { useEffect, useState } from 'react';
import { getSoporteMetrics, getTicketsCola } from '../../admin-institucional/services/adminService';
import type { SoporteMetrics, TicketAdmin } from '../../admin-institucional/types';

export function SoporteDashboardPage() {
  const [metrics, setMetrics] = useState<SoporteMetrics | null>(null);
  const [cola, setCola] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getSoporteMetrics(), getTicketsCola()])
      .then(([m, c]) => {
        setMetrics(m);
        setCola(c);
      })
      .finally(() => setLoading(false));
  }, []);

  // Filtrar tickets con SLA próximo a vencer (< 2 horas)
  const porVencer = cola.filter((t) => {
    if (!t.sla_vence_at) return false;
    const diff = new Date(t.sla_vence_at).getTime() - Date.now();
    return diff < 2 * 60 * 60 * 1000; // 2 horas en ms
  });

  return (
    <div className='p-6'>
      <h1 className='mb-6 text-2xl font-bold'>Dashboard de Soporte</h1>
      {/* Aquí van las 4 tarjetas de métricas */}
      {/* Aquí va la tabla de SLA por vencer */}
    </div>
  );
}
```

---

### PASO 9 — Crear SoporteTicketsPage (cola de tickets)

Crear `src/features/soporte/view/SoporteTicketsPage.tsx`.

Diseño: **lista completa + panel de detalle con hilo de mensajes**.

**Panel izquierdo — Cola de tickets:**

- Mismos filtros que AdminTicketsPage (estado, búsqueda, prioridad)
- Añadir filtro por categoría
- Añadir indicador visual de SLA:
  - 🟢 Sin urgencia
  - 🟡 Vence en < 4h
  - 🔴 Vencido

**Panel derecho — Hilo de mensajes:**

- Lista de mensajes cronológica (burbujas como chat)
  - Mensajes del usuario: burbuja izquierda (gris)
  - Mensajes del agente: burbuja derecha (azul primario)
- Textarea para escribir respuesta + botón Enviar
- Al enviar: llama a `enviarMensajeTicket()` y actualiza estado a `en_curso`
- Botón "Tomar ticket" si no está asignado: llama a `asignarTicket()`
- Selector de estado: Abierto / En curso / Resuelto / Cerrado
- Realtime: suscribirse a `ops.ticket_mensaje` filtrado por `ticket_id` para recibir mensajes en vivo

**Código para Realtime (en el componente de detalle):**

```typescript
useEffect(() => {
  if (!selectedTicketId) return;

  const canal = supabase
    .channel(`ticket-${selectedTicketId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'ops',
        table: 'ticket_mensaje',
        filter: `ticket_id=eq.${selectedTicketId}`,
      },
      (payload) => {
        // Agregar el nuevo mensaje al estado
        setMensajes((prev) => [...prev, payload.new as TicketMensaje]);
      },
    )
    .subscribe();

  return () => {
    supabase.removeChannel(canal);
  };
}, [selectedTicketId]);
```

> **Importante:** El cliente `supabase` se importa de `src/shared/lib/supabase.ts`.
> Para la suscripción Realtime NO uses `s('ops')` (el helper de schema),
> usa directamente `supabase.channel(...)`.

---

### PASO 10 — Verificación final

Antes de cerrar el PR, verificar:

- [ ] El usuario `soporte@unichat.edu.pe` puede entrar a `/soporte` pero NO a `/admin-panel`
- [ ] El Super Admin (`admin-general`) puede entrar tanto a `/soporte` como a `/admin-panel`
- [ ] Los tickets creados desde el panel admin (`/admin-panel/tickets`) aparecen en la cola de soporte
- [ ] El hilo de mensajes se actualiza en tiempo real (abrir dos pestañas del navegador)
- [ ] Los tickets con SLA vencido aparecen destacados en el dashboard
- [ ] Al cambiar el estado desde soporte, se refleja en el panel admin y viceversa
- [ ] El botón "Tomar ticket" asigna correctamente el ID y nombre del agente

---

### Estructura final de archivos a crear

```
src/features/soporte/
└── view/
    ├── SoporteShell.tsx            ← Layout con sidebar (Paso 7)
    ├── SoporteDashboardPage.tsx    ← Métricas + SLA (Paso 8)
    └── SoporteTicketsPage.tsx      ← Cola + hilo mensajes + Realtime (Paso 9)
```

Archivos a modificar:

```
src/app/routes.tsx                              ← Agregar rutas /soporte/* (Paso 5)
src/app/providers/SessionProvider.tsx           ← Verificar tipo NivelAdmin (Paso 6)
src/features/admin-institucional/types.ts       ← Agregar TicketMensaje, SoporteMetrics (Paso 3)
src/features/admin-institucional/services/
  adminService.ts                               ← Agregar funciones de soporte (Paso 4)
```

> **Credenciales del agente de prueba:**
> Email: `soporte@unichat.edu.pe` · Contraseña: configurar como secret (`app.soporte_pwd`)
