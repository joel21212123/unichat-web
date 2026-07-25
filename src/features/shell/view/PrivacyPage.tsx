import { useNavigate, Link } from 'react-router-dom';
import { Logo } from '../../../shared/components/Logo';
import { ShieldIcon, ChevronLeftIcon } from '../../../shared/components/Icon';

const LAST_UPDATED = '4 de junio de 2026';

/**
 * Página de Política de Privacidad de UniChat.
 * Ruta pública — no requiere autenticación.
 */
export function PrivacyPage() {
  const navigate = useNavigate();

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}
    >
      {/* ── Header ──────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          background: 'color-mix(in oklch, var(--c-bg) 88%, transparent)',
          borderColor: 'var(--c-border)',
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-6 py-3">
          <button
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--c-bg-raised)]"
            style={{ color: 'var(--c-text-muted)' }}
            aria-label="Volver"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <Link to="/" className="flex items-center gap-2">
            <Logo size={28} />
          </Link>
          <span className="flex-1 text-sm font-semibold">UniChat</span>
        </div>
      </header>

      {/* ── Content ─────────────────────────────────────────────── */}
      <main className="flex-1 px-6 py-10">
        <article className="prose-custom mx-auto max-w-3xl">
          {/* Hero */}
          <header className="mb-12">
            <div className="mb-4 flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ background: 'var(--c-primary-soft)' }}
              >
                <ShieldIcon size={22} className="text-[var(--c-primary)]" />
              </div>
              <span
                className="rounded-full px-3 py-1 text-xs font-medium"
                style={{
                  background: 'var(--c-primary-soft)',
                  color: 'var(--c-primary)',
                }}
              >
                Documento legal
              </span>
            </div>
            <h1
              className="mb-3 text-4xl font-extrabold tracking-tight md:text-5xl"
              style={{ color: 'var(--c-text)' }}
            >
              Política de <span className="gradient-text">Privacidad</span>
            </h1>
            <p className="text-sm" style={{ color: 'var(--c-text-subtle)' }}>
              Última actualización: {LAST_UPDATED}
            </p>
          </header>

          {/* ── Secciones ────────────────────────────────────────── */}
          <div className="space-y-10">
            <Section id="1" title="Introducción">
              <p>
                UniChat es una plataforma de comunicación universitaria diseñada para conectar
                a estudiantes dentro de sus instituciones educativas. La privacidad y protección
                de los datos personales de nuestros usuarios es un pilar fundamental para nosotros.
              </p>
              <p>
                Esta Política de Privacidad describe cómo recopilamos, utilizamos, almacenamos
                y protegemos la información que nos proporcionas al utilizar UniChat. Al registrarte
                y utilizar nuestra plataforma, aceptas las prácticas descritas en este documento.
              </p>
              <p>
                Cumplimos con las leyes aplicables de protección de datos personales, incluyendo
                las disposiciones sobre privacidad en entornos educativos y plataformas digitales.
              </p>
            </Section>

            <Section id="2" title="Información que recopilamos">
              <SubTitle>Datos de registro</SubTitle>
              <ul>
                <li><strong>Nombre completo:</strong> utilizado para identificar tu perfil dentro de la plataforma.</li>
                <li><strong>Correo electrónico institucional:</strong> requerido para verificar tu pertenencia a una universidad participante.</li>
                <li><strong>Nombre de usuario:</strong> identificador único dentro de UniChat.</li>
                <li><strong>Contraseña:</strong> almacenada de forma cifrada mediante algoritmos de hash seguro.</li>
              </ul>

              <SubTitle>Información de perfil</SubTitle>
              <ul>
                <li>Foto de perfil (avatar).</li>
                <li>Biografía o descripción personal.</li>
                <li>Carrera, facultad o programa académico.</li>
                <li>Configuración de privacidad y preferencias de notificación.</li>
              </ul>

              <SubTitle>Publicaciones y contenido generado</SubTitle>
              <ul>
                <li>Publicaciones realizadas en canales, espacios y servidores.</li>
                <li>Comentarios y respuestas a publicaciones de otros usuarios.</li>
                <li>Historias efímeras (con duración limitada de 24 horas).</li>
                <li>Reacciones, encuestas y otro contenido interactivo.</li>
              </ul>

              <SubTitle>Mensajería interna</SubTitle>
              <ul>
                <li>Mensajes enviados a través de conversaciones directas (DM).</li>
                <li>Mensajes en canales grupales, canales de curso y servidores.</li>
                <li>Archivos adjuntos, imágenes y documentos compartidos en conversaciones.</li>
              </ul>

              <SubTitle>Datos técnicos de acceso</SubTitle>
              <ul>
                <li>Dirección IP y ubicación geográfica aproximada.</li>
                <li>Tipo de navegador y sistema operativo.</li>
                <li>Fecha y hora de acceso a la plataforma.</li>
                <li>Registros de actividad y auditoría para fines de seguridad.</li>
              </ul>
            </Section>

            <Section id="3" title="Finalidad del tratamiento de datos">
              <p>Utilizamos la información recopilada para los siguientes fines:</p>
              <ol>
                <li>
                  <strong>Gestión de cuentas:</strong> crear, mantener y administrar tu cuenta
                  de usuario, incluyendo la autenticación y recuperación de acceso.
                </li>
                <li>
                  <strong>Verificación institucional:</strong> confirmar que eres estudiante
                  activo de una institución educativa participante mediante la validación de
                  tu correo electrónico institucional.
                </li>
                <li>
                  <strong>Comunicación entre estudiantes:</strong> facilitar la mensajería
                  directa, grupal y por canales dentro de la plataforma.
                </li>
                <li>
                  <strong>Moderación de contenido:</strong> revisar y moderar publicaciones,
                  mensajes y contenido generado por usuarios para mantener un entorno seguro
                  y respetuoso.
                </li>
                <li>
                  <strong>Seguridad de la plataforma:</strong> detectar, prevenir e investigar
                  actividades fraudulentas, intentos de acceso no autorizado, abuso de la
                  plataforma y violaciones de nuestros términos de uso.
                </li>
                <li>
                  <strong>Prevención de fraude y abuso:</strong> identificar patrones de
                  comportamiento malicioso, cuentas falsas, spam y cualquier actividad que
                  comprometa la integridad de la comunidad universitaria.
                </li>
              </ol>
            </Section>

            <Section id="4" title="Verificación institucional">
              <p>
                UniChat está diseñado exclusivamente para comunidades universitarias. Para
                garantizar que todos los usuarios pertenecen a una institución educativa
                legítima, implementamos un proceso de verificación institucional:
              </p>
              <ul>
                <li>
                  Al registrarte, debes proporcionar un correo electrónico con dominio
                  institucional (por ejemplo, <code>@universidad.edu</code>).
                </li>
                <li>
                  Enviamos un código de verificación de un solo uso (OTP) a dicho correo.
                  Debes ingresar este código para activar tu cuenta y acceder a las funciones
                  académicas de la plataforma.
                </li>
                <li>
                  La información del dominio institucional se utiliza únicamente para validar
                  tu acceso a la comunidad universitaria correspondiente y para mostrarla en
                  tu perfil dentro del contexto académico.
                </li>
                <li>
                  No compartimos tu información de verificación con terceros ni la utilizamos
                  para fines comerciales.
                </li>
              </ul>
            </Section>

            <Section id="5" title="Publicaciones y contenido generado por usuarios">
              <SubTitle>Responsabilidad del contenido</SubTitle>
              <p>
                Eres el único responsable del contenido que publicas en UniChat. El contenido
                que compartes en espacios públicos, canales abiertos o servidores puede ser
                visible para otros miembros de tu comunidad universitaria según la configuración
                de privacidad del espacio correspondiente.
              </p>

              <SubTitle>Visibilidad del contenido</SubTitle>
              <ul>
                <li>
                  <strong>Canales de curso:</strong> visibles para los miembros inscritos
                  en el curso correspondiente.
                </li>
                <li>
                  <strong>Servidores comunitarios:</strong> visibles para los miembros que
                  se han unido al servidor, ya sea de forma abierta o mediante invitación.
                </li>
                <li>
                  <strong>Mensajes directos:</strong> visibles únicamente para los
                  participantes de la conversación.
                </li>
                <li>
                  <strong>Historias:</strong> visibles para tus contactos aceptados durante
                  un período máximo de 24 horas.
                </li>
              </ul>

              <SubTitle>Moderación de contenido</SubTitle>
              <p>
                UniChat se reserva el derecho de moderar, editar o eliminar cualquier
                contenido que viole nuestras normas comunitarias, los reglamentos
                institucionales aplicables o la legislación vigente. La moderación puede
                ser realizada por administradores de la plataforma o por administradores
                institucionales designados por cada universidad participante.
              </p>

              <SubTitle>Reportes de usuarios</SubTitle>
              <p>
                Los usuarios pueden reportar contenido inapropiado o comportamiento indebido
                a través de las herramientas integradas en la plataforma. Los reportes son
                revisados por el equipo de moderación y tratados de forma confidencial.
                El usuario reportado no conocerá la identidad de quien realizó el reporte.
              </p>
            </Section>

            <Section id="6" title="Mensajería interna">
              <SubTitle>Uso de mensajes privados</SubTitle>
              <p>
                Los mensajes directos (DM) entre usuarios son comunicaciones privadas. Sin
                embargo, existen limitaciones a esta privacidad:
              </p>
              <ul>
                <li>
                  Los administradores de la plataforma pueden acceder a mensajes cuando sea
                  necesario para investigar violaciones graves de los términos de uso,
                  actividades ilegales o riesgos inminentes para la seguridad de los usuarios.
                </li>
                <li>
                  El contenido de mensajes puede ser revisado en el marco de un proceso de
                  moderación cuando un participante de la conversación reporta el mensaje.
                </li>
              </ul>

              <SubTitle>Protección de la información intercambiada</SubTitle>
              <p>
                Todos los mensajes se transmiten mediante conexiones cifradas (TLS/HTTPS).
                Las contraseñas y tokens de sesión se almacenan utilizando algoritmos de
                hash seguros y nunca se transmiten en texto plano.
              </p>

              <SubTitle>Restricciones de uso indebido</SubTitle>
              <p>
                Está estrictamente prohibido utilizar la mensajería interna para fines de
                acoso, difamación, suplantación de identidad, difusión de contenido ilegal
                o cualquier actividad que viole las leyes aplicables. El incumplimiento de
                estas restricciones puede resultar en la suspensión o eliminación de tu cuenta.
              </p>
            </Section>

            <Section id="7" title="Compartición de información">
              <p>
                En UniChat, respetamos profundamente tu privacidad. Nuestra política de
                compartición de datos se rige por los siguientes principios:
              </p>
              <ul>
                <li>
                  <strong>No vendemos tus datos personales.</strong> Bajo ninguna circunstancia
                  vendemos, alquilamos o comercializamos tu información personal a terceros
                  con fines publicitarios o comerciales.
                </li>
                <li>
                  <strong>Compartición operativa mínima:</strong> solo compartimos información
                  con nuestros proveedores de infraestructura cuando es estrictamente necesario
                  para operar la plataforma (ver sección 8).
                </li>
                <li>
                  <strong>Requerimientos legales:</strong> podemos divulgar información cuando
                  sea requerido por orden judicial, citación legal o autoridad competente,
                  siempre dentro del marco de la legislación aplicable.
                </li>
                <li>
                  <strong>Instituciones educativas:</strong> podemos compartir datos agregados
                  y anonimizados con las instituciones participantes para fines estadísticos y
                  de mejora del entorno educativo. Nunca compartimos datos individuales
                  identificables sin tu consentimiento explícito.
                </li>
              </ul>
            </Section>

            <Section id="8" title="Servicios utilizados">
              <p>
                Para el funcionamiento de UniChat, utilizamos los siguientes servicios de
                infraestructura, que actúan como encargados del tratamiento de datos:
              </p>

              <SubTitle>Supabase</SubTitle>
              <p>
                Utilizamos Supabase como nuestra plataforma principal de backend. Esto incluye:
              </p>
              <ul>
                <li>
                  <strong>Base de datos PostgreSQL:</strong> todos los datos de usuarios,
                  mensajes, publicaciones, canales y configuraciones se almacenan en bases
                  de datos PostgreSQL administradas por Supabase, con cifrado en reposo y
                  en tránsito.
                </li>
                <li>
                  <strong>Autenticación:</strong> el sistema de registro, inicio de sesión,
                  verificación de correo electrónico y gestión de sesiones es proporcionado
                  por Supabase Auth, que utiliza tokens JWT seguros y almacena las contraseñas
                  mediante hash con bcrypt.
                </li>
                <li>
                  <strong>Almacenamiento de archivos:</strong> las imágenes de perfil, archivos
                  adjuntos en mensajes, documentos compartidos y demás contenido multimedia se
                  almacenan en Supabase Storage, con control de acceso basado en autenticación.
                </li>
              </ul>
              <p className="text-sm" style={{ color: 'var(--c-text-subtle)' }}>
                Puedes consultar la política de privacidad de Supabase en{' '}
                <a
                  href="https://supabase.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[var(--c-primary)]"
                >
                  https://supabase.com/privacy
                </a>
                .
              </p>

              <SubTitle>LiveKit (servicios de voz y video)</SubTitle>
              <p>
                Para las funciones de canales de voz y videollamadas, utilizamos LiveKit,
                un servicio de comunicación en tiempo real. Las transmisiones de audio y
                video se procesan a través de servidores LiveKit y no son almacenadas por
                UniChat a menos que se indique explícitamente lo contrario.
              </p>

              <SubTitle>Vercel (infraestructura de despliegue)</SubTitle>
              <p>
                Nuestra aplicación web se despliega a través de Vercel, que actúa como red
                de entrega de contenido (CDN) y plataforma de hosting. Vercel puede procesar
                direcciones IP y datos de navegación para fines de análisis de rendimiento y
                seguridad.
              </p>
            </Section>

            <Section id="9" title="Seguridad">
              <p>
                Implementamos medidas de seguridad técnicas y organizativas para proteger
                tu información personal contra accesos no autorizados, alteración, divulgación
                o destrucción:
              </p>
              <ul>
                <li>
                  <strong>HTTPS (TLS):</strong> toda la comunicación entre tu navegador y
                  nuestros servidores se realiza mediante conexiones cifradas con TLS
                  (Transport Layer Security).
                </li>
                <li>
                  <strong>Control de acceso:</strong> implementamos autenticación mediante
                  tokens JWT con tiempo de expiración limitado. Las sesiones se invalidan
                  automáticamente tras períodos de inactividad prolongados.
                </li>
                <li>
                  <strong>Protección de sesiones:</strong> utilizamos refresh tokens seguros
                  almacenados en cookies HTTP-only y Secure para prevenir ataques de tipo XSS
                  y CSRF.
                </li>
                <li>
                  <strong>Row Level Security (RLS):</strong> nuestra base de datos PostgreSQL
                  implementa políticas de seguridad a nivel de fila (RLS) que garantizan que
                  cada usuario solo pueda acceder a los datos para los que tiene autorización
                  explícita. Por ejemplo, un usuario solo puede leer los mensajes de las
                  conversaciones a las que pertenece.
                </li>
                <li>
                  <strong>Protección contra accesos no autorizados:</strong> todas las
                  funciones de base de datos que acceden a información sensible requieren
                  autenticación y verifican los permisos del usuario que las invoca.
                </li>
                <li>
                  <strong>Monitoreo y auditoría:</strong> mantenemos registros de auditoría
                  para detectar y responder a incidentes de seguridad. Estos registros
                  incluyen intentos de acceso, modificaciones de datos sensibles y acciones
                  administrativas.
                </li>
              </ul>
            </Section>

            <Section id="10" title="Retención de datos">
              <p>
                Conservamos tu información personal durante el tiempo que tu cuenta permanezca
                activa. Los períodos específicos de retención son:
              </p>
              <ul>
                <li>
                  <strong>Datos de cuenta:</strong> mientras la cuenta esté activa. Si
                  solicitas la eliminación de tu cuenta, tus datos serán eliminados en un
                  plazo máximo de 30 días (ver sección 11).
                </li>
                <li>
                  <strong>Mensajes y publicaciones:</strong> se conservan mientras la cuenta
                  esté activa o hasta que los elimines manualmente. Al eliminar tu cuenta,
                  tu contenido será eliminado permanentemente, excepto cuando sea necesario
                  conservarlo por obligaciones legales.
                </li>
                <li>
                  <strong>Historias:</strong> se eliminan automáticamente después de 24 horas
                  desde su publicación.
                </li>
                <li>
                  <strong>Registros de auditoría y seguridad:</strong> se conservan por un
                  período de hasta 12 meses para fines de seguridad y cumplimiento legal.
                </li>
                <li>
                  <strong>Datos de cuentas suspendidas o eliminadas:</strong> pueden conservarse
                  en copias de seguridad cifradas por un período máximo de 90 días adicionales
                  antes de su eliminación definitiva.
                </li>
              </ul>
            </Section>

            <Section id="11" title="Eliminación de cuentas">
              <p>
                Tienes derecho a solicitar la eliminación de tu cuenta en cualquier momento.
                El proceso es el siguiente:
              </p>
              <ol>
                <li>
                  Puedes solicitar la eliminación de tu cuenta desde la sección de
                  Configuración → Cuenta dentro de la plataforma, o contactando a
                  nuestro equipo de soporte.
                </li>
                <li>
                  Una vez recibida tu solicitud, tu cuenta entrará en un estado de
                  "pendiente de eliminación". Durante este período, tus credenciales
                  de acceso serán desactivadas inmediatamente.
                </li>
                <li>
                  En un plazo máximo de 30 días desde la confirmación de tu solicitud,
                  eliminaremos permanentemente:
                  <ul>
                    <li>Tus datos de perfil y configuración.</li>
                    <li>Tus mensajes directos y en canales (el historial permanecerá
                    visible para los demás participantes, pero tu identidad será anonimizada).</li>
                    <li>Tus publicaciones y contenido generado.</li>
                    <li>Tus archivos e imágenes almacenados.</li>
                  </ul>
                </li>
                <li>
                  Los datos que debamos conservar por obligación legal serán retenidos
                  únicamente durante el período requerido por la ley aplicable.
                </li>
              </ol>
            </Section>

            <Section id="12" title="Derechos de los usuarios">
              <p>
                De acuerdo con las leyes de protección de datos aplicables, tienes los
                siguientes derechos sobre tu información personal:
              </p>
              <ul>
                <li>
                  <strong>Acceso:</strong> puedes solicitar una copia de los datos personales
                  que tenemos sobre ti.
                </li>
                <li>
                  <strong>Rectificación:</strong> puedes corregir información inexacta o
                  incompleta en cualquier momento desde tu perfil o contactando a soporte.
                </li>
                <li>
                  <strong>Eliminación:</strong> puedes solicitar la eliminación de tus datos
                  personales (ver sección 11).
                </li>
                <li>
                  <strong>Portabilidad:</strong> puedes solicitar la exportación de tus datos
                  en un formato estructurado y legible por máquina.
                </li>
                <li>
                  <strong>Oposición:</strong> puedes oponerte al tratamiento de tus datos para
                  fines específicos, como comunicaciones no esenciales.
                </li>
                <li>
                  <strong>Suspensión temporal:</strong> puedes solicitar la suspensión
                  temporal de tu cuenta sin eliminación definitiva de datos.
                </li>
              </ul>
              <p>
                Para ejercer cualquiera de estos derechos, contáctanos a través de los
                medios indicados en la sección 16 (Información de contacto).
                Responderemos a tu solicitud en un plazo máximo de 30 días hábiles.
              </p>
            </Section>

            <Section id="13" title="Cookies y almacenamiento local">
              <p>
                UniChat utiliza cookies y almacenamiento local del navegador para los
                siguientes propósitos:
              </p>
              <ul>
                <li>
                  <strong>Cookies de sesión:</strong> necesarias para mantener tu sesión
                  activa y autenticada. Son cookies esenciales sin las cuales la plataforma
                  no puede funcionar correctamente.
                </li>
                <li>
                  <strong>Almacenamiento local:</strong> utilizamos localStorage para recordar
                  tus preferencias de configuración, como el contexto de uso (académico o
                  personal), preferencias de privacidad, y configuraciones de notificaciones.
                </li>
                <li>
                  <strong>Sin cookies de rastreo:</strong> no utilizamos cookies de
                  seguimiento de terceros, cookies publicitarias ni tecnologías de
                  fingerprinting para rastrear tu actividad fuera de UniChat.
                </li>
              </ul>
              <p>
                Puedes configurar tu navegador para rechazar cookies, pero algunas funciones
                de la plataforma podrían no estar disponibles si deshabilitas las cookies
                esenciales.
              </p>
            </Section>

            <Section id="14" title="Protección de menores">
              <p>
                UniChat está diseñado para estudiantes universitarios. Dado que la plataforma
                requiere un correo electrónico institucional válido para el acceso completo,
                el registro está limitado a personas que:
              </p>
              <ul>
                <li>Poseen una cuenta de correo institucional activa.</li>
                <li>Tienen capacidad legal para consentir el tratamiento de sus datos personales.</li>
              </ul>
              <p>
                Si eres padre, madre o tutor legal y descubres que un menor a tu cargo ha
                proporcionado información personal sin tu consentimiento, contáctanos de
                inmediato a través de los medios indicados en la sección 16. Eliminaremos
                dicha información a la brevedad posible.
              </p>
              <p>
                Para usuarios entre 16 y 18 años que posean correo institucional (por ejemplo,
                programas de admisión temprana), recomendamos que sus padres o tutores revisen
                esta política antes de utilizar la plataforma.
              </p>
            </Section>

            <Section id="15" title="Cambios en esta política">
              <p>
                Nos reservamos el derecho de actualizar esta Política de Privacidad en cualquier
                momento para reflejar cambios en nuestras prácticas, en la plataforma o en la
                legislación aplicable. Cuando realicemos cambios significativos:
              </p>
              <ul>
                <li>
                  Publicaremos la versión actualizada en esta misma página con una nueva fecha
                  de "Última actualización".
                </li>
                <li>
                  Notificaremos a los usuarios activos mediante un aviso en la plataforma o
                  por correo electrónico con al menos 15 días de anticipación cuando los
                  cambios sean sustanciales.
                </li>
                <li>
                  El uso continuado de UniChat después de la entrada en vigor de los cambios
                  constituye tu aceptación de la política actualizada.
                </li>
              </ul>
              <p>
                Te recomendamos revisar esta página periódicamente para estar informado sobre
                cómo protegemos tu información.
              </p>
            </Section>

            <Section id="16" title="Información de contacto">
              <p>
                Si tienes preguntas, inquietudes o deseas ejercer tus derechos sobre tus
                datos personales, puedes contactarnos a través de los siguientes medios:
              </p>
              <ul className="space-y-2">
                <li>
                  <strong>Correo electrónico:</strong>{' '}
                  <a
                    href="mailto:privacidad@unichat.app"
                    className="text-[var(--c-primary)] hover:underline"
                  >
                    privacidad@unichat.app
                  </a>
                </li>
                <li>
                  <strong>Soporte dentro de la plataforma:</strong> utiliza la sección de
                  Tickets de Soporte disponible en el panel de configuración de UniChat.
                </li>
                <li>
                  <strong>Tiempo de respuesta:</strong> nos comprometemos a responder a
                  consultas relacionadas con privacidad en un plazo máximo de 48 horas
                  hábiles.
                </li>
              </ul>

              <div
                className="mt-8 rounded-2xl p-6"
                style={{
                  background: 'var(--c-bg-soft)',
                  border: '1px solid var(--c-border)',
                }}
              >
                <p className="text-sm font-medium" style={{ color: 'var(--c-text-muted)' }}>
                  <strong className="text-[var(--c-text)]">UniChat</strong> — La plataforma
                  universitaria de comunicación. Conecta tu vida académica y personal en un
                  solo lugar, con la seguridad y privacidad que mereces.
                </p>
                <p className="mt-2 text-xs" style={{ color: 'var(--c-text-subtle)' }}>
                  © {new Date().getFullYear()} UniChat. Todos los derechos reservados.
                  Este documento fue revisado y actualizado por última vez el {LAST_UPDATED}.
                </p>
              </div>
            </Section>
          </div>
        </article>
      </main>

      {/* ── Footer ───────────────────────────────────────────────── */}
      <footer
        className="border-t py-6 text-center text-xs"
        style={{
          borderColor: 'var(--c-border)',
          color: 'var(--c-text-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-6">
          <Link
            to="/"
            className="transition-colors hover:text-[var(--c-primary)]"
          >
            Inicio
          </Link>
          <Link
            to="/terminos"
            className="transition-colors hover:text-[var(--c-primary)]"
          >
            Términos y Condiciones
          </Link>
          <Link
            to="/privacidad"
            className="font-medium text-[var(--c-primary)]"
          >
            Política de Privacidad
          </Link>
          <span>UniChat · {new Date().getFullYear()}</span>
        </div>
      </footer>

      {/* ── Styles ────────────────────────────────────────────────── */}
      <style>{`
        .prose-custom h2 {
          font-size: 1.625rem;
          font-weight: 700;
          letter-spacing: -0.01em;
          margin-bottom: 1rem;
          scroll-margin-top: 5rem;
        }
        .prose-custom h3 {
          font-size: 1.1rem;
          font-weight: 600;
          margin-top: 1.25rem;
          margin-bottom: 0.5rem;
          color: var(--c-text-muted);
          scroll-margin-top: 5rem;
        }
        .prose-custom p,
        .prose-custom li {
          font-size: 0.95rem;
          line-height: 1.72;
          color: var(--c-text-muted);
        }
        .prose-custom p + p,
        .prose-custom ul + p,
        .prose-custom ol + p {
          margin-top: 0.875rem;
        }
        .prose-custom ul,
        .prose-custom ol {
          margin: 0.625rem 0;
          padding-left: 1.5rem;
        }
        .prose-custom li {
          margin-bottom: 0.375rem;
          padding-left: 0.25rem;
        }
        .prose-custom li::marker {
          color: var(--c-text-subtle);
        }
        .prose-custom strong {
          font-weight: 600;
          color: var(--c-text);
        }
        .prose-custom code {
          font-size: 0.85em;
          padding: 0.15em 0.4em;
          border-radius: var(--radius-sm);
          background: var(--c-bg-raised);
          border: 1px solid var(--c-border);
        }
        .prose-custom a {
          color: var(--c-primary);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .prose-custom a:hover {
          opacity: 0.85;
        }
        .prose-custom .section-divider {
          height: 1px;
          background: var(--c-border);
          margin: 2rem 0;
        }
      `}</style>
    </div>
  );
}

/* ── Sub-componentes ──────────────────────────────────────────────── */

/** Título de sección con ID para scroll anchor */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={`section-${id}`}
      className="scroll-mt-24"
    >
      <h2
        className="mb-4 flex items-center gap-3"
        style={{ color: 'var(--c-text)' }}
      >
        <span
          className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-sm font-bold"
          style={{
            background: 'var(--c-primary-soft)',
            color: 'var(--c-primary)',
          }}
        >
          {id}
        </span>
        {title}
      </h2>
      <div className="pl-11">{children}</div>
    </section>
  );
}

/** Subtítulo dentro de una sección */
function SubTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 style={{ color: 'var(--c-text-muted)' }}>
      {children}
    </h3>
  );
}

