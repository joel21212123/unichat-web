import { useNavigate, Link } from 'react-router-dom';
import { Logo } from '../../../shared/components/Logo';
import { BookOpenIcon, ChevronLeftIcon } from '../../../shared/components/Icon';

const LAST_UPDATED = '4 de junio de 2026';

/**
 * Página de Términos y Condiciones de UniChat.
 * Ruta pública — no requiere autenticación.
 */
export function TermsPage() {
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
                <BookOpenIcon size={22} className="text-[var(--c-primary)]" />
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
              Términos y <span className="gradient-text">Condiciones</span>
            </h1>
            <p className="text-sm" style={{ color: 'var(--c-text-subtle)' }}>
              Última actualización: {LAST_UPDATED}
            </p>
          </header>

          {/* ── Secciones ────────────────────────────────────────── */}
          <div className="space-y-10">
            <Section id="1" title="Aceptación de los términos">
              <p>
                Bienvenido a UniChat. Al acceder, registrarte o utilizar la plataforma
                UniChat (en adelante, "la Plataforma"), aceptas cumplir y estar legalmente
                vinculado por estos Términos y Condiciones (en adelante, "los Términos").
              </p>
              <p>
                Si no estás de acuerdo con alguno de estos Términos, no debes utilizar
                la Plataforma. El uso continuado de UniChat después de cualquier modificación
                de los Términos constituye tu aceptación de los mismos.
              </p>
              <p>
                Estos Términos constituyen un acuerdo legal vinculante entre tú (en adelante,
                "el Usuario") y UniChat (en adelante, "nosotros" o "la Plataforma").
              </p>
            </Section>

            <Section id="2" title="Descripción del servicio">
              <p>
                UniChat es una plataforma de comunicación universitaria que permite a
                estudiantes de instituciones educativas participantes:
              </p>
              <ul>
                <li>Crear y gestionar un perfil de usuario verificado institucionalmente.</li>
                <li>Enviar y recibir mensajes directos, grupales y en canales temáticos.</li>
                <li>Participar en canales de voz y videollamadas.</li>
                <li>Unirse a servidores y comunidades dentro de su institución.</li>
                <li>Publicar contenido, historias efímeras y participar en encuestas.</li>
                <li>Acceder a funcionalidades académicas vinculadas a cursos y grupos de estudio.</li>
              </ul>
              <p>
                Nos reservamos el derecho de modificar, suspender o discontinuar cualquier
                aspecto de la Plataforma en cualquier momento, con o sin previo aviso.
              </p>
            </Section>

            <Section id="3" title="Registro y cuentas de usuario">
              <SubTitle>Elegibilidad</SubTitle>
              <ul>
                <li>
                  Para registrarte en UniChat, debes poseer un correo electrónico institucional
                  válido proporcionado por una universidad o institución educativa participante.
                </li>
                <li>
                  Debes tener al menos 16 años de edad. Los usuarios entre 16 y 18 años deben
                  contar con el consentimiento de sus padres o tutores legales.
                </li>
                <li>
                  Solo se permite una cuenta por persona. Está prohibido crear cuentas
                  duplicadas o utilizar identidades falsas.
                </li>
              </ul>

              <SubTitle>Responsabilidades del Usuario</SubTitle>
              <ul>
                <li>
                  Proporcionar información veraz, precisa y completa durante el registro.
                </li>
                <li>
                  Mantener la confidencialidad de tu contraseña y credenciales de acceso.
                </li>
                <li>
                  Notificar inmediatamente a la Plataforma sobre cualquier uso no autorizado
                  de tu cuenta.
                </li>
                <li>
                  Ser responsable de todas las actividades que ocurran bajo tu cuenta.
                </li>
              </ul>

              <SubTitle>Verificación institucional</SubTitle>
              <p>
                El acceso a las funciones académicas de UniChat requiere la verificación
                de tu correo institucional mediante un código de un solo uso (OTP). La
                Plataforma se reserva el derecho de revocar el acceso institucional si
                se detecta que el correo ya no es válido o ha sido desactivado por la
                institución educativa.
              </p>
            </Section>

            <Section id="4" title="Conducta del usuario">
              <p>
                Al utilizar UniChat, te comprometes a mantener una conducta respetuosa
                y adecuada al entorno universitario. Está estrictamente prohibido:
              </p>
              <ul>
                <li>
                  <strong>Acoso e intimidación:</strong> enviar mensajes o publicar contenido
                  que constituya acoso, intimidación, amenazas o difamación hacia otros usuarios.
                </li>
                <li>
                  <strong>Discurso de odio:</strong> publicar contenido que promueva la
                  discriminación por motivos de raza, etnia, género, orientación sexual,
                  religión, discapacidad o cualquier otra característica protegida.
                </li>
                <li>
                  <strong>Contenido ilegal:</strong> compartir, distribuir o promover material
                  que viole leyes locales, nacionales o internacionales.
                </li>
                <li>
                  <strong>Suplantación de identidad:</strong> hacerse pasar por otra persona,
                  incluyendo otros usuarios, personal universitario o administradores de la
                  Plataforma.
                </li>
                <li>
                  <strong>Spam y contenido no solicitado:</strong> enviar mensajes masivos,
                  publicidad no autorizada, cadenas o cualquier forma de spam.
                </li>
                <li>
                  <strong>Actividades maliciosas:</strong> intentar acceder a cuentas ajenas,
                  distribuir malware, realizar ingeniería inversa, o comprometer la seguridad
                  de la Plataforma.
                </li>
                <li>
                  <strong>Contenido sexual explícito:</strong> publicar o compartir material
                  sexualmente explícito, pornográfico o inapropiado para un entorno educativo.
                </li>
                <li>
                  <strong>Violación de propiedad intelectual:</strong> compartir material
                  protegido por derechos de autor sin la autorización correspondiente.
                </li>
              </ul>
            </Section>

            <Section id="5" title="Contenido generado por usuarios">
              <SubTitle>Propiedad del contenido</SubTitle>
              <p>
                Conservas la propiedad intelectual del contenido que creas y publicas en
                UniChat. Sin embargo, al publicar contenido en la Plataforma, nos otorgas
                una licencia no exclusiva, mundial, libre de regalías y transferible para
                usar, reproducir, modificar, adaptar, publicar y mostrar dicho contenido
                únicamente con el fin de operar, mejorar y promocionar la Plataforma.
              </p>

              <SubTitle>Responsabilidad del contenido</SubTitle>
              <p>
                Eres el único responsable del contenido que publicas. UniChat no respalda
                ni se hace responsable por las opiniones, recomendaciones o declaraciones
                realizadas por los usuarios dentro de la Plataforma.
              </p>

              <SubTitle>Contenido de terceros</SubTitle>
              <p>
                No debes publicar contenido que infrinja derechos de propiedad intelectual
                de terceros. Si crees que algún contenido en UniChat viola tus derechos de
                autor, contáctanos a través de los medios indicados en la sección 12 para
                solicitar su retirada.
              </p>
            </Section>

            <Section id="6" title="Mensajería y comunicaciones">
              <SubTitle>Mensajes directos y grupales</SubTitle>
              <p>
                UniChat proporciona herramientas de mensajería directa y grupal para facilitar
                la comunicación entre estudiantes. Al utilizar estos servicios, aceptas que:
              </p>
              <ul>
                <li>No utilizarás la mensajería para fines comerciales no autorizados.</li>
                <li>No enviarás mensajes no deseados o no solicitados a otros usuarios.</li>
                <li>Respetarás la configuración de privacidad y las preferencias de contacto de otros usuarios.</li>
              </ul>

              <SubTitle>Canales de voz y video</SubTitle>
              <p>
                Las comunicaciones de voz y video en tiempo real se procesan a través de
                servidores de terceros (LiveKit). No almacenamos grabaciones de estas
                comunicaciones a menos que se indique explícitamente lo contrario en una
                funcionalidad específica.
              </p>
            </Section>

            <Section id="7" title="Moderación y sanciones">
              <p>
                UniChat se reserva el derecho de moderar el contenido y aplicar sanciones
                para mantener un entorno seguro y respetuoso. Las medidas que podemos tomar
                incluyen:
              </p>
              <ul>
                <li>
                  <strong>Advertencia:</strong> notificación formal sobre una violación
                  de los Términos.
                </li>
                <li>
                  <strong>Eliminación de contenido:</strong> retirada de publicaciones,
                  mensajes o cualquier contenido que viole estos Términos.
                </li>
                <li>
                  <strong>Suspensión temporal:</strong> restricción temporal del acceso
                  a la Plataforma por un período determinado.
                </li>
                <li>
                  <strong>Suspensión permanente:</strong> eliminación definitiva de la
                  cuenta sin posibilidad de recuperación.
                </li>
                <li>
                  <strong>Reporte a autoridades:</strong> en casos de actividades ilegales,
                  nos reservamos el derecho de reportar a las autoridades competentes.
                </li>
              </ul>
              <p>
                Las decisiones de moderación son tomadas por el equipo de administración
                de UniChat y, cuando corresponda, por los administradores institucionales
                designados por cada universidad participante. Los usuarios tienen derecho
                a apelar las decisiones de moderación contactando a soporte.
              </p>
            </Section>

            <Section id="8" title="Propiedad intelectual de la Plataforma">
              <p>
                UniChat, incluyendo pero no limitado a su código fuente, diseño, logotipos,
                marcas, nombres, interfaz de usuario, gráficos y bases de datos, es propiedad
                exclusiva de UniChat y está protegido por las leyes de propiedad intelectual
                aplicables.
              </p>
              <p>
                No está permitido:
              </p>
              <ul>
                <li>Copiar, modificar o crear obras derivadas de la Plataforma.</li>
                <li>Realizar ingeniería inversa, descompilar o desensamblar el código.</li>
                <li>Utilizar el nombre, logotipo o marcas de UniChat sin autorización previa por escrito.</li>
                <li>Extraer datos de la Plataforma mediante scraping, minería de datos o métodos similares.</li>
              </ul>
            </Section>

            <Section id="9" title="Limitación de responsabilidad">
              <p>
                UniChat se proporciona "tal cual" y "según disponibilidad", sin garantías
                de ningún tipo, ya sean expresas o implícitas. En la máxima medida permitida
                por la ley aplicable:
              </p>
              <ul>
                <li>
                  No garantizamos que la Plataforma esté libre de errores, interrupciones
                  o vulnerabilidades de seguridad.
                </li>
                <li>
                  No somos responsables por daños directos, indirectos, incidentales,
                  especiales o consecuentes que resulten del uso o la imposibilidad de
                  uso de la Plataforma.
                </li>
                <li>
                  No asumimos responsabilidad por el contenido publicado por los usuarios
                  ni por las interacciones entre usuarios dentro o fuera de la Plataforma.
                </li>
                <li>
                  No garantizamos la veracidad, integridad o utilidad de la información
                  compartida por otros usuarios.
                </li>
              </ul>
              <p>
                Esta limitación de responsabilidad aplica incluso si UniChat ha sido
                advertido de la posibilidad de dichos daños.
              </p>
            </Section>

            <Section id="10" title="Suspensión y terminación de cuentas">
              <SubTitle>Suspensión por parte de UniChat</SubTitle>
              <p>
                Nos reservamos el derecho de suspender o cancelar tu cuenta en cualquier
                momento, sin previo aviso, si determinamos que has violado estos Términos,
                las normas comunitarias, o cualquier ley aplicable. Las causales incluyen
                pero no se limitan a:
              </p>
              <ul>
                <li>Violación reiterada de las normas de conducta.</li>
                <li>Uso de la Plataforma para actividades ilegales.</li>
                <li>Suplantación de identidad o fraude.</li>
                <li>Compromiso de la seguridad de otros usuarios o de la Plataforma.</li>
                <li>Inactividad prolongada combinada con correo institucional inválido.</li>
              </ul>

              <SubTitle>Cancelación por parte del Usuario</SubTitle>
              <p>
                Puedes solicitar la eliminación de tu cuenta en cualquier momento desde
                la sección de Configuración de la Plataforma o contactando a soporte.
                El proceso de eliminación de datos es el descrito en nuestra{' '}
                <Link to="/privacidad" className="text-[var(--c-primary)] hover:underline">
                  Política de Privacidad
                </Link>
                .
              </p>
            </Section>

            <Section id="11" title="Cambios en los Términos">
              <p>
                Nos reservamos el derecho de modificar estos Términos en cualquier momento.
                Cuando realicemos cambios significativos:
              </p>
              <ul>
                <li>
                  Publicaremos la versión actualizada en esta misma página con una nueva
                  fecha de "Última actualización".
                </li>
                <li>
                  Notificaremos los cambios materiales a los usuarios activos mediante un
                  aviso en la Plataforma o por correo electrónico con al menos 15 días de
                  anticipación.
                </li>
                <li>
                  El uso continuado de UniChat después de la entrada en vigor de los cambios
                  constituye tu aceptación de los Términos actualizados.
                </li>
              </ul>
              <p>
                Te recomendamos revisar esta página periódicamente para estar al tanto
                de cualquier modificación.
              </p>
            </Section>

            <Section id="12" title="Ley aplicable y jurisdicción">
              <p>
                Estos Términos se rigen por las leyes del país donde opera la institución
                educativa a la que pertenece el Usuario y, supletoriamente, por las leyes
                de la República Mexicana cuando el usuario pertenezca a una institución
                mexicana.
              </p>
              <p>
                Cualquier disputa que surja en relación con estos Términos será sometida
                a los tribunales competentes según la legislación aplicable. Antes de
                iniciar cualquier acción legal, ambas partes acuerdan intentar resolver
                la disputa de buena fe a través de medios alternativos de solución de
                controversias.
              </p>
            </Section>

            <Section id="13" title="Disposiciones generales">
              <ul>
                <li>
                  <strong>Acuerdo completo:</strong> estos Términos, junto con nuestra{' '}
                  <Link to="/privacidad" className="text-[var(--c-primary)] hover:underline">
                    Política de Privacidad
                  </Link>
                  , constituyen el acuerdo completo entre tú y UniChat.
                </li>
                <li>
                  <strong>Divisibilidad:</strong> si alguna disposición de estos Términos
                  es declarada inválida o inaplicable, las disposiciones restantes
                  permanecerán en pleno vigor y efecto.
                </li>
                <li>
                  <strong>Renuncia:</strong> la falta de ejercicio de cualquier derecho
                  establecido en estos Términos no constituye una renuncia a dicho derecho.
                </li>
                <li>
                  <strong>Cesibilidad:</strong> no puedes ceder o transferir tus derechos
                  u obligaciones bajo estos Términos sin nuestro consentimiento previo por
                  escrito. UniChat puede ceder estos Términos sin restricciones.
                </li>
              </ul>
            </Section>

            <Section id="14" title="Información de contacto">
              <p>
                Si tienes preguntas, inquietudes o necesitas asistencia relacionada con
                estos Términos y Condiciones, puedes contactarnos a través de:
              </p>
              <ul className="space-y-2">
                <li>
                  <strong>Correo electrónico:</strong>{' '}
                  <a
                    href="mailto:soporte@unichat.app"
                    className="text-[var(--c-primary)] hover:underline"
                  >
                    soporte@unichat.app
                  </a>
                </li>
                <li>
                  <strong>Soporte dentro de la Plataforma:</strong> utiliza la sección de
                  Tickets de Soporte disponible en el panel de configuración.
                </li>
                <li>
                  <strong>Tiempo de respuesta:</strong> nos comprometemos a responder consultas
                  en un plazo máximo de 48 horas hábiles.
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
                  <strong className="text-[var(--c-text)]">UniChat</strong> — Al utilizar
                  nuestra plataforma, aceptas estos Términos y Condiciones y te comprometes
                  a mantener un entorno de respeto, colaboración y aprendizaje dentro de la
                  comunidad universitaria.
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
            to="/privacidad"
            className="transition-colors hover:text-[var(--c-primary)]"
          >
            Política de Privacidad
          </Link>
          <Link
            to="/terminos"
            className="font-medium text-[var(--c-primary)]"
          >
            Términos y Condiciones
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
