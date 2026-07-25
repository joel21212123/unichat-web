import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../../../app/providers/SessionProvider';
import { Avatar } from '../../../shared/components/Avatar';
import { SearchIcon } from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import {
  globalSearch,
  type GlobalSearchResults,
  type SearchConvResult,
  type SearchContactResult,
  type SearchMsgResult,
} from '../service';

const CONV_ICON: Record<string, string> = {
  privada: '💬',
  grupal: '🎓',
  institucional: '🏫',
  canal_personal: '#',
};

export function SearchPage() {
  const { user }           = useSession();
  const navigate           = useNavigate();
  const [query, setQuery]  = useState('');
  const [results, setResults] = useState<GlobalSearchResults>({
    conversaciones: [], mensajes: [], contactos: [],
  });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    if (!user || !query.trim()) {
      setResults({ conversaciones: [], mensajes: [], contactos: [] });
      return;
    }
    const t = setTimeout(() => {
      setLoading(true);
      globalSearch(query, user.id)
        .then(setResults)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 280);
    return () => clearTimeout(t);
  }, [query, user]);

  const isEmpty = !results.conversaciones.length && !results.mensajes.length && !results.contactos.length;

  return (
    <div className="flex h-full flex-col bg-[var(--c-bg)]">

      {/* ── Barra de búsqueda ── */}
      <div className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--field-bg)] px-4 py-2.5 focus-within:border-[var(--c-primary)] focus-within:shadow-[var(--field-shadow-focus)] transition-[border-color,box-shadow]">
          <SearchIcon size={17} className="flex-none text-[var(--c-text-subtle)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar en conversaciones, mensajes y contactos…"
            className="flex-1 bg-transparent text-[15px] text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:outline-none"
          />
          {loading && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent flex-none" />
          )}
        </div>
      </div>

      {/* ── Resultados ── */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="mx-auto max-w-2xl space-y-6">

          {!query.trim() && (
            <EmptyState
              icon="🔍"
              title="Busca en todo tu UniChat"
              subtitle="Conversaciones, mensajes y personas — todo en un solo lugar."
            />
          )}

          {query.trim() && !loading && isEmpty && (
            <EmptyState
              icon="😔"
              title="Sin resultados"
              subtitle={`No se encontró nada para "${query}".`}
            />
          )}

          {/* Conversaciones */}
          {results.conversaciones.length > 0 && (
            <Section title="Conversaciones" count={results.conversaciones.length}>
              {results.conversaciones.map((c) => (
                <ConvRow key={c.id} conv={c} onClick={() => navigate(`/app/chats/${c.id}`)} />
              ))}
            </Section>
          )}

          {/* Mensajes */}
          {results.mensajes.length > 0 && (
            <Section title="Mensajes" count={results.mensajes.length}>
              {results.mensajes.map((m) => (
                <MsgRow
                  key={m.id}
                  msg={m}
                  query={query}
                  onClick={() => navigate(`/app/chats/${m.conversacionId}`)}
                />
              ))}
            </Section>
          )}

          {/* Contactos */}
          {results.contactos.length > 0 && (
            <Section title="Personas" count={results.contactos.length}>
              {results.contactos.map((c) => (
                <ContactRow key={c.id} contact={c} onClick={() => navigate(`/app/perfil/${c.id}`)} />
              ))}
            </Section>
          )}

        </div>
      </div>
    </div>
  );
}

// ── Sub-componentes ────────────────────────────────────────────────────────────

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          {title}
        </h3>
        <span className="rounded-full bg-[var(--c-bg-raised)] px-2 py-0.5 text-[10px] font-medium text-[var(--c-text-muted)]">
          {count}
        </span>
      </div>
      <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] divide-y divide-[var(--c-border)]">
        {children}
      </div>
    </div>
  );
}

function ConvRow({ conv, onClick }: { conv: SearchConvResult; onClick: () => void }) {
  const icon = CONV_ICON[conv.tipo] ?? '💬';
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-bg-raised)]"
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[var(--radius-md)] bg-[var(--c-primary-soft)] text-base">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{conv.titulo}</p>
        <p className="text-xs text-[var(--c-text-subtle)] capitalize">{conv.tipo.replace('_', ' ')}</p>
      </div>
      <span className="text-[var(--c-text-subtle)]">→</span>
    </button>
  );
}

function MsgRow({ msg, query, onClick }: { msg: SearchMsgResult; query: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-bg-raised)]"
    >
      <span className="mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-sm">
        💬
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm text-[var(--c-text)]">
          <HighlightedText text={msg.text} query={query} />
        </p>
        <p className="mt-0.5 text-[10px] text-[var(--c-text-subtle)]">{relativeTime(msg.createdAt)}</p>
      </div>
      <span className="text-[var(--c-text-subtle)]">→</span>
    </button>
  );
}

function ContactRow({ contact, onClick }: { contact: SearchContactResult; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--c-bg-raised)]"
    >
      <Avatar name={contact.nombre} url={contact.avatarUrl} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{contact.nombre}</p>
        {contact.handle && (
          <p className="text-xs text-[var(--c-text-subtle)]">@{contact.handle}</p>
        )}
      </div>
      <span className="text-[var(--c-text-subtle)]">→</span>
    </button>
  );
}

function EmptyState({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <span className="text-5xl">{icon}</span>
      <p className="text-base font-medium">{title}</p>
      <p className="max-w-xs text-sm text-[var(--c-text-muted)]">{subtitle}</p>
    </div>
  );
}

/**
 * Resalta las coincidencias de `query` dentro de `text` usando elementos React
 * en lugar de dangerouslySetInnerHTML — seguro contra XSS.
 */
function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query || !text) return <>{text}</>;

  // Escapar regex de la query para usarla como patrón literal
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark
            key={i}
            style={{
              background: 'var(--c-primary-soft)',
              borderRadius: '2px',
              padding: '0 2px',
            }}
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}
