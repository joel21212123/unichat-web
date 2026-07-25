import { useNavigate } from 'react-router-dom';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center"
      style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}
    >
      {/* Número grande */}
      <div className="relative select-none">
        <span
          className="text-[9rem] font-black leading-none tracking-tight"
          style={{ color: 'var(--c-primary)', opacity: 0.15 }}
        >
          404
        </span>
        <span
          className="absolute inset-0 flex items-center justify-center text-[9rem] font-black leading-none tracking-tight"
          style={{ color: 'var(--c-primary)', WebkitTextStroke: '2px var(--c-primary)', WebkitTextFillColor: 'transparent' }}
        >
          404
        </span>
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Página no encontrada</h1>
        <p className="max-w-sm text-sm" style={{ color: 'var(--c-text-muted)' }}>
          La página que buscas no existe o fue movida. Puede que la URL esté escrita incorrectamente.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors hover:opacity-80"
          style={{ borderColor: 'var(--c-border)', color: 'var(--c-text-muted)' }}
        >
          ← Volver
        </button>
        <button
          onClick={() => navigate('/app', { replace: true })}
          className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ background: 'var(--c-primary)' }}
        >
          Ir al inicio
        </button>
      </div>
    </div>
  );
}
