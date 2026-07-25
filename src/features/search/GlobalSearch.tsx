import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../shared/components/Avatar';
import { SearchIcon } from '../../shared/components/Icon';
import { globalSearch, type SearchResult, type SearchResults } from './service';

const EMPTY: SearchResults = { usuarios: [], conversaciones: [], documentos: [], mensajes: [] };

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const debouncedQuery = useDebounce(query, 280);

  // Abrir con Ctrl+K / Cmd+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Focus al abrir
  useEffect(() => {
    if (open) {
      setQuery('');
      setResults(EMPTY);
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // Búsqueda con debounce
  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setResults(EMPTY);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    globalSearch(debouncedQuery)
      .then((r) => { if (active) { setResults(r); setActiveIdx(0); } })
      .catch(() => { if (active) setResults(EMPTY); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [debouncedQuery]);

  // Lista plana de resultados para navegación con teclado
  const flat: SearchResult[] = [
    ...results.usuarios,
    ...results.conversaciones,
    ...results.documentos,
    ...results.mensajes,
  ];

  const goTo = useCallback((item: SearchResult) => {
    setOpen(false);
    switch (item.type) {
      case 'usuario': {
        // Navegar a ContactosPage con el ID y nombre para auto-seleccionar al usuario
        const params = new URLSearchParams({ user: item.id });
        if (item.nombre) params.set('q', item.nombre);
        navigate(`/app/contactos?${params.toString()}`);
        break;
      }
      case 'conversacion':
        navigate(`/app/chats/${item.id}`);
        break;
      case 'documento':
        navigate('/app/documentos');
        break;
      case 'mensaje':
        navigate(`/app/chats/${item.conversacionId}`);
        break;
    }
  }, [navigate]);

  // Navegación con teclado
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, flat.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && flat[activeIdx]) goTo(flat[activeIdx]);
  };

  if (!open) return null;

  const hasResults = flat.length > 0;
  const isEmpty = debouncedQuery.length >= 2 && !loading && !hasResults;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Panel */}
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-[var(--c-border)] px-4 py-3">
          <SearchIcon size={16} className="flex-none text-[var(--c-text-subtle)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Buscar usuarios, conversaciones, documentos o mensajes…"
            className="flex-1 bg-transparent text-sm text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] outline-none"
          />
          {loading && (
            <div className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          )}
          <kbd className="hidden rounded border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-1.5 py-0.5 text-[10px] text-[var(--c-text-subtle)] sm:block">
            ESC
          </kbd>
        </div>

        {/* Resultados */}
        <div className="max-h-[60vh] overflow-y-auto">
          {!debouncedQuery || debouncedQuery.length < 2 ? (
            <div className="px-4 py-6 text-center text-xs text-[var(--c-text-subtle)]">
              Escribe al menos 2 caracteres para buscar
            </div>
          ) : isEmpty ? (
            <div className="px-4 py-6 text-center text-sm text-[var(--c-text-subtle)]">
              Sin resultados para &quot;{debouncedQuery}&quot;
            </div>
          ) : (
            <div className="py-2">
              <ResultSection
                title="Usuarios"
                items={results.usuarios}
                flat={flat}
                activeIdx={activeIdx}
                onSelect={goTo}
                renderItem={(item, active) => (
                  <button
                    key={item.id}
                    onClick={() => goTo(item)}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${active ? 'bg-[var(--c-primary)]/10 text-[var(--c-primary)]' : 'hover:bg-[var(--c-bg-raised)] text-[var(--c-text)]'}`}
                  >
                    <Avatar name={item.nombre} url={item.avatarUrl} size={28} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.nombre}</p>
                      {item.handle && <p className="truncate text-[11px] text-[var(--c-text-subtle)]">@{item.handle}</p>}
                    </div>
                  </button>
                )}
              />
              <ResultSection
                title="Conversaciones"
                items={results.conversaciones}
                flat={flat}
                activeIdx={activeIdx}
                onSelect={goTo}
                renderItem={(item, active) => (
                  <button
                    key={item.id}
                    onClick={() => goTo(item)}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${active ? 'bg-[var(--c-primary)]/10 text-[var(--c-primary)]' : 'hover:bg-[var(--c-bg-raised)] text-[var(--c-text)]'}`}
                  >
                    <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-base">
                      {item.tipo === 'privada' ? '💬' : item.tipo === 'grupal' ? '👥' : '🏫'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.titulo}</p>
                      <p className="text-[11px] text-[var(--c-text-subtle)] capitalize">{item.tipo}</p>
                    </div>
                  </button>
                )}
              />
              <ResultSection
                title="Documentos"
                items={results.documentos}
                flat={flat}
                activeIdx={activeIdx}
                onSelect={goTo}
                renderItem={(item, active) => (
                  <button
                    key={item.id}
                    onClick={() => goTo(item)}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${active ? 'bg-[var(--c-primary)]/10 text-[var(--c-primary)]' : 'hover:bg-[var(--c-bg-raised)] text-[var(--c-text)]'}`}
                  >
                    <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-base">📄</span>
                    <p className="truncate font-medium">{item.nombre}</p>
                  </button>
                )}
              />
              <ResultSection
                title="Mensajes"
                items={results.mensajes}
                flat={flat}
                activeIdx={activeIdx}
                onSelect={goTo}
                renderItem={(item, active) => (
                  <button
                    key={item.id}
                    onClick={() => goTo(item)}
                    className={`flex w-full items-start gap-3 px-4 py-2 text-left text-sm transition-colors ${active ? 'bg-[var(--c-primary)]/10 text-[var(--c-primary)]' : 'hover:bg-[var(--c-bg-raised)] text-[var(--c-text)]'}`}
                  >
                    <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-base">💬</span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] text-[var(--c-text-subtle)]">{item.conversacionTitulo}</p>
                      <p className="truncate font-medium">{item.text}</p>
                    </div>
                  </button>
                )}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        {hasResults && (
          <div className="flex items-center gap-3 border-t border-[var(--c-border)] px-4 py-2 text-[10px] text-[var(--c-text-subtle)]">
            <span><kbd className="rounded border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-1 py-0.5">↑↓</kbd> navegar</span>
            <span><kbd className="rounded border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-1 py-0.5">Enter</kbd> abrir</span>
            <span><kbd className="rounded border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-1 py-0.5">Esc</kbd> cerrar</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Trigger button (para mostrar en la UI de los shells) ──────────────────────

export function GlobalSearchTrigger() {
  return (
    <button
      onClick={() => {
        const ev = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true });
        document.dispatchEvent(ev);
      }}
      className="flex items-center gap-2 rounded-lg border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-1.5 text-xs text-[var(--c-text-subtle)] transition-colors hover:border-[var(--c-primary)]/40 hover:text-[var(--c-text)]"
      title="Buscar (Ctrl+K)"
    >
      <SearchIcon size={14} />
      <span className="hidden sm:inline">Buscar</span>
      <kbd className="hidden rounded border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-1 py-0.5 text-[10px] sm:block">
        Ctrl K
      </kbd>
    </button>
  );
}

// ── Helper interno ────────────────────────────────────────────────────────────

interface SectionProps<T extends SearchResult> {
  title: string;
  items: T[];
  flat: SearchResult[];
  activeIdx: number;
  onSelect: (item: SearchResult) => void;
  renderItem: (item: T, active: boolean) => React.ReactNode;
}

function ResultSection<T extends SearchResult>({ title, items, flat, activeIdx, renderItem }: SectionProps<T>) {
  if (!items.length) return null;
  return (
    <div>
      <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-[var(--c-text-subtle)]">
        {title}
      </p>
      {items.map((item) => {
        const idx = flat.indexOf(item as SearchResult);
        return renderItem(item, idx === activeIdx);
      })}
    </div>
  );
}
