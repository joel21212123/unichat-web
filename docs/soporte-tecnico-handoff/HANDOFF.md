# HANDOFF — Rol "Soporte Técnico" para Unichat

## Prompt para la IA/dev que integre esto

```
Estoy integrando una feature ya implementada y probada ("Rol Soporte Técnico") al
repositorio real de Unichat (unichat-web, React + TypeScript + Vite + Supabase).
Esta carpeta contiene TODOS los archivos que hay que copiar o revisar, respetando
exactamente la misma ruta relativa que ya tienen aquí (todo cuelga de src/ y
supabase/migrations/, igual que en el repo real).

Hazlo en este orden:

1. Lee primero este HANDOFF.md completo antes de tocar nada.
2. Aplica las 8 migraciones SQL de supabase/migrations/ contra el proyecto Supabase
   real, EN ORDEN ASCENDENTE por nombre de archivo (ya están numeradas por timestamp,
   no las reordenes). Son producción: muestra el SQL y confirma antes de aplicar cada
   una si el proyecto tiene esa política. Lee la sección "Migraciones" de este archivo
   para el detalle de qué hace cada una y por qué el orden importa.
3. Para los 16 archivos NUEVOS (listados abajo): cópialos tal cual a la ruta indicada
   en el repo real. Son un módulo autocontenido, no deberían chocar con nada existente.
4. Para los 10 archivos MODIFICADOS (listados abajo): NO los sobrescribas a ciegas.
   Estos archivos salieron de una rama de trabajo que ya tenía otros cambios sin
   commitear ANTES de que empezara esta feature (no relacionados a Soporte Técnico).
   Por lo tanto el contenido de esta carpeta puede incluir cambios ajenos a esta
   feature. Para cada uno: abre un diff contra la versión actual del repo real,
   identifica SOLO los cambios relacionados a "soporte"/"Soporte"/rol Soporte/RLS de
   soporte, y aplica solo esos. La sección "Qué cambió en cada archivo modificado"
   de este documento te dice exactamente qué buscar en cada uno.
5. Verifica que el proyecto Supabase de destino YA tenga (esta feature no los crea,
   asume que existen): schemas identity/chat/ops/security/academic con las tablas
   usuario_base, perfil_usuario, ticket_soporte, conversacion, conversacion_miembro,
   mensaje, mensaje_lectura, auditoria; y las funciones public.eliminar_usuario_definitivo,
   public.suspender_usuario, public.reactivar_usuario, identity.is_admin(). Si el
   proyecto destino no tiene esto (por ejemplo es un Supabase distinto, más nuevo o
   más viejo), PARA y avisa — esta feature no es standalone, extiende ese esquema base.
6. Después de aplicar todo, corre `npm run build` (o `pnpm build`) y arregla cualquier
   error de import antes de dar por terminado.
7. Sigue la sección "Verificación funcional" de este documento para probar el flujo
   completo en un entorno de staging antes de mandar a producción real.

No inventes rutas ni archivos que no estén listados aquí. Si algo no cuadra con el
repo real (un archivo modificado no existe, una tabla no existe, etc.), detente y
pregunta en vez de improvisar.
```

---

## Contexto

Esta carpeta es el resultado de implementar un nuevo rol de usuario, **"Soporte
Técnico"**, en Unichat: dashboard propio tipo bandeja de casos, tickets y
solicitudes de cuenta con chat en vivo (reutilizando el sistema de chat
existente), código de seguimiento de 7 caracteres, asignación automática,
reasignación, cierre automático por inactividad (3 días), y un flujo de
solicitudes de cuenta (suspender/reactivar/eliminar) que Soporte deriva a Admin
Universitario para la decisión final. Todo el diseño se apoya en tablas y
funciones que **ya existen** en el proyecto (`ops.ticket_soporte`, el sistema de
chat, `security.auditoria`, los roles `identity.usuario_base.rol` /
`identity.perfil_usuario.nivel_admin`) — no se duplicó nada, solo se extendió.

Fue implementado y probado en vivo contra el proyecto Supabase real del
usuario (`ueqoueedzdjgzhfkpfyo`) y contra su servidor de desarrollo local. Dos
bugs se encontraron y arreglaron durante las pruebas (ver migraciones 6 y 8 más
abajo) — son parte necesaria del paquete, no opcionales.

---

## Archivos NUEVOS (16) — copiar tal cual

