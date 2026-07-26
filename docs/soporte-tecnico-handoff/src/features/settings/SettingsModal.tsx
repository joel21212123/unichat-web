import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Modal } from '../../shared/components/Modal';
import { Avatar } from '../../shared/components/Avatar';
import { Button } from '../../shared/components/Button';
import { useSession } from '../../app/providers/SessionProvider';
import { useMyProfile } from '../profile/hooks';
import { updateProfile, uploadAvatar, type MyProfile } from '../profile/service';
import {
  UserIcon, PaletteIcon, BellIcon, ShieldIcon, GlobeIcon, KeyIcon, LogOutIcon, XIcon,
  MicIcon, VideoIcon, ScreenIcon, SettingsIcon, MegaphoneIcon, SendIcon,
  ClipboardIcon, AlertTriangleIcon, RefreshIcon, UploadIcon, BookOpenIcon,
} from '../../shared/components/Icon';
import { supabase } from '../../shared/lib/supabase';
import { playUniSound } from '../../shared/lib/sounds';
import { relativeTime } from '../../shared/utils/time';
import { PersonalEmailGate } from '../academic/components/EmailGate';
import { crearCasoSoporte, getMisCasos } from '../soporte/services/soporteService';
import { SoporteChatPanel } from '../soporte/components/SoporteChatPanel';
import type { TicketAdmin, TipoSolicitud, TicketCategoria } from '../admin-institucional/types';

type SectionKey =
  | 'cuenta' | 'apariencia' | 'notificaciones' | 'privacidad' | 'seguridad' | 'idioma'
  | 'voz_video' | 'camara' | 'transmision' | 'sonidos' | 'atajos' | 'avanzado'
  | 'soporte' | 'solicitudes';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

interface NavGroup { title: string; items: Array<{ key: SectionKey; label: string; icon: typeof UserIcon }> }

