// Genera diagramas como PNG usando mermaid.ink API
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname);

// ── Mermaid diagrams ─────────────────────────────────────────────────
const DIAGRAMS = {

  '01-arquitectura-general': {
    title: 'Arquitectura General del Sistema',
    mermaid: `graph TB
    subgraph NAVEGADOR["🌐 NAVEGADOR - SPA React"]
        direction TB
        W["Welcome Page"] --> A["Auth Page<br/>Login / Registro"]
        A --> APP["App Shell<br/>Académico / Personal"]
        APP --> ADMIN["Admin Panel<br/>9 secciones"]
    end

    subgraph CAPAS["📦 CAPAS DE LA APLICACIÓN"]
        direction TB
        VIEW["🖥️ VIEW LAYER<br/>Páginas + Componentes<br/>Nunca toca Supabase directamente"]
        HOOKS["🪝 HOOKS LAYER<br/>Estado + Efectos<br/>Conecta views con services"]
        SERVICE["🔧 SERVICE LAYER<br/>adminService.ts (66 funciones)<br/>Única superficie de datos"]
        SHARED["📦 SHARED LAYER<br/>supabase.ts (singleton)<br/>db('schema') multi-schema"]
    end

    subgraph SUPABASE["☁️ SUPABASE BACKEND"]
        direction LR
        PG["PostgREST<br/>REST API"]
        RT["Realtime<br/>WebSocket"]
        AUTH["Auth<br/>JWT"]
        STORE["Storage<br/>S3"]
        EDGE["Edge Functions<br/>Deno"]
    end

    subgraph DB["🗄️ POSTGRESQL 15+"]
        direction LR
        ID["identity<br/>usuarios, perfiles"]
        AC["academic<br/>carreras, ciclos, cursos, grupos"]
        CH["chat<br/>mensajes, conversaciones"]
        SEC["security<br/>auditoría, solicitudes"]
        OP["ops<br/>anuncios, tickets"]
        SO["social<br/>contactos, bloqueos"]
    end

    VIEW --> HOOKS
    HOOKS --> SERVICE
    SERVICE --> SHARED
    SHARED --> PG & RT & AUTH & STORE & EDGE
    PG & RT & AUTH & STORE --> DB

    style NAVEGADOR fill:#0f172a,stroke:#d4a017,color:#e2e8f0
    style CAPAS fill:#1a2535,stroke:#3b82f6,color:#e2e8f0
    style SUPABASE fill:#1a2535,stroke:#22c55e,color:#e2e8f0
    style DB fill:#1a2535,stroke:#d4a017,color:#e2e8f0
    style VIEW fill:#1e293b,stroke:#3b82f6,color:#e2e8f0
    style HOOKS fill:#1e293b,stroke:#a855f7,color:#e2e8f0
    style SERVICE fill:#1e293b,stroke:#22c55e,color:#e2e8f0
    style SHARED fill:#1e293b,stroke:#d4a017,color:#e2e8f0
    style PG fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style RT fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style AUTH fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style STORE fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style EDGE fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0`
  },

  '02-capas-arquitectura': {
    title: 'Patrón de Capas - Flujo de Datos',
    mermaid: `graph LR
    subgraph CAPA1["🖥️ VIEW LAYER"]
        direction TB
        V1["AdminUsersPage"]
        V2["AdminDashboardPage"]
        V3["SettingsModal"]
        V4["AdminReportesPage"]
    end

    subgraph CAPA2["🪝 HOOKS LAYER"]
        direction TB
        H1["useState / useEffect"]
        H2["useCallback"]
        H3["Custom Hooks"]
    end

    subgraph CAPA3["🔧 SERVICE LAYER"]
        direction TB
        S1["getAllUsers()"]
        S2["getDashboardMetrics()"]
        S3["getReportData()"]
        S4["updateUserStatus()"]
    end

    subgraph CAPA4["📦 SHARED LAYER"]
        direction TB
        SH1["supabase.ts<br/>createClient()"]
        SH2["db('schema')<br/>multi-schema"]
    end

    subgraph CAPA5["☁️ SUPABASE"]
        direction TB
        SU1["PostgREST<br/>SELECT/INSERT/UPDATE/DELETE"]
        SU2["PostgreSQL<br/>7 schemas, 30+ tablas"]
    end

    V1 & V2 & V3 & V4 -->|"importa hooks"| H1 & H2 & H3
    H1 & H2 & H3 -->|"importa services"| S1 & S2 & S3 & S4
    S1 & S2 & S3 & S4 -->|"db('schema')"| SH1 & SH2
    SH1 & SH2 -->|"HTTPS / JWT"| SU1
    SU1 -->|"SQL + RLS"| SU2

    style CAPA1 fill:#1e293b,stroke:#3b82f6,color:#bfdbfe
    style CAPA2 fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style CAPA3 fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style CAPA4 fill:#1e293b,stroke:#d4a017,color:#fef3c7
    style CAPA5 fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0

    style V1 fill:#0f172a,stroke:#3b82f6,color:#e2e8f0
    style V2 fill:#0f172a,stroke:#3b82f6,color:#e2e8f0
    style V3 fill:#0f172a,stroke:#3b82f6,color:#e2e8f0
    style V4 fill:#0f172a,stroke:#3b82f6,color:#e2e8f0

    style S1 fill:#0f172a,stroke:#22c55e,color:#e2e8f0
    style S2 fill:#0f172a,stroke:#22c55e,color:#e2e8f0
    style S3 fill:#0f172a,stroke:#22c55e,color:#e2e8f0
    style S4 fill:#0f172a,stroke:#22c55e,color:#e2e8f0`
  },

  '03-roles-guards': {
    title: 'Jerarquía de Roles y Guards de Acceso',
    mermaid: `graph TB
    LOGIN["🔐 /auth - Login"]

    subgraph SUPER["👑 SUPER ADMIN<br/>nivel_admin = 'general'"]
        direction LR
        SA1["Dashboard"]
        SA2["Usuarios (CRUD)"]
        SA3["Auditoría"]
        SA4["Reportes"]
        SA5["Académico"]
        SA6["Tickets"]
        SA7["Anuncios"]
        SA8["Solicitudes"]
        SA9["Voz"]
    end

    subgraph UNI["🏫 ADMIN UNIVERSITARIO<br/>nivel_admin = 'universitario'"]
        direction LR
        UA1["Dashboard"]
        UA2["Académico"]
        UA3["Anuncios"]
        UA4["Solicitudes<br/>(1ra revisión)"]
        UA5["Voz"]
        UA6["Tickets"]
    end

    subgraph USER["👤 USUARIO REGULAR<br/>nivel_admin = NULL"]
        direction LR
        U1["App normal"]
        U2["Settings modal"]
    end

    LOGIN -->|"RequireAdmin"| SUPER
    LOGIN -->|"RequireAdmin"| UNI
    LOGIN -->|"RequireAuth"| USER

    UNI -.->|"RequireSuperAdmin<br/>❌ Redirigido"| SA2
    UNI -.->|"RequireSuperAdmin<br/>❌ Redirigido"| SA3
    UNI -.->|"RequireSuperAdmin<br/>❌ Redirigido"| SA4

    style SUPER fill:#1a1a0a,stroke:#d4a017,color:#fef3c7
    style UNI fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style USER fill:#1a251a,stroke:#22c55e,color:#bbf7d0
    style LOGIN fill:#0f172a,stroke:#a855f7,color:#e9d5ff`
  },

  '04-jerarquia-academica': {
    title: 'Jerarquía Académica - Datos Maestros',
    mermaid: `graph TB
    CARRERA["🏛️ CARRERA<br/>academic.carrera<br/><br/>Ej: Ingeniería de Sistemas<br/>Código: ING-SIS"]

    CICLO["📅 CICLO<br/>academic.ciclo<br/><br/>Ej: 2025-I<br/>Estados: Abierto | Planificado | Cerrado"]

    CURSO["📚 CURSO<br/>academic.curso<br/><br/>Ej: Cálculo I<br/>Créditos: 3<br/>Docente: FK → identity.usuario_base"]

    GRUPO["👥 GRUPO ACADÉMICO<br/>academic.grupo_academico<br/><br/>Ej: Grupo A"]

    MIEMBRO["👤 GRUPO MIEMBRO<br/>academic.grupo_miembro<br/><br/>usuario_id → identity.usuario_base<br/>rol_en_grupo: Alumno | Docente"]

    CARRERA -->|"1:N"| CICLO
    CICLO -->|"1:N"| CURSO
    CURSO -->|"1:N"| GRUPO
    GRUPO -->|"1:N"| MIEMBRO

    style CARRERA fill:#1a2535,stroke:#d4a017,color:#fef3c7
    style CICLO fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style CURSO fill:#1a2535,stroke:#22c55e,color:#bbf7d0
    style GRUPO fill:#1a2535,stroke:#a855f7,color:#e9d5ff
    style MIEMBRO fill:#1a2535,stroke:#f59e0b,color:#fed7aa`
  },

  '05-patron-cross-schema': {
    title: 'Patrón Cross-Schema Split Query',
    mermaid: `sequenceDiagram
    participant UI as 🖥️ AdminAcademicPage
    participant SVC as 🔧 adminService
    participant DB as 🗄️ Supabase/PostgREST

    Note over UI,DB: ❌ PROBLEMA: PostgREST NO soporta JOINs entre schemas

    UI->>SVC: getCursos()

    Note over SVC,DB: ✅ SOLUCIÓN: Split Query Pattern

    SVC->>DB: db('academic').from('curso').select('*')
    DB-->>SVC: cursos[] (con docente_id como UUID)

    SVC->>SVC: Extraer IDs: cursos.map(c => c.docente_id)

    SVC->>DB: db('identity').from('usuario_base').select('id,nombre').in('id', ids)
    DB-->>SVC: docentes[] (id + nombre)

    SVC->>SVC: Merge en memoria:<br/>docenteMap[docente_id] = nombre

    SVC-->>UI: cursos[] con docente_nombre resuelto

    Note over UI,DB: Este patrón se usa en 10+ funciones:<br/>getGrupos, getAnuncios, getTickets, getVoiceChannels...

    rect rgb(26, 37, 53)
        Note right of DB: 🔒 RLS verifica:<br/>identity.is_admin() = true<br/>SECURITY DEFINER
    end`
  },

  '06-flujo-solicitudes': {
    title: 'Flujo de Solicitudes - Doble Nivel de Aprobación',
    mermaid: `graph LR
    USER["👤 Usuario<br/>Solicita eliminación<br/>de su cuenta"]

    TICKET["📝 ops.ticket_soporte<br/>tipo_solicitud: 'eliminacion'<br/>nivel: 'uni'<br/>estado: 'abierto'"]

    UNI["🏫 Admin Universitario<br/>1ra Revisión"]

    UNI_APPROVE["✅ Aprueba<br/>Escala a Super Admin<br/>nivel: 'super'"]
    UNI_REJECT["❌ Rechaza<br/>con motivo<br/>Notifica al usuario"]

    SUPER["👑 Super Admin<br/>Revisión Final"]

    SUPER_APPROVE["✅ Aprueba<br/>Ejecuta acción:<br/>RPC eliminar_usuario_definitivo()<br/>o suspender_usuario()<br/>o reactivar_usuario()"]
    SUPER_REJECT["❌ Rechaza<br/>Notifica al usuario"]

    USER --> TICKET
    TICKET --> UNI
    UNI --> UNI_APPROVE
    UNI --> UNI_REJECT
    UNI_APPROVE --> SUPER
    SUPER --> SUPER_APPROVE
    SUPER --> SUPER_REJECT

    style USER fill:#1a251a,stroke:#22c55e,color:#bbf7d0
    style TICKET fill:#1a2535,stroke:#a855f7,color:#e9d5ff
    style UNI fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style UNI_APPROVE fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style UNI_REJECT fill:#3a1e1e,stroke:#ef4444,color:#fecaca
    style SUPER fill:#1a1a0a,stroke:#d4a017,color:#fef3c7
    style SUPER_APPROVE fill:#1e3a1e,stroke:#22c55e,color:#bbf7d0
    style SUPER_REJECT fill:#3a1e1e,stroke:#ef4444,color:#fecaca`
  },

  '07-sistema-tickets': {
    title: 'Sistema de Tickets de Soporte',
    mermaid: `graph TB
    subgraph INTERFAZ["🖥️ AdminTicketsPage - Panel Dividido"]
        direction LR

        subgraph LEFT["📋 Panel Izquierdo - Lista"]
            L1["🔍 Búsqueda por texto"]
            L2["🎛️ Filtros: Todos | Abiertos | Leídos<br/>En curso | Resueltos | Cerrados"]
            L3["📝 Lista de tickets<br/>Asunto + Usuario + Prioridad + Estado"]
        end

        subgraph RIGHT["📨 Panel Derecho - Detalle"]
            R1["📌 Header: Asunto + Badges<br/>(estado/prioridad/categoría)"]
            R2["📝 Descripción original del usuario"]
            R3["📤 Respuesta admin enviada<br/>(panel azul)"]
            R4["✏️ Textarea para responder"]
            R5["🔄 Cambiar estado:<br/>Abierto→Leído→En curso<br/>→Resuelto→Cerrado"]
        end
    end

    subgraph DB["🗄️ ops.ticket_soporte"]
        D1["id, usuario_id, asunto, descripcion"]
        D2["categoria: técnico | académico | administrativo | general"]
        D3["prioridad: baja | media | alta"]
        D4["estado: abierto | leido | en_curso | resuelto | cerrado"]
        D5["respuesta_admin, created_at, resuelto_at"]
    end

    LEFT --> RIGHT
    RIGHT --> DB

    style INTERFAZ fill:#1a2535,stroke:#3b82f6,color:#e2e8f0
    style LEFT fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style RIGHT fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style DB fill:#1a1a0a,stroke:#d4a017,color:#fef3c7`
  },

  '08-reportes': {
    title: 'Generación de Reportes - 4 Consultas en Paralelo',
    mermaid: `graph TB
    UI["🖥️ AdminReportesPage<br/>📅 Selector de fechas<br/>[Generar reporte]"]

    PARALLEL["⚡ getReportData(desde, hasta)<br/>4 esquemas consultados en paralelo"]

    Q1["identity.usuario_base<br/>COUNT(*) GROUP BY DATE<br/>→ Nuevos usuarios por día"]
    Q2["academic.grupo_academico<br/>COUNT(*) GROUP BY DATE<br/>→ Grupos creados por día"]
    Q3["chat.mensaje<br/>COUNT(*) GROUP BY DATE<br/>→ Mensajes enviados por día"]
    Q4["ops.anuncio_institucional<br/>COUNT(*) GROUP BY DATE<br/>→ Anuncios publicados por día"]

    AGG["📊 AGREGACIÓN POR FECHA<br/>4 tarjetas de resumen<br/>+ Mini gráfico de barras (7 días)"]

    TABLE["📋 TABLA DE ACTIVIDAD DIARIA<br/>Fecha | Usuarios | Grupos | Mensajes | Anuncios<br/>+ Estado del Sistema (Óptimo/Alta/Carga Alta)"]

    CSV["📥 EXPORTAR CSV<br/>unichat-reporte-{desde}-{hasta}.csv"]

    UI --> PARALLEL
    PARALLEL --> Q1 & Q2 & Q3 & Q4
    Q1 & Q2 & Q3 & Q4 --> AGG
    AGG --> TABLE
    TABLE --> CSV

    style UI fill:#1e293b,stroke:#3b82f6,color:#bfdbfe
    style PARALLEL fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style AGG fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style TABLE fill:#1e293b,stroke:#d4a017,color:#fef3c7
    style CSV fill:#1e293b,stroke:#f59e0b,color:#fed7aa`
  },

  '09-seguridad-rls': {
    title: 'Sistema de Seguridad - Row Level Security',
    mermaid: `graph TB
    subgraph CAPA1["🔐 CAPA 1: SUPABASE AUTH (JWT)"]
        JWT["Usuario se autentica → Recibe JWT<br/>Cada request a PostgREST incluye el token<br/>auth.uid() identifica al usuario en RLS"]
    end

    subgraph CAPA2["🛡️ CAPA 2: ROW LEVEL SECURITY"]
        direction LR

        subgraph POLITICAS["Políticas RLS por tabla"]
            P1["identity.usuario_base<br/>SELECT/UPDATE → is_admin()"]
            P2["academic.*<br/>CRUD → is_admin()<br/>SELECT → usuario ve su grupo"]
            P3["ops.ticket_soporte<br/>SELECT/UPDATE → is_admin()<br/>SELECT/INSERT → usuario (suyos)"]
            P4["security.auditoria<br/>SELECT → is_admin()<br/>❌ usuario sin acceso"]
        end
    end

    subgraph CAPA3["⚡ CAPA 3: SECURITY DEFINER"]
        SD["CREATE FUNCTION identity.is_admin()<br/>RETURNS boolean<br/>LANGUAGE sql SECURITY DEFINER<br/><br/>✨ Se ejecuta con privilegios del dueño,<br/>NO del usuario que la llama<br/>→ Puede leer perfil_usuario aunque RLS lo bloquee"]
    end

    JWT --> POLITICAS
    POLITICAS --> SD

    style CAPA1 fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style CAPA2 fill:#1a2535,stroke:#22c55e,color:#bbf7d0
    style CAPA3 fill:#1a1a0a,stroke:#d4a017,color:#fef3c7
    style JWT fill:#1e293b,stroke:#3b82f6,color:#e2e8f0
    style SD fill:#1e293b,stroke:#d4a017,color:#e2e8f0`
  },

  '10-infraestructura-360': {
    title: 'Infraestructura Completa - Visión 360°',
    mermaid: `graph TB
    CDN["🌐 CDN / Nginx<br/>Vite Build<br/>unichat.pe"]

    REACT["⚛️ REACT SPA<br/>17 features<br/>Feature-Based Architecture"]

    subgraph SUPABASE["☁️ SUPABASE BaaS"]
        direction LR
        PG["📡 PostgREST<br/>REST API<br/>SELECT/INSERT/UPDATE/DELETE"]
        RT["🔌 Realtime<br/>WebSocket<br/>postgres_changes"]
        AUTH["🔐 Auth<br/>JWT + OTP<br/>email/password"]
        STORE["📦 Storage<br/>S3-compatible<br/>chat-media, avatars"]
    end

    POSTGRES["🗄️ POSTGRESQL 15+"]

    subgraph SCHEMAS["7 SCHEMAS"]
        direction LR
        S1["identity<br/>usuarios + perfiles"]
        S2["academic<br/>catálogo académico"]
        S3["chat<br/>mensajería"]
        S4["social<br/>relaciones"]
        S5["ops<br/>anuncios + tickets"]
        S6["security<br/>auditoría + solicitudes"]
        S7["public<br/>funciones RPC"]
    end

    EDGE["⚡ EDGE FUNCTIONS (Deno)"]
    EF1["livekit-token<br/>JWT para LiveKit SFU"]
    EF2["scan-file<br/>VirusTotal SHA-256"]

    LIVEKIT["🎙️ LIVEKIT SFU<br/>WebRTC<br/>Voz + Video"]

    CDN --> REACT
    REACT --> PG & RT & AUTH & STORE
    PG & RT & AUTH & STORE --> POSTGRES
    POSTGRES --> SCHEMAS
    REACT --> EDGE
    EDGE --> EF1 & EF2
    EF1 --> LIVEKIT

    style CDN fill:#0f172a,stroke:#38bdf8,color:#e2e8f0
    style REACT fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style SUPABASE fill:#1a2535,stroke:#22c55e,color:#bbf7d0
    style POSTGRES fill:#1a1a0a,stroke:#d4a017,color:#fef3c7
    style SCHEMAS fill:#1e293b,stroke:#d4a017,color:#e2e8f0
    style EDGE fill:#1a2535,stroke:#a855f7,color:#e9d5ff
    style LIVEKIT fill:#1a2535,stroke:#f59e0b,color:#fed7aa`
  },

  '11-modulos-overview': {
    title: 'Mapa de Navegación - Admin Panel',
    mermaid: `graph TB
    ROOT["/admin-panel"]

    DASH["📊 Dashboard<br/>Admin + Super Admin"]

    subgraph ADMIN_M["Módulos Admin Universitario"]
        ACAD["🗂️ Catálogo Académico<br/>Carreras | Ciclos | Cursos | Grupos"]
        ANUN["📢 Anuncios<br/>CRUD + Toggle Activo/Inactivo"]
        SOL["📋 Solicitudes<br/>Eliminación | Suspensión | Reactivación"]
        VOZ["🎤 Canales de Voz<br/>Monitoreo + Activar/Desactivar"]
        TICK["🎫 Tickets de Soporte<br/>Lista + Detalle + Respuesta"]
    end

    subgraph SUPER_M["Módulos Exclusivos 🔒 Super Admin"]
        USERS["🧑‍🎓 Usuarios<br/>CRUD + Roles + Estados"]
        AUDIT["🔐 Auditoría<br/>Logs de acciones del sistema"]
        REP["📊 Reportes<br/>4 categorías + CSV"]
    end

    ROOT --> DASH
    DASH --> ADMIN_M
    DASH --> SUPER_M

    style ROOT fill:#0f172a,stroke:#d4a017,color:#fef3c7
    style DASH fill:#1a2535,stroke:#3b82f6,color:#bfdbfe
    style ADMIN_M fill:#1a2535,stroke:#22c55e,color:#bbf7d0
    style SUPER_M fill:#1a1a0a,stroke:#d4a017,color:#fef3c7
    style ACAD fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style ANUN fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style SOL fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style VOZ fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style TICK fill:#1e293b,stroke:#22c55e,color:#bbf7d0
    style USERS fill:#1e293b,stroke:#d4a017,color:#fef3c7
    style AUDIT fill:#1e293b,stroke:#d4a017,color:#fef3c7
    style REP fill:#1e293b,stroke:#d4a017,color:#fef3c7`
  }
};