| Ruta | Qué hace |
|---|---|
| `src/features/soporte/services/soporteService.ts` | Cliente: bandejas (tickets/solicitudes/historial), stats, lista de agentes, wrappers de las RPCs (marcar leído, reasignar, cerrar, resolver solicitud), y `crearCasoSoporte`/`getMisCasos` usados también desde Configuración. |
| `src/features/soporte/components/SoporteChatPanel.tsx` | Envuelve el hook y componentes de chat YA EXISTENTES (`useMessages`, `MessageList`, `MessageComposer` de `src/features/chat/`) para el hilo de soporte, con modo solo-lectura. |
| `src/features/soporte/view/SoporteShell.tsx` | Layout del panel de soporte (sidebar propio), mismo patrón que `AdminShell.tsx`. |
| `src/features/soporte/view/SoporteDashboardPage.tsx` | Resumen/estadísticas del dashboard de soporte. |
| `src/features/soporte/view/SoporteTicketsPage.tsx` | Bandeja de tickets (inbox), detalle con chat embebido, reasignar, cerrar. |
| `src/features/soporte/view/SoporteSolicitudesPage.tsx` | Bandeja de solicitudes de cuenta, aprobar/rechazar, derivar. |
| `src/features/soporte/view/SoporteHistorialPage.tsx` | Lista de casos resueltos (solo lectura). |
| `src/features/admin/view/AdminSolicitudesDerivadasPage.tsx` | Nueva página del panel de Admin Universitario: solicitudes derivadas por Soporte (suspensión/reactivación/eliminación), decisión final. |
| `supabase/migrations/20260713220000_soporte_role_and_ticket_schema.sql` | Esquema base (ver detalle abajo). |
| `supabase/migrations/20260713220100_soporte_rls_policies.sql` | Políticas RLS (ver detalle abajo — **contiene un bug corregido en la migración 8, no se arregló retroactivamente aquí, léelo igual**). |
| `supabase/migrations/20260713220200_soporte_storage_policies.sql` | Política de storage para adjuntos de chat de soporte. |
| `supabase/migrations/20260713220300_soporte_rpcs.sql` | RPCs — **ojo: quedan creadas en schema `ops`, la migración 8 las mueve a `public`. Aplícalas en orden igual, es necesario para el historial de cambios.** |
| `supabase/migrations/20260713220400_soporte_pgcron.sql` | Instala/activa `pg_cron` y programa los 2 jobs (auto-cierre de tickets, derivación de eliminaciones vencidas). |
| `supabase/migrations/20260713220500_soporte_allow_rol_check.sql` | **Fix crítico**: `identity.usuario_base` tenía un `CHECK` que NO permitía el valor `'Soporte'` — sin esta migración nadie puede ser asignado al rol. |
| `supabase/migrations/20260713221000_soporte_fix_rls_recursion.sql` | **Fix crítico**: una política RLS causaba recursión infinita en `chat.conversacion_miembro`, rompiendo la carga de perfil de **todos** los usuarios (no solo soporte). Introduce `chat.is_conversacion_soporte()` (SECURITY DEFINER) para cortar el ciclo. |
| `supabase/migrations/20260713221500_soporte_rpcs_move_to_public.sql` | **Fix crítico**: PostgREST/Supabase solo expone vía `supabase.rpc()` funciones que viven en el schema `public` (igual que las RPCs preexistentes `eliminar_usuario_definitivo`, etc.). Las 7 RPCs client-facing se recrean en `public` y se borran las copias duplicadas en `ops`. |

## Archivos MODIFICADOS (10) — revisar diff, no sobrescribir a ciegas

