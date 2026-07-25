// Genera PNG usando mermaid.ink con base64 simple (sin pako)
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = __dirname;

const DIAGRAMS = [
  {
    name: '01-arquitectura-general',
    code: `graph TB
    NAV["🌐 NAVEGADOR - SPA React 19"]
    CAPAS["📦 Capas de la App - View→Hooks→Service→Shared"]
    SB["☁️ SUPABASE BaaS - PostgREST + Realtime + Auth + Storage"]
    DB["🗄️ PostgreSQL 15+ - 7 Schemas"]
    EF["⚡ Edge Functions - Deno"]
    LK["🎙️ LiveKit SFU - Voz/Video"]
    NAV --> CAPAS --> SB --> DB
    SB --> EF --> LK`
  },
  {
    name: '02-capas',
    code: `graph LR
    V["🖥️ VIEW LAYER\\nPáginas + Componentes"]
    H["🪝 HOOKS LAYER\\nEstado + Efectos"]
    S["🔧 SERVICE LAYER\\n66 funciones"]
    SH["📦 SHARED LAYER\\nsupabase.ts"]
    SU["☁️ SUPABASE\\nPostgREST"]
    V -->|importa| H -->|importa| S -->|db schema| SH -->|HTTPS JWT| SU`
  },
  {
    name: '03-roles',
    code: `graph TB
    LOGIN["🔐 /auth - Login"]
    SUPER["👑 SUPER ADMIN\\nnivel_admin = general\\nTODO: usuarios, auditoría, reportes"]
    UNI["🏫 ADMIN UNIVERSITARIO\\nnivel_admin = universitario\\nDashboard, académico, anuncios\\nsolicitudes, voz, tickets"]
    USER["👤 USUARIO REGULAR\\nnivel_admin = NULL\\nSolo app normal"]
    LOGIN --> SUPER & UNI & USER
    UNI -.->|"❌ RequireSuperAdmin"| SUPER`
  },
  {
    name: '04-mapa-admin',
    code: `graph TB
    ROOT["/admin-panel"]
    DASH["📊 Dashboard"]
    ACAD["🗂️ Catálogo Académico"]
    ANUN["📢 Anuncios"]
    SOL["📋 Solicitudes"]
    VOZ["🎤 Canales de Voz"]
    TICK["🎫 Tickets"]
    USERS["🔒 Usuarios - Solo Super Admin"]
    AUDIT["🔒 Auditoría - Solo Super Admin"]
    REP["🔒 Reportes - Solo Super Admin"]
    ROOT --> DASH
    DASH --> ACAD & ANUN & SOL & VOZ & TICK
    DASH --> USERS & AUDIT & REP`
  },
  {
    name: '05-jerarquia-academica',
    code: `graph TB
    CARRERA["🏛️ CARRERA\\nacademic.carrera\\nEj: Ing. de Sistemas"]
    CICLO["📅 CICLO\\nacademic.ciclo\\nEj: 2025-I"]
    CURSO["📚 CURSO\\nacademic.curso\\nEj: Cálculo I · 3 créditos"]
    GRUPO["👥 GRUPO\\nacademic.grupo_academico\\nEj: Grupo A"]
    MIEMBRO["👤 MIEMBRO\\nacademic.grupo_miembro\\nrol: Alumno | Docente"]
    CARRERA -->|1:N| CICLO -->|1:N| CURSO -->|1:N| GRUPO -->|1:N| MIEMBRO`
  },
  {
    name: '06-cross-schema',
    code: `sequenceDiagram
    participant UI as AdminAcademicPage
    participant SVC as adminService
    participant DB as PostgREST
    Note over UI,DB: PostgREST NO soporta JOINs entre schemas
    UI->>SVC: getCursos()
    SVC->>DB: db(academic).from(curso).select(*)
    DB-->>SVC: cursos[] con docente_id UUID
    SVC->>SVC: Extraer IDs únicos
    SVC->>DB: db(identity).from(usuario_base).select(id,nombre).in(id,ids)
    DB-->>SVC: docentes[] id + nombre
    SVC->>SVC: Merge en memoria
    SVC-->>UI: cursos[] con docente_nombre`
  },
  {
    name: '07-solicitudes',
    code: `graph LR
    USER["👤 Usuario\\nSolicita eliminación"]
    TICKET["📝 Ticket creado\\ntipo: eliminacion"]
    UNI["🏫 Admin Universitario\\n1ra Revisión"]
    AP["✅ Aprueba\\n→ Escala a Super"]
    REJ["❌ Rechaza\\ncon motivo"]
    SUPER["👑 Super Admin\\nRevisión Final"]
    EJEC["⚡ Ejecuta RPC\\neliminar_usuario_definitivo"]
    REJ2["❌ Rechaza\\ndefinitivamente"]
    USER --> TICKET --> UNI
    UNI --> AP & REJ
    AP --> SUPER
    SUPER --> EJEC & REJ2`
  },
  {
    name: '08-tickets',
    code: `graph TB
    UI["🖥️ AdminTicketsPage - Panel Dividido"]
    LEFT["📋 Lista: Búsqueda + Filtros por estado\\nCada ticket: asunto, usuario, prioridad"]
    RIGHT["📨 Detalle: Header + Descripción\\n+ Respuesta admin + Cambiar estado"]
    DB["🗄️ ops.ticket_soporte\\ncategoria, prioridad, estado\\nrespuesta_admin, created_at"]
    UI --> LEFT & RIGHT
    RIGHT --> DB`
  },
  {
    name: '09-reportes',
    code: `graph TB
    UI["🖥️ AdminReportesPage\\nSelector de fechas + Generar"]
    PARALLEL["⚡ 4 consultas en paralelo - Promise.all()"]
    Q1["identity.usuario_base\\nNuevos usuarios/día"]
    Q2["academic.grupo_academico\\nGrupos creados/día"]
    Q3["chat.mensaje\\nMensajes enviados/día"]
    Q4["ops.anuncio_institucional\\nAnuncios publicados/día"]
    RESULT["📊 4 Tarjetas + Mini-gráfico de barras\\n+ Tabla de actividad diaria\\n+ Exportar CSV"]
    UI --> PARALLEL --> Q1 & Q2 & Q3 & Q4 --> RESULT`
  },
  {
    name: '10-seguridad-rls',
    code: `graph TB
    C1["🔐 CAPA 1: Supabase Auth\\nJWT con auth.uid()"]
    C2["🛡️ CAPA 2: Row Level Security\\nPolíticas por tabla\\nidentity, academic, ops, security"]
    C3["⚡ CAPA 3: SECURITY DEFINER\\nidentity.is_admin()\\nSe ejecuta con privilegios del dueño\\nNO del usuario que llama"]
    C1 --> C2 --> C3`
  },
  {
    name: '11-infraestructura',
    code: `graph TB
    CDN["🌐 CDN/Nginx - Vite Build"]
    REACT["⚛️ React SPA - 17 Features"]
    PG["📡 PostgREST"]
    RT["🔌 Realtime"]
    AU["🔐 Auth"]
    ST["📦 Storage"]
    PGDB["🗄️ PostgreSQL 15+\\n7 Schemas - 30+ Tablas"]
    EF["⚡ Edge Functions - Deno"]
    LK["🎙️ LiveKit SFU"]
    CDN --> REACT
    REACT --> PG & RT & AU & ST
    PG & RT & AU & ST --> PGDB
    REACT --> EF --> LK`
  }
];