// ── Encode for mermaid.ink ────────────────────────────────────────────
function encodeMermaid(mermaidCode) {
  // mermaid.ink uses pako (zlib deflate) + base64url
  const compressed = zlib.deflateSync(Buffer.from(mermaidCode, 'utf-8'));
  const base64 = compressed.toString('base64url');
  return base64;
}

// ── Download PNG ──────────────────────────────────────────────────────
function downloadPNG(url, filepath) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    protocol.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadPNG(res.headers.location, filepath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        fs.writeFileSync(filepath, Buffer.concat(chunks));
        console.log(`  ✅ ${path.basename(filepath)}`);
        resolve();
      });
    }).on('error', reject);
  });
}

// ── Main ──────────────────────────────────────────────────────────────
async function main() {
  console.log('🎨 Generando diagramas profesionales para la exposición...\n');

  for (const [name, diagram] of Object.entries(DIAGRAMS)) {
    console.log(`📊 ${diagram.title}`);
    const encoded = encodeMermaid(diagram.mermaid);
    const url = `https://mermaid.ink/img/${encoded}?type=png`;
    const filepath = path.join(OUT_DIR, `${name}.png`);

    try {
      await downloadPNG(url, filepath);
    } catch (e) {
      console.error(`  ❌ Error: ${e.message}`);
    }

    // Small delay to not hammer the API
    await new Promise(r => setTimeout(r, 500));
  }

  console.log('\n✅ Todos los diagramas generados en:', OUT_DIR);
}

main().catch(console.error);