| Ruta | Qué cambió en cada archivo modificado |
|---|---|
| `src/app/providers/SessionProvider.tsx` | Se agrega `rol` (de `identity.usuario_base.rol`) al contexto de sesión — antes solo exponía `nivelAdmin`. `fetchProfile` ahora hace una segunda consulta en paralelo. |
| `src/app/routes.tsx` | Nuevo guard `RequireSoporte`, `RedirectIfAuth` ahora prioriza `rol==='Soporte' → /soporte-panel`, y nueva rama de rutas `/soporte-panel/*` + import y ruta de `AdminSolicitudesDerivadasPage` bajo `/admin-panel`. |
| `src/features/admin-institucional/services/adminService.ts` | `enrichTickets` pasa de privada a **exportada**; se agregan `getSolicitudesDerivadas`, `resolverSolicitudDerivada`, `resolverEliminacionDerivada`. Nada existente se modifica. |
| `src/features/admin-institucional/types.ts` | `RolUsuario` gana `'Soporte'`; `TicketAdmin` gana los campos nuevos de soporte (`estado_soporte`, `via_soporte`, `codigo_seguimiento`, `asignado_a` ya existía, `reasignado_de`, `leido_en`, `ultima_actividad_usuario_at`, `derivado_admin_uni*`, `eliminacion_ejecuta_en`, `conversacion_id`, `carrera_usuario`); nuevo tipo `EstadoSoporte`. |
| `src/features/admin/view/AdminShell.tsx` | Una línea nueva en `UNI_NAV`: entrada "Solicitudes de Soporte" (solo visible para Admin Universitario, no Super Admin). |
| `src/features/admin/view/AdminUsersPage.tsx` | Se agrega la opción "Soporte Técnico" al `<select>` de rol y a los mapas `ROL_LABEL`/`LABEL_TO_ROL`/`ROLES_DB`. La función `updateUserRole` (en adminService) NO se tocó — ya funcionaba para cualquier rol nuevo. |
| `src/features/settings/SettingsModal.tsx` | Cambio grande: las secciones "Soporte técnico" y "Solicitudes de cuenta" (dentro de Configuración del usuario) pasan de ser formularios simples a tener pestañas Activos/Historial, código de seguimiento, indicador de leído, y el chat embebido (`SoporteChatPanel`). Las entradas de nav de esas 2 secciones se ocultan si el usuario NO es Alumno/Docente (usa `useMyProfile()`, ya importado antes). La creación de ticket/solicitud pasa de un INSERT directo a llamar la RPC `crear_caso_soporte`. |
| `src/features/profile/service.ts` | El tipo del campo `rol` en `UserProfile` y `MyProfile` gana `'Soporte'`. Sin cambios de lógica. |
| `src/shared/types/database.ts` | El tipo `Rol` gana `'Soporte'`. Sin cambios de lógica. |
| `src/styles/global.css` | Nuevo bloque `body[data-context='soporte']` (acento teal), mismo patrón que los bloques `academico`/`personal`/`superadmin` que ya existen — no modifica ningún bloque existente. |

---

## Migraciones — por qué el orden importa

Las migraciones 1–5 (`220000`…`220400`) son el diseño original. Las migraciones
6 y 8 (`220500` y `221500`) son **fixes descubiertos en pruebas reales** sobre
ese mismo diseño — si las saltas o las aplicas fuera de orden, el rol Soporte
queda inutilizable (nadie se puede asignar, o el frontend no encuentra las
RPCs). La migración 7 (`221000`) arregla un bug de RLS que **rompe la carga de
perfil de TODOS los usuarios del sistema**, no solo de soporte — es la más
crítica de aplicar si este código ya está en algún ambiente compartido.

Antes de aplicar en producción real, correr en cada una:
`get_advisors(type: security)` (o el equivalente del Supabase Advisor) después
de aplicarlas, para confirmar que no se reabrió ningún hueco de RLS.

---

## Supuestos sobre el proyecto destino

Esta feature **extiende** un esquema que ya debe existir tal cual en el
Supabase de destino:

- `identity.usuario_base` (columna `rol` TEXT con CHECK, sin enum), `identity.perfil_usuario` (`nivel_admin` TEXT CHECK 'universitario'/'general')
- `ops.ticket_soporte` (tickets Y solicitudes de cuenta en la misma tabla, discriminadas por `tipo_solicitud`)
- `chat.conversacion` / `conversacion_miembro` / `mensaje` / `mensaje_lectura` con RLS ya activo
- `security.auditoria`
- Funciones `public.eliminar_usuario_definitivo`, `public.suspender_usuario`, `public.reactivar_usuario`, `identity.is_admin()`
- Bucket de Storage `chat-media`

Si el proyecto destino difiere de esto (por ejemplo tiene una versión más
vieja o más nueva de esas tablas), **no apliques las migraciones a ciegas** —
revisa primero si los nombres de columna coinciden.

---

## Verificación funcional (hacer en staging antes de producción)

1. Asignar rol "Soporte Técnico" a un usuario de prueba desde el panel de Admin → Usuarios.
2. Iniciar sesión con ese usuario → debe aterrizar en `/soporte-panel`, sin acceso a `/app` ni `/admin-panel`.
3. Con otro usuario (Alumno/Docente), crear un ticket desde Configuración → Soporte técnico.
4. Como agente de soporte, abrir el ticket → se autoasigna, aparece el código de 7 caracteres en el chat.
5. Responder desde ambos lados, adjuntar un archivo.
6. Reasignar a un segundo agente de prueba → el primero ya no puede responder, solo ver.
7. Cerrar el ticket → el composer se deshabilita en ambos lados.
8. Probar una solicitud de suspensión: aprobarla en soporte → debe aparecer en Admin Universitario → "Solicitudes de Soporte" → aprobar ahí → verificar que el usuario quedó `Suspendido`.
9. Ejecutar manualmente `SELECT ops.soporte_auto_cerrar_inactivos();` y `SELECT ops.cron_derivar_eliminaciones_vencidas();` para validar la lógica sin esperar los plazos reales.
