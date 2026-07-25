interface AvatarProps {
  name?: string | null;
  url?: string | null;
  size?: number;
  className?: string;
}

const palette = ['#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#ef4444'];

function hashTo(n: number, s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
}

function initialsOf(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, url, size = 36, className = '' }: AvatarProps) {
  const seed = name ?? '?';
  const bg = palette[hashTo(palette.length, seed)];

  if (url) {
    return (
      <img
        src={url}
        alt={name ?? 'Avatar'}
        width={size}
        height={size}
        className={`rounded-full object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-full font-semibold text-white ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${bg}, var(--c-secondary))`,
        fontSize: size * 0.38,
      }}
      aria-label={name ?? 'Avatar'}
    >
      {initialsOf(name)}
    </div>
  );
}
