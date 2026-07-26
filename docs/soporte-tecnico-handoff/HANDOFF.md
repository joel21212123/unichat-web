# HANDOFF — "Technical Support" Role for UniChat

## Context

This folder contains the result of implementing a new user role, **"Technical
Support"**, in UniChat: a dedicated dashboard styled as a case inbox, tickets
and account requests with live chat (reusing the existing chat system), a
7-character tracking code, automatic assignment, reassignment, automatic
closure after inactivity (3 days), and an account request flow
(suspend/reactivate/delete) that Support forwards to the University Admin for
the final decision. The whole design builds on tables and functions that
**already exist** in the project (`ops.ticket_soporte`, the chat system,
`security.auditoria`, the `identity.usuario_base.rol` /
`identity.perfil_usuario.nivel_admin` roles) — nothing was duplicated, it was
only extended.

It was implemented and tested live against a real Supabase project in
production and against a local development server. Two bugs were found and
fixed during testing (see migrations 6 and 8 below) — they are a necessary
part of the package, not optional.

---

## NEW files (16) — copy as-is

| Path | What it does |
|---|---|
| `src/features/soporte/services/soporteService.ts` | Client: inboxes (tickets/requests/history), stats, agent list, RPC wrappers (mark as read, reassign, close, resolve request), and `crearCasoSoporte`/`getMisCasos` also used from Settings. |
| `src/features/soporte/components/SoporteChatPanel.tsx` | Wraps the ALREADY EXISTING chat hook and components (`useMessages`, `MessageList`, `MessageComposer` from `src/features/chat/`) for the support thread, with read-only mode. |
| `src/features/soporte/view/SoporteShell.tsx` | Support panel layout (own sidebar), same pattern as `AdminShell.tsx`. |
| `src/features/soporte/view/SoporteDashboardPage.tsx` | Support dashboard summary/statistics. |
| `src/features/soporte/view/SoporteTicketsPage.tsx` | Ticket inbox, detail view with embedded chat, reassign, close. |
| `src/features/soporte/view/SoporteSolicitudesPage.tsx` | Account request inbox, approve/reject, forward. |
| `src/features/soporte/view/SoporteHistorialPage.tsx` | List of resolved cases (read-only). |
| `src/features/admin/view/AdminSolicitudesDerivadasPage.tsx` | New University Admin panel page: requests forwarded by Support (suspension/reactivation/deletion), final decision. |
| `supabase/migrations/20260713220000_soporte_role_and_ticket_schema.sql` | Base schema (see detail below). |
| `supabase/migrations/20260713220100_soporte_rls_policies.sql` | RLS policies (see detail below — **contains a bug fixed in migration 8, not retroactively fixed here, read it anyway**). |
| `supabase/migrations/20260713220200_soporte_storage_policies.sql` | Storage policy for support chat attachments. |
| `supabase/migrations/20260713220300_soporte_rpcs.sql` | RPCs — **note: they are created in the `ops` schema, migration 8 moves them to `public`. Apply them in order anyway, it's necessary for the change history.** |
| `supabase/migrations/20260713220400_soporte_pgcron.sql` | Installs/enables `pg_cron` and schedules the 2 jobs (auto-close of tickets, deriving expired deletions). |
| `supabase/migrations/20260713220500_soporte_allow_rol_check.sql` | **Critical fix**: `identity.usuario_base` had a `CHECK` that did NOT allow the value `'Soporte'` — without this migration no one can be assigned to the role. |
| `supabase/migrations/20260713221000_soporte_fix_rls_recursion.sql` | **Critical fix**: an RLS policy caused infinite recursion in `chat.conversacion_miembro`, breaking profile loading for **all** users (not just support). Introduces `chat.is_conversacion_soporte()` (SECURITY DEFINER) to break the cycle. |
| `supabase/migrations/20260713221500_soporte_rpcs_move_to_public.sql` | **Critical fix**: PostgREST/Supabase only exposes functions living in the `public` schema via `supabase.rpc()` (same as the pre-existing RPCs `eliminar_usuario_definitivo`, etc.). The 7 client-facing RPCs are recreated in `public` and the duplicate copies in `ops` are dropped. |

## MODIFIED files (10) — review the diff, don't overwrite blindly