function encode(str) {
  // pako: deflate then base64url
  const deflated = zlib.deflateSync(Buffer.from(str, 'utf-8'));
  return deflated.toString('base64url');
}

async function download(url, filepath) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : require('http');
    proto.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location, filepath).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        // Read error body
        let body = '';
        res.on('data', c => body += c);
        res.on('end', () => reject(new Error(`HTTP ${res.statusCode}: ${body.slice(0,200)}`)));
        return;
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        fs.writeFileSync(filepath, Buffer.concat(chunks));
        console.log(`  ✅ ${path.basename(filepath)} (${Buffer.concat(chunks).length} bytes)`);
        resolve();
      });
    }).on('error', reject);
  });
}

async function main() {
  console.log('🎨 Generando diagramas...\n');

  for (const d of DIAGRAMS) {
    console.log(`📊 ${d.name}`);
    const encoded = encode(d.code);
    // Try with pako prefix
    const url = `https://mermaid.ink/img/pako:${encoded}`;
    const filepath = path.join(OUT, `${d.name}.png`);

    try {
      await download(url, filepath);
    } catch (e) {
      console.error(`  ❌ ${e.message}`);
      // Try alternate: just base64 without pako
      try {
        const b64 = Buffer.from(d.code, 'utf-8').toString('base64url');
        const altUrl = `https://mermaid.ink/img/${b64}`;
        console.log(`  🔄 Intentando base64 simple...`);
        await download(altUrl, filepath);
      } catch (e2) {
        console.error(`  ❌ También falló: ${e2.message}`);
      }
    }
    await new Promise(r => setTimeout(r, 600));
  }

  console.log('\n✅ Listo:', OUT);
}
main().catch(console.error);