const NAV: NavGroup[] = [
  {
    title: 'Ajustes de usuario',
    items: [
      { key: 'cuenta',         label: 'Mi cuenta',     icon: UserIcon   },
      { key: 'apariencia',     label: 'Apariencia',    icon: PaletteIcon},
      { key: 'notificaciones', label: 'Notificaciones',icon: BellIcon   },
      { key: 'privacidad',     label: 'Privacidad',    icon: ShieldIcon },
      { key: 'seguridad',      label: 'Seguridad',     icon: KeyIcon    },
      { key: 'idioma',         label: 'Idioma',        icon: GlobeIcon  },
    ],
  },
  {
    title: 'Ajustes de aplicación',
    items: [
      { key: 'voz_video',   label: 'Voz y vídeo',   icon: MicIcon      },
      { key: 'camara',      label: 'Cámara',        icon: VideoIcon    },
      { key: 'transmision', label: 'Transmisión',   icon: ScreenIcon   },
      { key: 'sonidos',     label: 'Sonidos',       icon: BellIcon     },
      { key: 'atajos',      label: 'Atajos',        icon: KeyIcon      },
      { key: 'avanzado',    label: 'Avanzado',      icon: SettingsIcon },
    ],
  },
  {
    title: 'Soporte',
    items: [
      { key: 'soporte',      label: 'Soporte técnico',    icon: MegaphoneIcon },
      { key: 'solicitudes',  label: 'Solicitudes de cuenta', icon: ClipboardIcon },
    ],
  },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const [active, setActive] = useState<SectionKey>('cuenta');
  const { profile } = useMyProfile();
  // Soporte/Administrador no crean casos como usuario final: las secciones de
  // Soporte y Solicitudes de cuenta son exclusivas de Alumno/Docente.
  const puedeUsarSoporte = !profile || profile.rol === 'Alumno' || profile.rol === 'Docente';
  const visibleNav = puedeUsarSoporte
    ? NAV
    : NAV.filter((g) => g.title !== 'Soporte');

  return (
    <Modal open={open} onClose={onClose} size="xl" className="h-[90vh] lg:h-[680px] max-h-[90vh]">
      <div className="grid h-full grid-cols-1 lg:grid-cols-[260px_1fr]">
        {/* ── Mobile: barra horizontal de tabs ── */}
        <div className="lg:hidden overflow-x-auto border-b border-[var(--c-border)] bg-[var(--c-bg)] px-2 py-2">
          <div className="flex gap-1 min-w-max">
            {visibleNav.flatMap((g) => g.items).map((n) => {
              const Icon = n.icon;
              const isActive = active === n.key;
              return (
                <button
                  key={n.key}
                  onClick={() => setActive(n.key)}
                  className={[
                    'flex items-center gap-1.5 rounded-md px-3 py-2 text-xs whitespace-nowrap transition-colors',
                    isActive
                      ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                      : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                  ].join(' ')}
                >
                  <Icon size={14} className={isActive ? 'text-[var(--c-primary)]' : ''} />
                  <span>{n.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Desktop: nav vertical ── */}
        <aside className="hidden lg:flex flex-col overflow-y-auto border-r border-[var(--c-border)] bg-[var(--c-bg)] p-3">
          {visibleNav.map((group) => (
            <div key={group.title} className="mb-3">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                {group.title}
              </div>
              <nav className="mt-1 flex flex-col gap-0.5">
                {group.items.map((n) => {
                  const Icon = n.icon;
                  const isActive = active === n.key;
                  return (
                    <button
                      key={n.key}
                      onClick={() => setActive(n.key)}
                      className={[
                        'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                      ].join(' ')}
                    >
                      <Icon size={16} className={isActive ? 'text-[var(--c-primary)]' : ''} />
                      <span>{n.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}

          <div className="mt-auto border-t border-[var(--c-border)] pt-2">
            <button
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)]"
              onClick={onClose}
            >
              <LogOutIcon size={16} />
              <span>Cerrar ventana</span>
            </button>
          </div>
        </aside>

        <section className="relative flex flex-col overflow-hidden">
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
          >
            <XIcon size={16} />
          </button>

          <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-10 lg:py-8">
            {active === 'cuenta'         && <SectionCuenta />}
            {active === 'apariencia'     && <SectionApariencia />}
            {active === 'notificaciones' && <SectionNotificaciones />}
            {active === 'privacidad'     && <SectionPrivacidad />}
            {active === 'seguridad'      && <SectionSeguridad />}
            {active === 'idioma'         && <SectionIdioma />}
            {active === 'voz_video'      && <SectionVozVideo />}
            {active === 'camara'         && <SectionCamara />}
            {active === 'transmision'    && <SectionTransmision />}
            {active === 'sonidos'        && <SectionSonidos />}
            {active === 'atajos'         && <SectionAtajos />}
            {active === 'avanzado'       && <SectionAvanzado />}
            {active === 'soporte'        && puedeUsarSoporte && <SectionSoporte />}
            {active === 'solicitudes'    && puedeUsarSoporte && <SectionSolicitudesCuenta />}
          </div>
        </section>
      </div>
    </Modal>
  );
}

/* ====================== Helpers ====================== */

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-6 text-xl font-semibold tracking-tight">{children}</h2>;
}
function SubTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-sm font-semibold">{children}</h3>;
}
function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] p-5">
      {children}
    </div>
  );
}
function Row({ label, value, action }: { label: string; value?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</div>
        <div className="mt-0.5 truncate text-sm text-[var(--c-text)]">{value ?? '—'}</div>
      </div>
      {action}
    </div>
  );
}
function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <div>
        <div className="text-sm text-[var(--c-text)]">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-[var(--c-text-subtle)]">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={[
          'relative h-6 w-11 flex-none rounded-full transition-colors',
          on ? 'bg-[var(--c-primary)]' : 'bg-[var(--c-border-strong)]',
        ].join(' ')}
      >
        <span
          className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform"
          style={{ transform: on ? 'translateX(20px)' : 'translateX(0)' }}
        />
      </button>
    </label>
  );
}
function Select<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; label?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      {label && <span className="text-xs font-semibold text-[var(--c-text-muted)]">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-10 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
function Slider({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-[var(--c-text-subtle)]">{value}{hint ? ` ${hint}` : ''}</span>
      </div>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        className="w-full accent-[var(--c-primary)]"
      />
    </label>
  );
}

/* ====================== Sections ====================== */

function SectionCuenta() {
  const { user, signOut } = useSession();
  const { profile, fallbackName, refresh } = useMyProfile();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [verifyingPersonalEmail, setVerifyingPersonalEmail] = useState(false);

  const handleSignOut = async () => { await signOut(); navigate('/auth', { replace: true }); };

  return (
    <div>
      <SectionTitle>Mi cuenta</SectionTitle>

      <Card>
        <div className="relative -mx-5 -mt-5 mb-4 h-24 rounded-t-[var(--radius-md)] bg-gradient-to-r from-[var(--c-primary)] to-[var(--c-secondary)]" />
        <div className="-mt-12 flex items-end gap-4 px-1">
          <div className="rounded-full ring-4 ring-[var(--c-bg-raised)]">
            <Avatar name={profile?.nombre ?? fallbackName} url={profile?.avatarUrl} size={84} />
          </div>
          <div className="flex-1 pb-1">
            <div className="text-lg font-semibold">{profile?.nombre ?? fallbackName}</div>
            <div className="text-sm text-[var(--c-text-muted)]">@{profile?.handle ?? '—'}</div>
          </div>
          {!editing && (
            <Button variant="subtle" size="sm" onClick={() => setEditing(true)}>Editar perfil</Button>
          )}
        </div>

        {editing ? (
          <EditProfilePanel
            profile={profile}
            userId={user!.id}
            onDone={() => { setEditing(false); refresh(); }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="mt-5 divide-y divide-[var(--c-border)]">
            <Row label="Nombre" value={profile?.nombre ?? fallbackName} action={<Button variant="subtle" size="sm" onClick={() => setEditing(true)}>Cambiar</Button>} />
            <Row label="Correo institucional" value={user?.email} />
            <Row label="Correo personal" value={profile?.personalEmail ? `${profile.personalEmail}${profile.personalEmailVerified ? ' · Verificado' : ' · Pendiente'}` : 'Sin registrar'} action={<Button variant="subtle" size="sm" onClick={() => setVerifyingPersonalEmail(true)}>{profile?.personalEmail ? 'Cambiar' : 'Registrar'}</Button>} />
            <Row label="Rol"    value={profile?.rol ?? '—'} />
            <Row label="Estado" value={profile?.estado ?? '—'} />
          </div>
        )}
      </Card>

      {verifyingPersonalEmail && (
        <div className="mt-5 h-[600px] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)]">
          <PersonalEmailGate forceChange onSaved={() => { refresh(); setVerifyingPersonalEmail(false); }} />
        </div>
      )}

      <div className="mt-5">
        <Card>
          <SubTitle>Cerrar sesión</SubTitle>
          <p className="mt-1 text-xs text-[var(--c-text-muted)]">
            Saldrás en este dispositivo. Tus datos siguen disponibles al volver.
          </p>
          <div className="mt-4">
            <Button variant="danger" onClick={handleSignOut}>Cerrar sesión</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function EditProfilePanel({
  profile, userId, onDone, onCancel,
}: {
  profile: MyProfile | null;
  userId: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [nombre, setNombre] = useState(profile?.nombre ?? '');
  const [handle, setHandle] = useState(profile?.handle ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile?.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Revocar blob URL al desmontar o cambiar
  useEffect(() => {
    return () => {
      if (avatarPreview && avatarPreview !== profile?.avatarUrl) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview, profile?.avatarUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError('La imagen no debe superar 2 MB.'); return; }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setError(null);
  };

  const handleSave = async () => {
    if (!nombre.trim()) { setError('El nombre no puede estar vacío.'); return; }
    setSaving(true);
    setError(null);
    try {
      let avatarUrl: string | undefined;
      if (avatarFile) avatarUrl = await uploadAvatar(avatarFile, userId);
      await updateProfile(userId, {
        nombre: nombre.trim(),
        handle: handle.trim() || undefined,
        ...(avatarUrl !== undefined && { avatarUrl }),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-5 border-t border-[var(--c-border)] pt-5">
      <div className="flex items-start gap-5">
        {/* Avatar clickable */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative flex-none"
          title="Cambiar foto de perfil"
        >
          <Avatar name={nombre || profile?.nombre || '?'} url={avatarPreview} size={72} />
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
            <UploadIcon size={18} className="text-white" />
          </div>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Fields */}
        <div className="flex-1 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Nombre
            </span>
            <input
              value={nombre}
              onChange={(e) => { setNombre(e.target.value); setError(null); }}
              maxLength={60}
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Handle (opcional)
            </span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value.replace(/[^a-z0-9_.]/gi, '').slice(0, 32))}
              maxLength={32}
              placeholder="tu_handle"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
          </label>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-[var(--radius-sm)] bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>Cancelar</Button>
        <Button size="sm" loading={saving} onClick={handleSave}>Guardar cambios</Button>
      </div>
    </div>
  );
}

function SectionApariencia() {
  const [theme, setTheme] = useState<'dark' | 'light' | 'system'>(
    () => (document.body.dataset.theme as 'dark' | 'light' | 'system' | undefined) ?? 'dark',
  );
  const [fontPx, setFontPx] = useState(15);

  const applyTheme = (t: 'dark' | 'light' | 'system') => {
    setTheme(t);
    if (t === 'system') delete document.body.dataset.theme;
    else document.body.dataset.theme = t;
  };

  return (
    <div>
      <SectionTitle>Apariencia</SectionTitle>
      <Card>
        <SubTitle>Tema</SubTitle>
        <div className="grid grid-cols-3 gap-3">
          {(['dark', 'light', 'system'] as const).map((t) => (
            <button
              key={t}
              onClick={() => applyTheme(t)}
              className={[
                'rounded-[var(--radius-md)] border-2 p-3 text-left text-sm capitalize transition-colors',
                theme === t ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
              ].join(' ')}
            >
              <div className="mb-2 h-12 rounded-md" style={{
                background: t === 'dark'
                  ? 'linear-gradient(135deg, #07060d, #161324)'
                  : t === 'light'
                    ? 'linear-gradient(135deg, #fff, #f0eaff)'
                    : 'linear-gradient(135deg, #07060d 0%, #07060d 50%, #fff 50%, #fff 100%)',
              }} />
              {t === 'system' ? 'Sistema' : t}
            </button>
          ))}
        </div>
      </Card>

      <div className="mt-5">
        <Card>
          <Slider label="Tamaño de fuente" hint="px" value={fontPx} min={12} max={20} onChange={setFontPx} />
          <p className="mt-2 text-xs text-[var(--c-text-muted)]">Aplica al texto de los chats.</p>
        </Card>
      </div>
    </div>
  );
}

function SectionNotificaciones() {
  const [browser,  setBrowser]  = useState(() => localStorage.getItem('unichat.notif-browser')  === 'true');
  const [sound,    setSound]    = useState(() => localStorage.getItem('unichat.notif-sound')    !== 'false');
  const [mentions, setMentions] = useState(() => localStorage.getItem('unichat.notif-mentions') !== 'false');
  const [silent,   setSilent]   = useState(() => localStorage.getItem('unichat.notif-silent')   === 'true');
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'denied',
  );

  useEffect(() => { localStorage.setItem('unichat.notif-sound',    String(sound));    }, [sound]);
  useEffect(() => { localStorage.setItem('unichat.notif-mentions', String(mentions)); }, [mentions]);
  useEffect(() => { localStorage.setItem('unichat.notif-silent',   String(silent));   }, [silent]);

  const handleToggleBrowser = async (next: boolean) => {
    if (!next) {
      setBrowser(false);
      localStorage.setItem('unichat.notif-browser', 'false');
      return;
    }
    // Solicitar permiso real al navegador
    if (typeof Notification === 'undefined') {
      setBrowser(false);
      return;
    }
    if (Notification.permission === 'granted') {
      setBrowser(true);
      localStorage.setItem('unichat.notif-browser', 'true');
      setPermission('granted');
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    const granted = result === 'granted';
    setBrowser(granted);
    localStorage.setItem('unichat.notif-browser', String(granted));
  };

  const permissionLabel: Record<NotificationPermission, { text: string; cls: string }> = {
    granted: { text: 'Permiso concedido',  cls: 'text-[var(--c-success)]' },
    denied:  { text: 'Permiso denegado — actívalo en la config. del navegador', cls: 'text-[var(--c-danger)]' },
    default: { text: 'Permiso pendiente — activa el toggle para solicitarlo', cls: 'text-[var(--c-text-subtle)]' },
  };
  const perm = permissionLabel[permission];

  return (
    <div>
      <SectionTitle>Notificaciones</SectionTitle>
      <Card>
        <div className="divide-y divide-[var(--c-border)]">
          <div>
            <Toggle
              on={browser && permission === 'granted'}
              onChange={handleToggleBrowser}
              label="Notificaciones del navegador"
              hint="Recibe alertas cuando UniChat no esté en primer plano."
            />
            <p className={`px-1 pb-2 text-[11px] ${perm.cls}`}>{perm.text}</p>
          </div>
          <Toggle on={sound}    onChange={setSound}    label="Sonido"         hint="Reproduce un sonido suave al recibir un mensaje." />
          <Toggle on={mentions} onChange={setMentions} label="Solo menciones" hint="Notifica únicamente cuando te etiqueten." />
          <Toggle on={silent}   onChange={setSilent}   label="No molestar"    hint="Silencia todas las notificaciones temporalmente." />
        </div>
      </Card>
    </div>
  );
}

function SectionPrivacidad() {
  const [who, setWho] = useState<'todos' | 'contactos' | 'nadie'>(
    () => (localStorage.getItem('unichat.privacy-who') as 'todos' | 'contactos' | 'nadie') ?? 'contactos',
  );
  const [readReceipts, setReadReceipts] = useState(
    () => localStorage.getItem('unichat.privacy-receipts') !== 'false',
  );

  useEffect(() => { localStorage.setItem('unichat.privacy-who', who); }, [who]);
  useEffect(() => { localStorage.setItem('unichat.privacy-receipts', String(readReceipts)); }, [readReceipts]);

  return (
    <div>
      <SectionTitle>Privacidad</SectionTitle>
      <Card>
        <SubTitle>¿Quién puede enviarte mensajes directos?</SubTitle>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {(['todos', 'contactos', 'nadie'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setWho(v)}
              className={[
                'rounded-[var(--radius-md)] border-2 p-3 text-sm capitalize transition-colors',
                who === v ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
              ].join(' ')}
            >
              {v === 'contactos' ? 'Solo contactos' : v}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-[var(--c-text-subtle)]">
          ℹ️ Preferencia guardada localmente. La restricción en servidor estará disponible próximamente.
        </p>
      </Card>
      <div className="mt-5">
        <Card>
          <Toggle on={readReceipts} onChange={setReadReceipts} label="Confirmaciones de lectura" hint="Permite que otros vean cuando leíste sus mensajes." />
        </Card>
      </div>
      <div className="mt-5">
        <Card>
          <Link
            to="/privacidad"
            className="flex items-center gap-2 text-sm text-[var(--c-primary)] hover:underline"
          >
            <ShieldIcon size={16} />
            <span>Ver política de privacidad completa</span>
          </Link>
        </Card>
      </div>
      <div className="mt-5">
        <Card>
          <Link
            to="/terminos"
            className="flex items-center gap-2 text-sm text-[var(--c-primary)] hover:underline"
          >
            <BookOpenIcon size={16} />
            <span>Ver términos y condiciones completos</span>
          </Link>
        </Card>
      </div>
    </div>
  );
}

function SectionSeguridad() {
  /* ── Cambio de contraseña ──────────────────────────────────────────────── */
  const [pwOpen,  setPwOpen]  = useState(false);
  const [newPw,   setNewPw]   = useState('');
  const [cfmPw,   setCfmPw]   = useState('');
  const [pwBusy,  setPwBusy]  = useState(false);
  const [pwErr,   setPwErr]   = useState<string | null>(null);
  const [pwOk,    setPwOk]    = useState(false);

  const handleChangePw = async () => {
    if (newPw.length < 8)  { setPwErr('La contraseña debe tener al menos 8 caracteres.'); return; }
    if (newPw !== cfmPw)   { setPwErr('Las contraseñas no coinciden.'); return; }
    setPwBusy(true); setPwErr(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) throw error;
      setPwOk(true);
      setTimeout(() => { setPwOk(false); setPwOpen(false); setNewPw(''); setCfmPw(''); }, 2200);
    } catch (e: any) {
      setPwErr(e.message ?? 'Error al cambiar la contraseña');
    } finally { setPwBusy(false); }
  };

  /* ── Verificación en dos pasos (TOTP) ─────────────────────────────────── */
  const [mfaStatus,   setMfaStatus]   = useState<'unknown' | 'off' | 'on'>('unknown');
  const [mfaOpen,     setMfaOpen]     = useState(false);
  const [mfaQr,       setMfaQr]       = useState('');
  const [mfaSecret,   setMfaSecret]   = useState('');
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [mfaCode,     setMfaCode]     = useState('');
  const [mfaBusy,     setMfaBusy]     = useState(false);
  const [mfaErr,      setMfaErr]      = useState<string | null>(null);

  // Verificar si ya hay 2FA activo al montar
  useEffect(() => {
    supabase.auth.mfa.listFactors()
      .then(({ data }) => {
        const verified = (data?.totp ?? []).filter((f: any) => f.status === 'verified');
        setMfaStatus(verified.length > 0 ? 'on' : 'off');
      })
      .catch(() => setMfaStatus('off'));
  }, []);

  const startMfa = async () => {
    setMfaBusy(true); setMfaErr(null);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        issuer: 'UniChat',
      });
      if (error) throw error;
      setMfaQr(data.totp.qr_code);
      setMfaSecret(data.totp.secret);
      setMfaFactorId(data.id);
      setMfaOpen(true);
    } catch (e: any) { setMfaErr(e.message ?? 'No se pudo iniciar 2FA'); }
    finally { setMfaBusy(false); }
  };

  const verifyMfa = async () => {
    if (!mfaFactorId) return;
    setMfaBusy(true); setMfaErr(null);
    try {
      const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (chErr) throw chErr;
      const { error: vErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: ch.id,
        code: mfaCode,
      });
      if (vErr) throw vErr;
      setMfaStatus('on');
      setMfaOpen(false);
      setMfaCode('');
    } catch (e: any) { setMfaErr(e.message ?? 'Código incorrecto. Inténtalo de nuevo.'); }
    finally { setMfaBusy(false); }
  };

  const disableMfa = async () => {
    setMfaBusy(true); setMfaErr(null);
    try {
      const { data } = await supabase.auth.mfa.listFactors();
      const factor = (data?.totp ?? [])[0] as any;
      if (!factor) { setMfaStatus('off'); return; }
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
      setMfaStatus('off');
    } catch (e: any) { setMfaErr(e.message ?? 'Error al desactivar 2FA'); }
    finally { setMfaBusy(false); }
  };

  /* ── Cerrar otras sesiones ────────────────────────────────────────────── */
  const [sessionsOk, setSessionsOk] = useState(false);
  const closeOtherSessions = async () => {
    await supabase.auth.signOut({ scope: 'others' });
    setSessionsOk(true);
    setTimeout(() => setSessionsOk(false), 2500);
  };

  return (
    <div>
      <SectionTitle>Seguridad</SectionTitle>

      {/* ── Contraseña ──────────────────────────────────────────────────── */}
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">Contraseña</p>
            <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">Actualiza tu contraseña de acceso a UniChat.</p>
          </div>
          <Button variant="subtle" size="sm" onClick={() => { setPwOpen(!pwOpen); setPwErr(null); }}>
            {pwOpen ? 'Cancelar' : 'Cambiar'}
          </Button>
        </div>

        {pwOpen && (
          <div className="mt-4 space-y-3 border-t border-[var(--c-border)] pt-4">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Nueva contraseña
              </span>
              <input
                type="password"
                value={newPw}
                onChange={(e) => { setNewPw(e.target.value); setPwErr(null); }}
                placeholder="Mínimo 8 caracteres"
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Confirmar contraseña
              </span>
              <input
                type="password"
                value={cfmPw}
                onChange={(e) => { setCfmPw(e.target.value); setPwErr(null); }}
                placeholder="Repite la nueva contraseña"
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
              />
            </label>
            {pwErr && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--c-danger)]">
                <AlertTriangleIcon size={12} /> {pwErr}
              </p>
            )}
            {pwOk && (
              <p className="text-xs text-[var(--c-success)]">✓ Contraseña actualizada correctamente</p>
            )}
            <Button size="sm" loading={pwBusy} onClick={handleChangePw} disabled={!newPw || !cfmPw}>
              Guardar contraseña
            </Button>
          </div>
        )}
      </Card>

      {/* ── Verificación en dos pasos ────────────────────────────────────── */}
      <div className="mt-5">
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">Verificación en dos pasos (2FA)</p>
              <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
                {mfaStatus === 'on'
                  ? '✓ Activa — tu cuenta está protegida con TOTP.'
                  : mfaStatus === 'off'
                  ? 'Añade una capa extra con una app autenticadora (Google Authenticator, Authy…).'
                  : 'Comprobando estado…'}
              </p>
            </div>
            {mfaStatus === 'off' && (
              <Button variant="subtle" size="sm" loading={mfaBusy} onClick={startMfa}>
                Activar
              </Button>
            )}
            {mfaStatus === 'on' && (
              <Button variant="danger" size="sm" loading={mfaBusy} onClick={disableMfa}>
                Desactivar
              </Button>
            )}
          </div>

          {/* Flujo de configuración QR */}
          {mfaOpen && mfaQr && (
            <div className="mt-4 space-y-4 border-t border-[var(--c-border)] pt-4">
              <p className="text-xs text-[var(--c-text-muted)]">
                Escanea el código QR con tu app autenticadora y luego introduce el código de 6 dígitos que genera.
              </p>
              <div className="flex justify-center">
                <img
                  src={mfaQr}
                  alt="Código QR para 2FA"
                  className="h-44 w-44 rounded-lg border border-[var(--c-border)] bg-white p-2"
                />
              </div>
              <p className="text-center text-[10px] text-[var(--c-text-subtle)]">
                ¿No puedes escanear? Ingresa este código manualmente:
              </p>
              <div className="rounded-[var(--radius-sm)] bg-[var(--c-bg)] px-3 py-2 text-center font-mono text-xs tracking-widest text-[var(--c-text-muted)] break-all select-all">
                {mfaSecret}
              </div>
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                  Código de verificación
                </span>
                <input
                  value={mfaCode}
                  onChange={(e) => {
                    setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setMfaErr(null);
                  }}
                  placeholder="000000"
                  className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-center font-mono text-xl tracking-[0.4em] focus:border-[var(--c-primary)] focus:outline-none"
                />
              </label>
              {mfaErr && (
                <p className="flex items-center gap-1.5 text-xs text-[var(--c-danger)]">
                  <AlertTriangleIcon size={12} /> {mfaErr}
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setMfaOpen(false); setMfaCode(''); setMfaErr(null); }}
                >
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  loading={mfaBusy}
                  disabled={mfaCode.length !== 6}
                  onClick={verifyMfa}
                >
                  Verificar y activar
                </Button>
              </div>
            </div>
          )}

          {mfaErr && !mfaOpen && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--c-danger)]">
              <AlertTriangleIcon size={12} /> {mfaErr}
            </p>
          )}
        </Card>
      </div>

      {/* ── Sesiones activas ─────────────────────────────────────────────── */}
      <div className="mt-5">
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold">Sesiones activas</p>
              <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
                {sessionsOk
                  ? '✓ Otras sesiones cerradas correctamente.'
                  : 'Cierra la sesión en todos los demás dispositivos donde hayas iniciado sesión.'}
              </p>
            </div>
            <Button variant="subtle" size="sm" onClick={closeOtherSessions}>
              Cerrar otras
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function SectionIdioma() {
  const [lang, setLang] = useState<string>(
    () => localStorage.getItem('unichat.lang') ?? 'es-PE',
  );

  useEffect(() => { localStorage.setItem('unichat.lang', lang); }, [lang]);

  return (
    <div>
      <SectionTitle>Idioma</SectionTitle>
      <Card>
        <Select
          label="Idioma de la interfaz"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'es-PE', label: 'Español (Perú)' },
            { value: 'es-ES', label: 'Español (España)' },
            { value: 'en-US', label: 'English (US)' },
            { value: 'pt-BR', label: 'Português (Brasil)' },
          ]}
        />
        <div className="mt-4 flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--c-warning)]/40 bg-[var(--c-warning)]/8 px-3 py-2.5">
          <span className="mt-px text-sm leading-none">⚠️</span>
          <p className="text-xs text-[var(--c-warning)]">
            UniChat está actualmente disponible <strong>solo en español</strong>.
            Tu preferencia queda guardada para cuando se active el soporte multiidioma (i18n) en una próxima versión.
          </p>
        </div>
      </Card>
    </div>
  );
}

