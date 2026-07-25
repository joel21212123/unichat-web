import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'ghost' | 'subtle' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  full?: boolean;
}

const sizeMap: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-12 px-6 text-base',
};

const variantMap: Record<Variant, string> = {
  primary:
    'bg-[var(--c-primary)] hover:bg-[var(--c-primary-hover)] text-white shadow-[0_8px_30px_-10px_var(--c-primary-glow)] hover:shadow-[0_10px_40px_-8px_var(--c-primary-glow)]',
  ghost:
    'bg-transparent text-[var(--c-text)] hover:bg-[var(--c-bg-soft)]',
  subtle:
    'bg-[var(--c-primary-soft)] text-[var(--c-primary)] hover:bg-[var(--c-bg-raised)]',
  danger:
    'bg-[var(--c-danger)] hover:bg-[var(--c-danger)]/90 text-white',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  leading,
  trailing,
  full,
  className = '',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] font-semibold',
        'transition-[transform,background,box-shadow] duration-200 active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-60',
        full ? 'w-full' : '',
        sizeMap[size],
        variantMap[variant],
        className,
      ].join(' ')}
      {...rest}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden
        />
      ) : (
        leading
      )}
      <span>{children}</span>
      {!loading && trailing}
    </button>
  );
}
