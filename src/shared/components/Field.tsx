import { useId, type Ref } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

export type FieldStatus = 'idle' | 'focus' | 'validating' | 'error' | 'success' | 'loading';

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'children'> {
  label: string;
  status?: FieldStatus;
  error?: string | null;
  hint?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

const ringByStatus: Record<FieldStatus, string> = {
  idle:       'border-[var(--field-border)]',
  focus:      'border-[var(--field-border-focus)] shadow-[var(--field-shadow-focus)]',
  validating: 'border-[var(--c-secondary)]',
  loading:    'border-[var(--c-primary)]',
  success:    'border-[var(--c-success)]',
  error:      'border-[var(--field-border-error)] shadow-[var(--field-shadow-error)]',
};

/**
 * Campo de formulario con 5 estados visuales (RF-spec UI/UX).
 * El estado se comunica por borde + sombra; el texto es opcional.
 * React 19: ref es un prop normal, sin necesidad de forwardRef.
 */
export function Field(
  { label, status = 'idle', error, hint, leading, trailing, ref, className = '', id, ...rest }: FieldProps,
) {
  const reactId = useId();
  const fieldId = id ?? reactId;
  const effective: FieldStatus = error ? 'error' : status;

  return (
    <div className={`flex flex-col gap-1.5 ${error ? 'uc-shake' : ''}`}>
      <label
        htmlFor={fieldId}
        className="text-xs font-medium uppercase tracking-wider text-[var(--c-text-muted)]"
      >
        {label}
      </label>

      <div
        className={[
          'group flex items-center gap-2 rounded-[var(--radius-md)] border bg-[var(--field-bg)] px-3.5',
          'transition-[border-color,box-shadow,background] duration-200',
          ringByStatus[effective],
        ].join(' ')}
      >
        {leading && <span className="text-[var(--c-text-subtle)] flex-none">{leading}</span>}
        <input
          ref={ref}
          id={fieldId}
          className={[
            'peer h-11 w-full bg-transparent text-[15px] text-[var(--c-text)]',
            'placeholder:text-[var(--c-text-subtle)] focus:outline-none',
            className,
          ].join(' ')}
          aria-invalid={effective === 'error' || undefined}
          aria-describedby={error ? `${fieldId}-err` : hint ? `${fieldId}-hint` : undefined}
          {...rest}
        />
        {trailing && <span className="flex-none text-[var(--c-text-subtle)]">{trailing}</span>}
        {effective === 'loading' && (
          <span
            className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent"
            aria-hidden
          />
        )}
      </div>

      {error ? (
        <p id={`${fieldId}-err`} className="text-xs text-[var(--c-danger)]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-[var(--c-text-subtle)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
