import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellIcon, ChatIcon, MegaphoneIcon } from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { useNotifications } from '../hooks';
import type { Notificacion } from '../service';

export function NotificationBell() {
  const { items, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen]     = useState(false);
  const btnRef              = useRef<HTMLButtonElement>(null);
  const panelRef            = useRef<HTMLDivElement>(null);
  const [pos, setPos]       = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const navigate            = useNavigate();

  /* Calcular posición del panel al abrir */
  useEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 6, left: r.left });
  }, [open]);

  /* Cerrar al hacer clic fuera */
  useEffect(() => {
    if (!open) return;
    const fn = (e: MouseEvent) => {
      if (
        !btnRef.current?.contains(e.target as Node) &&
        !panelRef.current?.contains(e.target as Node)
      ) setOpen(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [open]);

  const handleClick = async (n: Notificacion) => {
    setOpen(false);
    await markRead(n.id);
    if (n.entidad_tipo === 'conversacion' && n.entidad_id) {
      navigate(`/app/chats/${n.entidad_id}`);
    }
  };

  const TypeIcon = ({ tipo }: { tipo: Notificacion['tipo'] }) => {
    if (tipo === 'anuncio') return <MegaphoneIcon size={14} />;
    return <ChatIcon size={14} />;
  };

  return (
    <>
      {/* Botón campana */}
      <button
        ref={btnRef}
        onClick={() => setOpen((v) => !v)}
        aria-label="Notificaciones"
        title="Notificaciones"
        className={[
          'relative flex h-7 w-7 items-center justify-center rounded-md transition-colors',
          open
            ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
            : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
        ].join(' ')}
      >
        <BellIcon size={16} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-[var(--c-danger)] px-[3px] text-[8px] font-bold leading-none text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Panel flotante */}
      {open && (
        <div
          ref={panelRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 1000 }}
          className="flex w-80 flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-xl"
        >
          {/* Cabecera */}
          <div className="flex items-center justify-between border-b border-[var(--c-border)] px-4 py-3">
            <span className="text-sm font-semibold">Notificaciones</span>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-[11px] text-[var(--c-primary)] hover:underline"
              >
                Marcar todas como leídas
              </button>
            )}
          </div>

          {/* Lista */}
          <ul className="max-h-[380px] overflow-y-auto divide-y divide-[var(--c-border)]">
            {items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-[var(--c-text-subtle)]">
                Sin notificaciones por ahora
              </li>
            )}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => handleClick(n)}
                  className={[
                    'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-bg-raised)]',
                    !n.leida && 'bg-[var(--c-primary-soft)]/40',
                  ].filter(Boolean).join(' ')}
                >
                  {/* Punto no leído */}
                  <span className="mt-1 flex-none">
                    {!n.leida
                      ? <span className="block h-2 w-2 rounded-full bg-[var(--c-primary)]" />
                      : <span className="block h-2 w-2 rounded-full bg-transparent" />
                    }
                  </span>

                  {/* Icono tipo */}
                  <span className="mt-0.5 flex-none text-[var(--c-text-muted)]">
                    <TypeIcon tipo={n.tipo} />
                  </span>

                  {/* Texto */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium leading-snug">{n.titulo}</p>
                    {n.cuerpo && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--c-text-muted)]">
                        {n.cuerpo}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-[var(--c-text-subtle)]">
                      {relativeTime(n.created_at)}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
