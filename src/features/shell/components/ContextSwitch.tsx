import { useAppContext } from '../../../app/providers/ContextProvider';
import type { AppContext } from '../../../app/providers/ContextProvider';

const tabs: Array<{ value: AppContext; label: string; hint: string }> = [
  { value: 'academico', label: 'Académico', hint: 'Cursos · Grupos · Anuncios' },
  { value: 'personal',  label: 'Personal',  hint: 'Mensajes directos · Comunidad' },
];

export function ContextSwitch() {
  const { context, setContext } = useAppContext();

  return (
    <div className="relative grid grid-cols-2 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] p-1 text-xs">
      {/* Indicador */}
      <div
        className="absolute inset-y-1 w-[calc(50%-0.25rem)] rounded-[calc(var(--radius-md)-2px)] bg-[var(--c-primary-soft)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: context === 'personal' ? 'translateX(calc(100% + 0.5rem))' : 'translateX(0)' }}
        aria-hidden
      />
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => setContext(t.value)}
          className={[
            'relative z-10 rounded-[calc(var(--radius-md)-2px)] px-3 py-1.5 font-medium transition-colors',
            context === t.value ? 'text-[var(--c-primary)]' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
          ].join(' ')}
          title={t.hint}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
