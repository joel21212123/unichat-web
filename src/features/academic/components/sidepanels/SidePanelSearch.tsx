import { SearchIcon } from '../../../../shared/components/Icon';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}

/** Caja de búsqueda compacta usada en cabezeras de side panels académicos. */
export function SidePanelSearch({ value, onChange, placeholder }: Props) {
  return (
    <div className="mx-2 mb-2 flex items-center gap-2 rounded-md border border-[var(--c-border)] bg-[var(--field-bg)] px-2.5 focus-within:border-[var(--c-primary)] focus-within:shadow-[var(--field-shadow-focus)]">
      <SearchIcon size={14} className="text-[var(--c-text-subtle)]" />
      <input
        value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 flex-1 bg-transparent text-xs text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:outline-none"
      />
    </div>
  );
}

export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
      <span>{children}</span>
      {action}
    </div>
  );
}