| Path | What changed in each modified file |
|---|---|
| `src/app/providers/SessionProvider.tsx` | Adds `rol` (from `identity.usuario_base.rol`) to the session context — previously only exposed `nivelAdmin`. `fetchProfile` now runs a second query in parallel. |
| `src/app/routes.tsx` | New `RequireSoporte` guard, `RedirectIfAuth` now prioritizes `rol==='Soporte' → /soporte-panel`, and a new `/soporte-panel/*` route branch + import and route for `AdminSolicitudesDerivadasPage` under `/admin-panel`. |
| `src/features/admin-institucional/services/adminService.ts` | `enrichTickets` goes from private to **exported**; `getSolicitudesDerivadas`, `resolverSolicitudDerivada`, `resolverEliminacionDerivada` are added. Nothing existing is modified. |
| `src/features/admin-institucional/types.ts` | `RolUsuario` gains `'Soporte'`; `TicketAdmin` gains the new support fields (`estado_soporte`, `via_soporte`, `codigo_seguimiento`, `asignado_a` already existed, `reasignado_de`, `leido_en`, `ultima_actividad_usuario_at`, `derivado_admin_uni*`, `eliminacion_ejecuta_en`, `conversacion_id`, `carrera_usuario`); new `EstadoSoporte` type. |
| `src/features/admin/view/AdminShell.tsx` | One new line in `UNI_NAV`: "Support Requests" entry (only visible to University Admin, not Super Admin). |
| `src/features/admin/view/AdminUsersPage.tsx` | Adds the "Technical Support" option to the role `<select>` and to the `ROL_LABEL`/`LABEL_TO_ROL`/`ROLES_DB` maps. The `updateUserRole` function (in adminService) was NOT touched — it already worked for any new role. |
| `src/features/settings/SettingsModal.tsx` | Big change: the "Technical support" and "Account requests" sections (inside User Settings) go from simple forms to having Active/History tabs, tracking code, read indicator, and embedded chat (`SoporteChatPanel`). The nav entries for those 2 sections are hidden if the user is NOT a Student/Teacher (uses `useMyProfile()`, already imported before). Creating a ticket/request goes from a direct INSERT to calling the `crear_caso_soporte` RPC. |
| `src/features/profile/service.ts` | The `rol` field type in `UserProfile` and `MyProfile` gains `'Soporte'`. No logic changes. |
| `src/shared/types/database.ts` | The `Rol` type gains `'Soporte'`. No logic changes. |
| `src/styles/global.css` | New `body[data-context='soporte']` block (teal accent), same pattern as the existing `academico`/`personal`/`superadmin` blocks — doesn't modify any existing block. |

---

## Migrations — why the order matters

Migrations 1–5 (`220000`…`220400`) are the original design. Migrations 6 and 8
(`220500` and `221500`) are **fixes discovered during real testing** on top of
that same design — if you skip them or apply them out of order, the Support
role becomes unusable (no one can be assigned, or the frontend can't find the
RPCs). Migration 7 (`221000`) fixes an RLS bug that **breaks profile loading
for ALL users in the system**, not just support — it's the most critical one
to apply if this code is already in any shared environment.

Before applying in real production, run on each one:
`get_advisors(type: security)` (or the Supabase Advisor equivalent) after
applying them, to confirm no RLS hole was reopened.

---

## Assumptions about the target project

This feature **extends** a schema that must already exist as-is in the
destination Supabase project:

- `identity.usuario_base` (`rol` TEXT column with CHECK, no enum), `identity.perfil_usuario` (`nivel_admin` TEXT CHECK 'universitario'/'general')
- `ops.ticket_soporte` (tickets AND account requests in the same table, discriminated by `tipo_solicitud`)
- `chat.conversacion` / `conversacion_miembro` / `mensaje` / `mensaje_lectura` with RLS already active
- `security.auditoria`
- Functions `public.eliminar_usuario_definitivo`, `public.suspender_usuario`, `public.reactivar_usuario`, `identity.is_admin()`
- `chat-media` Storage bucket

If the destination project differs from this (for example it has an older or
newer version of these tables), **don't apply the migrations blindly** —
first check whether the column names match.

---

## Functional verification (do in staging before production)

1. Assign the "Technical Support" role to a test user from the Admin panel → Users.
2. Log in with that user → should land on `/soporte-panel`, with no access to `/app` or `/admin-panel`.
3. With another user (Student/Teacher), create a ticket from Settings → Technical support.
4. As a support agent, open the ticket → it self-assigns, the 7-character code appears in the chat.
5. Reply from both sides, attach a file.
6. Reassign to a second test agent → the first one can no longer reply, only view.
7. Close the ticket → the composer is disabled on both sides.
8. Test a suspension request: approve it in support → it should appear in University Admin → "Support Requests" → approve it there → verify the user is now `Suspended`.
9. Manually run `SELECT ops.soporte_auto_cerrar_inactivos();` and `SELECT ops.cron_derivar_eliminaciones_vencidas();` to validate the logic without waiting for the real time windows.