/* ====================== App settings ====================== */

function useDevices(kind?: MediaDeviceKind) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const refresh = async () => {
      try {
        // Pedimos un permiso transitorio para que los labels aparezcan
        try { await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* ignore */ }
        const list = await navigator.mediaDevices.enumerateDevices();
        setDevices(kind ? list.filter((d) => d.kind === kind) : list);
      } catch { /* not allowed */ }
    };
    void refresh();
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh);
  }, [kind]);
  return devices;
}

function SectionVozVideo() {
  const mics     = useDevices('audioinput');
  const speakers = useDevices('audiooutput');
  const [mic,    setMic]    = useState<string>(() => localStorage.getItem('unichat.mic') ?? '');
  const [speaker, setSpeaker] = useState<string>(() => localStorage.getItem('unichat.speaker') ?? '');
  const [micVol,  setMicVol]  = useState(80);
  const [spkVol,  setSpkVol]  = useState(95);
  const [voiceMode, setVoiceMode] = useState<'pst' | 'voice'>(
    () => (localStorage.getItem('unichat.voice-mode') as 'pst' | 'voice') ?? 'voice',
  );

  // Persistir selección de dispositivos
  useEffect(() => { if (mic)     localStorage.setItem('unichat.mic',        mic);     }, [mic]);
  useEffect(() => { if (speaker) localStorage.setItem('unichat.speaker',    speaker); }, [speaker]);
  useEffect(() => {              localStorage.setItem('unichat.voice-mode', voiceMode); }, [voiceMode]);

  return (
    <div>
      <SectionTitle>Voz y vídeo</SectionTitle>

      <Card>
        <SubTitle>Voz</SubTitle>
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Micrófono"
            value={mic || mics[0]?.deviceId || 'default'}
            onChange={setMic}
            options={mics.map((d) => ({ value: d.deviceId || 'default', label: d.label || 'Predeterminado del sistema' }))}
          />
          <Select
            label="Altavoces"
            value={speaker || speakers[0]?.deviceId || 'default'}
            onChange={setSpeaker}
            options={speakers.map((d) => ({ value: d.deviceId || 'default', label: d.label || 'Predeterminado del sistema' }))}
          />
          <Slider label="Volumen del micrófono" hint="%" value={micVol} min={0} max={100} onChange={setMicVol} />
          <Slider label="Volumen de los altavoces" hint="%" value={spkVol} min={0} max={100} onChange={setSpkVol} />
        </div>
        <MicTester />
      </Card>

      <div className="mt-5">
        <Card>
          <SubTitle>Modo de entrada</SubTitle>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setVoiceMode('voice')}
              className={[
                'rounded-[var(--radius-md)] border-2 p-3 text-left transition-colors',
                voiceMode === 'voice' ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
              ].join(' ')}
            >
              <div className="text-sm font-semibold">Detección de voz</div>
              <div className="mt-1 text-xs text-[var(--c-text-muted)]">El micrófono se activa cuando hables.</div>
            </button>
            <button
              onClick={() => setVoiceMode('pst')}
              className={[
                'rounded-[var(--radius-md)] border-2 p-3 text-left transition-colors',
                voiceMode === 'pst' ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
              ].join(' ')}
            >
              <div className="text-sm font-semibold">Pulsar para hablar</div>
              <div className="mt-1 text-xs text-[var(--c-text-muted)]">Mantén una tecla para transmitir.</div>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Mini medidor de audio en vivo usando AnalyserNode. */
function MicTester() {
  const [active, setActive] = useState(false);
  const [level, setLevel] = useState(0);
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    ctxRef.current?.close();
    cancelAnimationFrame(rafRef.current);
  }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteTimeDomainData(buf);
        let max = 0;
        for (const v of buf) max = Math.max(max, Math.abs(v - 128));
        setLevel(Math.min(1, max / 64));
        rafRef.current = requestAnimationFrame(tick);
      };
      setActive(true);
      tick();
    } catch { /* user cancel */ }
  };

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    ctxRef.current?.close();
    cancelAnimationFrame(rafRef.current);
    setActive(false);
    setLevel(0);
  };

  return (
    <div className="mt-5 flex items-center gap-3">
      <Button size="sm" onClick={active ? stop : start} variant={active ? 'danger' : 'primary'}>
        {active ? 'Detener prueba' : 'Prueba de micrófono'}
      </Button>
      <div className="flex h-3 flex-1 overflow-hidden rounded-full bg-[var(--c-border)]">
        {Array.from({ length: 32 }).map((_, i) => (
          <span
            key={i}
            className="mr-px h-full flex-1"
            style={{
              background: i / 32 <= level
                ? `linear-gradient(90deg, var(--c-primary), var(--c-secondary))`
                : 'transparent',
              transition: 'background 80ms linear',
            }}
          />
        ))}
      </div>
    </div>
  );
}

function SectionCamara() {
  const cams = useDevices('videoinput');
  const [cam, setCam] = useState(() => localStorage.getItem('unichat.cam') ?? '');

  // Persistir selección de cámara
  useEffect(() => { if (cam) localStorage.setItem('unichat.cam', cam); }, [cam]);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const start = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: cam ? { deviceId: { exact: cam } } : true,
      });
      setStream(s);
    } catch { /* user denied */ }
  };

  return (
    <div>
      <SectionTitle>Cámara</SectionTitle>
      <Card>
        <Select
          label="Dispositivo"
          value={cam || cams[0]?.deviceId || 'default'}
          onChange={setCam}
          options={cams.map((d) => ({ value: d.deviceId || 'default', label: d.label || 'Cámara del sistema' }))}
        />

        <div className="mt-5 flex flex-col items-center gap-4">
          <div className="flex h-56 w-full max-w-md items-center justify-center overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-black">
            {stream
              ? <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
              : <span className="text-sm text-[var(--c-text-subtle)]">Sin previsualización</span>}
          </div>

          <div className="flex gap-2">
            <Button size="sm" onClick={start}>Probar cámara</Button>
            {stream && (
              <Button size="sm" variant="danger"
                onClick={() => { stream.getTracks().forEach((t) => t.stop()); setStream(null); }}
              >
                Detener
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function SectionTransmision() {
  const [quality, setQuality] = useState<'auto' | '480p' | '720p' | '1080p'>(
    () => (localStorage.getItem('unichat.video-quality') as 'auto' | '480p' | '720p' | '1080p') ?? 'auto',
  );
  const [fps, setFps] = useState<'30' | '60'>(
    () => (localStorage.getItem('unichat.video-fps') as '30' | '60') ?? '30',
  );
  const [audio, setAudio] = useState(
    () => localStorage.getItem('unichat.screen-audio') === 'true',
  );

  useEffect(() => { localStorage.setItem('unichat.video-quality', quality); }, [quality]);
  useEffect(() => { localStorage.setItem('unichat.video-fps', fps); }, [fps]);
  useEffect(() => { localStorage.setItem('unichat.screen-audio', String(audio)); }, [audio]);

  return (
    <div>
      <SectionTitle>Transmisión</SectionTitle>
      <Card>
        <SubTitle>Calidad de vídeo</SubTitle>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['auto', '480p', '720p', '1080p'] as const).map((q) => (
            <button
              key={q}
              onClick={() => setQuality(q)}
              className={[
                'rounded-[var(--radius-md)] border-2 p-3 text-sm transition-colors',
                quality === q ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
              ].join(' ')}
            >
              {q === 'auto' ? 'Auto' : q}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-[var(--c-text-subtle)]">
          Se aplica a la próxima sesión de cámara en canales de voz.
        </p>
      </Card>

      <div className="mt-5">
        <Card>
          <SubTitle>Cuadros por segundo</SubTitle>
          <div className="grid grid-cols-2 gap-3">
            {(['30', '60'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFps(f)}
                className={[
                  'rounded-[var(--radius-md)] border-2 p-3 text-sm transition-colors',
                  fps === f ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]' : 'border-[var(--c-border)] hover:border-[var(--c-border-strong)]',
                ].join(' ')}
              >
                {f} FPS
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <Toggle
            on={audio}
            onChange={setAudio}
            label="Compartir audio del sistema"
            hint="Cuando compartes pantalla, también se transmite el audio del escritorio."
          />
        </Card>
      </div>
    </div>
  );
}

function SectionSonidos() {
  const [master, setMaster] = useState<number>(
    () => parseInt(localStorage.getItem('unichat.sound-vol') ?? '80', 10),
  );
  const [join,  setJoin]  = useState(() => localStorage.getItem('unichat.sound-join')    !== 'false');
  const [leave, setLeave] = useState(() => localStorage.getItem('unichat.sound-leave')   !== 'false');
  const [msg,   setMsg]   = useState(() => localStorage.getItem('unichat.sound-message') !== 'false');
  const [mute,  setMute]  = useState(() => localStorage.getItem('unichat.sound-mute')    !== 'false');

  useEffect(() => { localStorage.setItem('unichat.sound-vol',     String(master)); }, [master]);
  useEffect(() => { localStorage.setItem('unichat.sound-join',    String(join));   }, [join]);
  useEffect(() => { localStorage.setItem('unichat.sound-leave',   String(leave));  }, [leave]);
  useEffect(() => { localStorage.setItem('unichat.sound-message', String(msg));    }, [msg]);
  useEffect(() => { localStorage.setItem('unichat.sound-mute',    String(mute));   }, [mute]);

  const EVENTS: Array<{ key: 'join' | 'leave' | 'message' | 'mute'; label: string; on: boolean; setOn: (v: boolean) => void }> = [
    { key: 'join',    label: 'Alguien se une al canal',  on: join,  setOn: setJoin  },
    { key: 'leave',   label: 'Alguien sale del canal',   on: leave, setOn: setLeave },
    { key: 'message', label: 'Mensaje nuevo',            on: msg,   setOn: setMsg   },
    { key: 'mute',    label: 'Silenciar / Desilenciar',  on: mute,  setOn: setMute  },
  ];

  return (
    <div>
      <SectionTitle>Sonidos</SectionTitle>
      <Card>
        <Slider label="Volumen general" hint="%" value={master} min={0} max={100} onChange={setMaster} />
        <button
          type="button"
          onClick={() => playUniSound('message', master)}
          className="mt-3 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-3 py-1.5 text-xs text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
        >
          ▶ Probar volumen
        </button>
      </Card>

      <div className="mt-5">
        <Card>
          <SubTitle>Eventos de sonido</SubTitle>
          <div className="divide-y divide-[var(--c-border)]">
            {EVENTS.map(({ key, label, on, setOn }) => (
              <div key={key} className="flex items-center gap-2">
                {/* Toggle ocupa todo el espacio disponible */}
                <div className="flex-1 min-w-0">
                  <Toggle on={on} onChange={setOn} label={label} />
                </div>
                {/* Botón de prueba fuera del label */}
                <button
                  type="button"
                  onClick={() => playUniSound(key, master)}
                  title={`Probar: ${label}`}
                  className="flex-none rounded-full border border-[var(--c-border)] p-1.5 text-[10px] leading-none text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
                >
                  ▶
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SectionAtajos() {
  const SHORTCUTS: Array<{ keys: string; label: string }> = [
    { keys: 'Ctrl + K',          label: 'Búsqueda rápida' },
    { keys: 'Ctrl + ↑ / ↓',      label: 'Cambiar de canal' },
    { keys: 'Ctrl + Shift + M',  label: 'Silenciar / Desilenciar micrófono' },
    { keys: 'Ctrl + Shift + D',  label: 'Silenciar / Desilenciar audio' },
    { keys: 'Ctrl + Shift + V',  label: 'Encender / Apagar cámara' },
    { keys: 'Ctrl + Shift + S',  label: 'Compartir / Detener pantalla' },
    { keys: 'Ctrl + ,',          label: 'Abrir ajustes' },
    { keys: 'Esc',               label: 'Cerrar diálogos' },
  ];
  return (
    <div>
      <SectionTitle>Atajos de teclado</SectionTitle>
      <Card>
        <div className="divide-y divide-[var(--c-border)]">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between py-3">
              <span className="text-sm">{s.label}</span>
              <kbd className="rounded-md border border-[var(--c-border)] bg-[var(--c-bg)] px-2 py-1 font-mono text-xs">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function SectionAvanzado() {
  const [hwaccel,   setHwaccel]   = useState(() => localStorage.getItem('unichat.hwaccel')   !== 'false');
  const [reduced,   setReduced]   = useState(() => localStorage.getItem('unichat.reduced')   === 'true');
  const [dev,       setDev]       = useState(() => localStorage.getItem('unichat.dev')       === 'true');
  const [telemetry, setTelemetry] = useState(() => localStorage.getItem('unichat.telemetry') !== 'false');

  useEffect(() => { localStorage.setItem('unichat.hwaccel',   String(hwaccel));   }, [hwaccel]);
  useEffect(() => { localStorage.setItem('unichat.reduced',   String(reduced));   }, [reduced]);
  useEffect(() => { localStorage.setItem('unichat.dev',       String(dev));       }, [dev]);
  useEffect(() => { localStorage.setItem('unichat.telemetry', String(telemetry)); }, [telemetry]);

  /* ── Almacenamiento real ─────────────────────────────────────────────── */
  const [storageUsed,  setStorageUsed]  = useState<number | null>(null);
  const [storageQuota, setStorageQuota] = useState<number | null>(null);
  const [clearingCache,  setClearingCache]  = useState(false);
  const [clearingLocal,  setClearingLocal]  = useState(false);
  const [cacheCleared,   setCacheCleared]   = useState(false);
  const [localCleared,   setLocalCleared]   = useState(false);

  const refreshStorage = () => {
    navigator.storage?.estimate?.()
      .then((est) => {
        setStorageUsed(est.usage ?? 0);
        setStorageQuota(est.quota ?? 0);
      })
      .catch(() => {});
  };

  useEffect(refreshStorage, []);

  const fmtBytes = (b: number): string => {
    if (b < 1024)             return `${b} B`;
    if (b < 1024 * 1024)      return `${(b / 1024).toFixed(1)} KB`;
    if (b < 1024 ** 3)        return `${(b / 1024 / 1024).toFixed(1)} MB`;
    return `${(b / 1024 ** 3).toFixed(2)} GB`;
  };

  const clearCache = async () => {
    setClearingCache(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      refreshStorage();
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 2500);
    } finally {
      setClearingCache(false);
    }
  };

  const clearLocalData = () => {
    setClearingLocal(true);
    // Borrar solo claves de UniChat (no las de Supabase/auth)
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('unichat.')) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    refreshStorage();
    setClearingLocal(false);
    setLocalCleared(true);
    setTimeout(() => setLocalCleared(false), 2500);
  };

  const usedPct = storageUsed !== null && storageQuota
    ? Math.min(100, (storageUsed / storageQuota) * 100)
    : null;

  return (
    <div>
      <SectionTitle>Avanzado</SectionTitle>
      <Card>
        <div className="divide-y divide-[var(--c-border)]">
          <Toggle on={hwaccel}   onChange={setHwaccel}   label="Aceleración por hardware" hint="Mejora el rendimiento de la cámara y el video." />
          <Toggle on={reduced}   onChange={setReduced}   label="Modo de bajo consumo"     hint="Reduce animaciones y efectos visuales." />
          <Toggle on={dev}       onChange={setDev}       label="Modo desarrollador"       hint="Muestra IDs y atributos internos en menús contextuales." />
          <Toggle on={telemetry} onChange={setTelemetry} label="Telemetría anónima"       hint="Comparte estadísticas de uso anónimas para mejorar UniChat." />
        </div>
      </Card>

      <div className="mt-5">
        <Card>
          <SubTitle>Almacenamiento</SubTitle>

          {/* Barra de uso real */}
          {storageUsed !== null ? (
            <div className="mb-4">
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-xs text-[var(--c-text-muted)]">Uso del origen (este sitio)</span>
                <span className="text-xs font-semibold tabular-nums">
                  {fmtBytes(storageUsed)}
                  {storageQuota ? ` / ${fmtBytes(storageQuota)}` : ''}
                </span>
              </div>
              {usedPct !== null && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--c-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--c-primary)] transition-all"
                    style={{ width: `${usedPct.toFixed(1)}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="mb-3 text-xs text-[var(--c-text-subtle)]">Calculando uso de almacenamiento…</p>
          )}

          <div className="divide-y divide-[var(--c-border)]">
            <Row
              label="Caché del navegador"
              value={cacheCleared ? '✓ Caché limpiada' : 'Service Workers y recursos en caché'}
              action={
                <Button variant="subtle" size="sm" loading={clearingCache} onClick={clearCache}>
                  Limpiar
                </Button>
              }
            />
            <Row
              label="Datos locales (UniChat)"
              value={localCleared ? '✓ Preferencias borradas' : 'Configuración y preferencias guardadas'}
              action={
                <Button variant="subtle" size="sm" loading={clearingLocal} onClick={clearLocalData}>
                  Borrar
                </Button>
              }
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ====================== Soporte ====================== */

const PRIO_BADGE: Record<string, string> = {
  alta:  'bg-[var(--c-danger-soft)] text-[var(--c-danger)]',
  media: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]',
  baja:  'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]',
};

const ESTADO_SOPORTE_BADGE: Record<string, string> = {
  no_leido: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]',
  leido:    'bg-[var(--c-primary-soft)] text-[var(--c-primary)]',
  resuelto: 'bg-[var(--c-success)]/15 text-[var(--c-success)]',
};

const ESTADO_SOPORTE_LABEL: Record<string, string> = {
  no_leido: 'No leído',
  leido:    'Leído por soporte',
  resuelto: 'Resuelto',
};

const CATEGORIA_LABEL: Record<string, string> = {
  tecnico:        'Técnico',
  academico:      'Académico',
  administrativo: 'Administrativo',
  general:        'General',
};

function EstadoSoporteBadge({ estado }: { estado?: string | null }) {
  const e = estado ?? 'no_leido';
  return (
    <span className={`flex-none rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${ESTADO_SOPORTE_BADGE[e] ?? ESTADO_SOPORTE_BADGE.no_leido}`}>
      {ESTADO_SOPORTE_LABEL[e] ?? e}
    </span>
  );
}

function SectionSoporte() {
  const { user } = useSession();
  const [tab, setTab] = useState<'activos' | 'historial'>('activos');
  const [view, setView] = useState<'list' | 'form' | 'detail'>('list');
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TicketAdmin | null>(null);

  const [asunto, setAsunto]       = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoria, setCategoria] = useState<TicketCategoria>('tecnico');
  const [sending, setSending]     = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent]           = useState(false);

  const loadTickets = () => {
    if (!user?.id) return;
    setLoading(true);
    getMisCasos(user.id, 'ticket')
      .then(setTickets)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(loadTickets, [user?.id]);

  useEffect(() => {
    // refrescar el ticket abierto en detalle cada vez que recargamos la lista (estado, código, etc.)
    if (view === 'detail' && selected) {
      const fresh = tickets.find((t) => t.id === selected.id);
      if (fresh) setSelected(fresh);
    }
  }, [tickets]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEnviar = async () => {
    if (!asunto.trim())      { setSendError('El asunto es requerido.'); return; }
    if (!descripcion.trim()) { setSendError('Describe el problema.'); return; }
    setSending(true);
    setSendError(null);
    try {
      await crearCasoSoporte(asunto.trim(), descripcion.trim(), categoria);
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setAsunto(''); setDescripcion(''); setCategoria('tecnico');
        setView('list');
        loadTickets();
      }, 2200);
    } catch (e: any) {
      setSendError(e.message ?? 'Error al enviar');
    } finally {
      setSending(false);
    }
  };

  const activos = tickets.filter((t) => t.estado_soporte !== 'resuelto');
  const historial = tickets.filter((t) => t.estado_soporte === 'resuelto');
  const visibles = tab === 'activos' ? activos : historial;

  /* ─── Success ─── */
  if (sent) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-success)]/15 text-3xl">✓</div>
        <p className="text-base font-semibold text-[var(--c-success)]">¡Ticket enviado!</p>
        <p className="text-sm text-[var(--c-text-muted)]">
          El equipo de soporte revisará tu solicitud y te responderá a la brevedad.
        </p>
      </div>
    );
  }

  /* ─── Form ─── */
  if (view === 'form') {
    return (
      <div>
        <div className="mb-5 flex items-center gap-3">
          <button
            onClick={() => { setView('list'); setSendError(null); }}
            className="rounded-[var(--radius-sm)] border border-[var(--c-border)] px-2.5 py-1.5 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
          >
            ← Volver
          </button>
          <h2 className="text-xl font-semibold tracking-tight">Nuevo ticket</h2>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Asunto <span className="text-[var(--c-danger)]">*</span>
            </span>
            <input
              value={asunto}
              onChange={(e) => { setAsunto(e.target.value); setSendError(null); }}
              maxLength={100}
              placeholder="Describe brevemente el problema…"
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Categoría
            </span>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as TicketCategoria)}
              className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            >
              <option value="tecnico">Técnico</option>
              <option value="academico">Académico</option>
              <option value="administrativo">Administrativo</option>
              <option value="general">General</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Descripción <span className="text-[var(--c-danger)]">*</span>
            </span>
            <textarea
              value={descripcion}
              onChange={(e) => { setDescripcion(e.target.value); setSendError(null); }}
              rows={5}
              maxLength={1000}
              placeholder="Explica el problema con detalle: qué ocurrió, cuándo y qué esperabas que pasara…"
              className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] px-4 py-3 text-sm text-[var(--c-text)] placeholder-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none"
            />
            <p className="mt-1 text-right text-[10px] text-[var(--c-text-subtle)]">{descripcion.length}/1000</p>
          </label>
        </div>

        {sendError && (
          <div className="mt-3 flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
            <AlertTriangleIcon size={13} /> {sendError}
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <Button variant="subtle" onClick={() => { setView('list'); setSendError(null); }}>
            Cancelar
          </Button>
          <Button
            onClick={handleEnviar}
            disabled={sending || !asunto.trim() || !descripcion.trim()}
            loading={sending}
            leading={<SendIcon size={13} />}
          >
            Enviar ticket
          </Button>
        </div>
      </div>
    );
  }

  /* ─── Detail ─── */
  if (view === 'detail' && selected) {
    const cerrado = selected.estado_soporte === 'resuelto';
    return (
      <div>
        <div className="mb-5 flex items-center gap-3">
          <button
            onClick={() => setView('list')}
            className="rounded-[var(--radius-sm)] border border-[var(--c-border)] px-2.5 py-1.5 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
          >
            ← Volver
          </button>
          <h2 className="text-xl font-semibold tracking-tight">
            {selected.codigo_seguimiento ? `Ticket #${selected.codigo_seguimiento}` : 'Ticket enviado'}
          </h2>
        </div>

        <Card>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-sm font-semibold">{selected.asunto}</h3>
            <EstadoSoporteBadge estado={selected.estado_soporte} />
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-[var(--c-border)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--c-text-subtle)]">
              {CATEGORIA_LABEL[selected.categoria]}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${PRIO_BADGE[selected.prioridad]}`}>
              {selected.prioridad}
            </span>
          </div>

          {selected.descripcion && (
            <p className="mb-4 rounded-[var(--radius-sm)] bg-[var(--c-bg)] px-4 py-3 text-sm text-[var(--c-text-muted)]">
              {selected.descripcion}
            </p>
          )}

          {!selected.estado_soporte || selected.estado_soporte === 'no_leido' ? (
            <p className="mb-4 text-xs text-[var(--c-warning)]">⏳ En espera de que soporte lea tu caso.</p>
          ) : (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Chat con soporte
              </p>
              <SoporteChatPanel conversacionId={selected.conversacion_id ?? null} readOnly={cerrado} />
            </div>
          )}
        </Card>

        <p className="mt-2 text-right text-[10px] text-[var(--c-text-subtle)]">
          Enviado {relativeTime(selected.created_at)}
        </p>
      </div>
    );
  }

  /* ─── List ─── */
  return (
    <div>
      <SectionTitle>Soporte técnico</SectionTitle>

      <div className="mb-4 flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] p-1 w-fit">
        {(['activos', 'historial'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={[
              'rounded-[var(--radius-sm)] px-3 py-1 text-xs font-semibold capitalize transition-colors',
              tab === k ? 'bg-[var(--c-primary)] text-white' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
            ].join(' ')}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--c-text-muted)]">
          {loading ? '' : visibles.length > 0
            ? `${visibles.length} ticket${visibles.length !== 1 ? 's' : ''}`
            : tab === 'activos' ? 'No tienes tickets activos.' : 'Sin tickets resueltos aún.'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={loadTickets}
            className="flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-2.5 py-1.5 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
          >
            <RefreshIcon size={11} /> Actualizar
          </button>
          <button
            onClick={() => { setView('form'); setSendError(null); }}
            className="flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <SendIcon size={12} /> Nuevo ticket
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-[var(--radius-md)] bg-[var(--c-bg-raised)]" />
          ))}
        </div>
      ) : visibles.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <MegaphoneIcon size={32} className="text-[var(--c-text-subtle)]" />
            <p className="text-sm text-[var(--c-text-muted)]">
              {tab === 'activos' ? 'No tienes tickets activos.' : 'Aún no tienes tickets resueltos.'}
            </p>
            {tab === 'activos' && (
              <>
                <p className="text-xs text-[var(--c-text-subtle)]">
                  ¿Tienes algún problema técnico o duda? Crea un ticket y te ayudamos.
                </p>
                <button
                  onClick={() => setView('form')}
                  className="mt-1 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  Crear primer ticket
                </button>
              </>
            )}
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {visibles.map((t) => (
            <button
              key={t.id}
              onClick={() => { setSelected(t); setView('detail'); }}
              className="w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] p-4 text-left transition-colors hover:border-[var(--c-border-strong)]"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium">{t.asunto}</p>
                <EstadoSoporteBadge estado={t.estado_soporte} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-[10px] text-[var(--c-text-subtle)]">{CATEGORIA_LABEL[t.categoria]}</span>
                <span className="text-[10px] text-[var(--c-text-subtle)]">·</span>
                <span className="text-[10px] text-[var(--c-text-subtle)]">{relativeTime(t.created_at)}</span>
                {t.codigo_seguimiento && (
                  <>
                    <span className="text-[10px] text-[var(--c-text-subtle)]">·</span>
                    <span className="text-[10px] font-mono font-medium text-[var(--c-primary)]">#{t.codigo_seguimiento}</span>
                  </>
                )}
              </div>
              {t.descripcion && (
                <p className="mt-1 truncate text-[11px] text-[var(--c-text-muted)]">{t.descripcion}</p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ====================== Solicitudes de cuenta ====================== */

const TIPO_CFG_SOL: Record<TipoSolicitud, { label: string; cls: string; desc: string; icon: string }> = {
  eliminacion:  {
    label: 'Eliminar mi cuenta',
    cls: 'border-red-500/40 bg-red-500/5 hover:border-red-500/60',
    desc: 'Elimina permanentemente tu cuenta y todos tus datos. Esta acción es irreversible.',
    icon: '🗑️',
  },
  suspension:   {
    label: 'Suspender mi cuenta',
    cls: 'border-amber-500/40 bg-amber-500/5 hover:border-amber-500/60',
    desc: 'Suspende temporalmente tu acceso. Podrás solicitar reactivación en el futuro.',
    icon: '⏸️',
  },
  reactivacion: {
    label: 'Reactivar mi cuenta',
    cls: 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500/60',
    desc: 'Solicita la reactivación de tu cuenta si está suspendida.',
    icon: '▶️',
  },
};

function SolEstadoBadge({ estado }: { estado?: string | null }) {
  return <EstadoSoporteBadge estado={estado} />;
}

function SectionSolicitudesCuenta() {
  const { user } = useSession();
  const [tab, setTab] = useState<'activas' | 'historial'>('activas');
  const [view, setView] = useState<'list' | 'form'>('list');
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selected, setSelected] = useState<TicketAdmin | null>(null);

  // Form state
  const [tipo, setTipo] = useState<TipoSolicitud>('eliminacion');
  const [motivo, setMotivo] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const loadTickets = () => {
    if (!user?.id) return;
    setLoadingList(true);
    getMisCasos(user.id, 'solicitud')
      .then(setTickets)
      .catch(() => {})
      .finally(() => setLoadingList(false));
  };

  useEffect(loadTickets, [user?.id]);

  useEffect(() => {
    if (selected) {
      const fresh = tickets.find((t) => t.id === selected.id);
      if (fresh) setSelected(fresh);
    }
  }, [tickets]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEnviar = async () => {
    if (!motivo.trim()) { setSendError('Describe el motivo de tu solicitud.'); return; }
    setSending(true);
    setSendError(null);
    try {
      const asuntos: Record<TipoSolicitud, string> = {
        eliminacion: 'Solicitud de eliminación de cuenta',
        suspension: 'Solicitud de suspensión de cuenta',
        reactivacion: 'Solicitud de reactivación de cuenta',
      };
      await crearCasoSoporte(asuntos[tipo], motivo.trim(), 'administrativo', tipo);
      setSent(true);
      setMotivo('');
      setTimeout(() => {
        setSent(false);
        setView('list');
        loadTickets();
      }, 2200);
    } catch (e: any) {
      setSendError(e.message ?? 'Error al enviar la solicitud');
    } finally {
      setSending(false);
    }
  };

  const activas = tickets.filter((t) => t.estado_soporte !== 'resuelto');
  const historial = tickets.filter((t) => t.estado_soporte === 'resuelto');
  const visibles = tab === 'activas' ? activas : historial;

  /* ─── List view ─── */
  if (view === 'list') {
    return (
      <div>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">Solicitudes de cuenta</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={loadTickets}
              className="flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-2.5 py-1.5 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
            >
              <RefreshIcon size={11} /> Actualizar
            </button>
            <button
              onClick={() => { setView('form'); setSent(false); setSendError(null); }}
              className="flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <ClipboardIcon size={12} /> Nueva solicitud
            </button>
          </div>
        </div>

        <p className="mb-4 text-sm text-[var(--c-text-muted)]">
          Desde aquí puedes solicitar la eliminación, suspensión o reactivación de tu cuenta.
          Soporte técnico revisa tu caso por chat y, si corresponde, la deriva a Admin Universitario para la decisión final.
        </p>

        <div className="mb-4 flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] p-1 w-fit">
          {(['activas', 'historial'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={[
                'rounded-[var(--radius-sm)] px-3 py-1 text-xs font-semibold capitalize transition-colors',
                tab === k ? 'bg-[var(--c-primary)] text-white' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              {k}
            </button>
          ))}
        </div>

        {loadingList ? (
          <div className="flex justify-center py-10">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          </div>
        ) : visibles.length === 0 ? (
          <Card>
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <ClipboardIcon size={32} className="text-[var(--c-text-subtle)]" />
              <p className="text-sm text-[var(--c-text-muted)]">
                {tab === 'activas' ? 'No tienes solicitudes activas.' : 'Sin solicitudes resueltas aún.'}
              </p>
              {tab === 'activas' && (
                <button
                  onClick={() => setView('form')}
                  className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  Crear primera solicitud
                </button>
              )}
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-[1fr_280px]">
            {/* Ticket list */}
            <div className="space-y-2">
              {visibles.map((t) => {
                const tipoCfg = t.tipo_solicitud ? TIPO_CFG_SOL[t.tipo_solicitud] : null;
                const isSelected = selected?.id === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setSelected(isSelected ? null : t)}
                    className={[
                      'w-full rounded-[var(--radius-md)] border p-4 text-left transition-all',
                      isSelected
                        ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                        : 'border-[var(--c-border)] bg-[var(--c-bg-raised)] hover:border-[var(--c-border-strong)]',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {tipoCfg && <span>{tipoCfg.icon}</span>}
                        <p className="text-sm font-semibold">{t.asunto}</p>
                      </div>
                      <SolEstadoBadge estado={t.estado_soporte} />
                    </div>
                    {t.descripcion && (
                      <p className="mt-1.5 truncate text-xs text-[var(--c-text-muted)]">{t.descripcion}</p>
                    )}
                    <p className="mt-1.5 text-[10px] text-[var(--c-text-subtle)]">Enviado {relativeTime(t.created_at)}</p>
                  </button>
                );
              })}
            </div>

            {/* Detail sidebar */}
            {selected && (
              <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Detalle</p>

                <div className="mb-3 flex flex-wrap gap-1.5">
                  {selected.tipo_solicitud && (
                    <span className="rounded-full bg-[var(--c-bg-raised)] px-2 py-0.5 text-[10px] font-bold uppercase">
                      {TIPO_CFG_SOL[selected.tipo_solicitud]?.icon} {TIPO_CFG_SOL[selected.tipo_solicitud]?.label}
                    </span>
                  )}
                  <SolEstadoBadge estado={selected.estado_soporte} />
                </div>

                {selected.codigo_seguimiento && (
                  <p className="mb-3 font-mono text-xs font-semibold text-[var(--c-primary)]">#{selected.codigo_seguimiento}</p>
                )}

                {selected.derivado_admin_uni && (
                  <p className="mb-3 rounded-[var(--radius-sm)] bg-[var(--c-warning)]/10 px-2.5 py-2 text-[11px] text-[var(--c-warning)]">
                    Aprobada por soporte, en espera de la decisión final de Admin Universitario.
                  </p>
                )}

                {!selected.estado_soporte || selected.estado_soporte === 'no_leido' ? (
                  <p className="mt-3 text-[10px] text-[var(--c-warning)]">
                    ⏳ En espera de que soporte lea tu solicitud.
                  </p>
                ) : (
                  <div className="mt-3 border-t border-[var(--c-border)] pt-3">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                      Chat con soporte
                    </p>
                    <SoporteChatPanel
                      conversacionId={selected.conversacion_id ?? null}
                      readOnly={selected.estado_soporte === 'resuelto'}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ─── Form view ─── */
  if (sent) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-success)]/15 text-3xl">✓</div>
        <p className="text-base font-semibold text-[var(--c-success)]">¡Solicitud enviada correctamente!</p>
        <p className="max-w-sm text-sm text-[var(--c-text-muted)]">
          Tu solicitud fue recibida y está siendo revisada por el administrador universitario.
          Te notificaremos cuando haya una respuesta.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => { setView('list'); setSendError(null); }}
          className="rounded-[var(--radius-sm)] border border-[var(--c-border)] px-2.5 py-1.5 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
        >
          ← Volver
        </button>
        <h2 className="text-xl font-semibold tracking-tight">Nueva solicitud</h2>
      </div>

      {/* Tipo selector */}
      <div className="mb-5 grid gap-3">
        {(Object.entries(TIPO_CFG_SOL) as [TipoSolicitud, typeof TIPO_CFG_SOL[TipoSolicitud]][]).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setTipo(key)}
            className={[
              'flex items-start gap-3 rounded-[var(--radius-md)] border-2 p-4 text-left transition-all',
              tipo === key
                ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                : `border-[var(--c-border)] ${cfg.cls}`,
            ].join(' ')}
          >
            <span className="text-xl">{cfg.icon}</span>
            <div>
              <p className="text-sm font-semibold">{cfg.label}</p>
              <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">{cfg.desc}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Warning for eliminacion */}
      {tipo === 'eliminacion' && (
        <div className="mb-5 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-red-500/20 bg-red-500/8 px-4 py-3 text-sm text-red-400">
          <AlertTriangleIcon size={15} className="mt-0.5 shrink-0" />
          <p><strong>Advertencia:</strong> La eliminación es <strong>permanente e irreversible</strong>. Perderás todos tus cursos, mensajes e historial.</p>
        </div>
      )}

      {/* Motivo */}
      <div className="mb-4">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Motivo <span className="text-[var(--c-danger)]">*</span>
        </label>
        <textarea
          value={motivo}
          onChange={(e) => { setMotivo(e.target.value); setSendError(null); }}
          rows={4}
          maxLength={500}
          placeholder="Describe el motivo de tu solicitud..."
          className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] px-4 py-3 text-sm text-[var(--c-text)] placeholder-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none"
        />
        <p className="mt-1 text-right text-[10px] text-[var(--c-text-subtle)]">{motivo.length}/500</p>
      </div>

      {sendError && (
        <div className="mb-4 flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
          <AlertTriangleIcon size={13} /> {sendError}
        </div>
      )}

      <div className="flex gap-3">
        <Button variant="subtle" onClick={() => { setView('list'); setSendError(null); }}>
          Cancelar
        </Button>
        <Button
          onClick={handleEnviar}
          disabled={sending || !motivo.trim()}
          leading={sending ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <ClipboardIcon size={13} />}
        >
          Enviar solicitud
        </Button>
      </div>
    </div>
  );
}

