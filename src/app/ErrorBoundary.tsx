import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props  { children: ReactNode }
interface State  { hasError: boolean; error: Error | null }

/**
 * Captura errores de runtime en el árbol de React y muestra una pantalla
 * de recuperación en lugar de dejar la app en blanco.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // En producción se podría enviar a Sentry / Datadog aquí
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  handleReload = () => window.location.reload();

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-5 p-8 text-center"
        style={{ background: 'var(--c-bg, #07060d)', color: 'var(--c-text, #e2e8f0)' }}
      >
        <div className="text-6xl">⚠️</div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">Algo salió mal</h1>
          <p className="mt-2 max-w-md text-sm" style={{ color: 'var(--c-text-muted, #94a3b8)' }}>
            UniChat encontró un error inesperado. Por favor recarga la página para continuar.
            Si el problema persiste, contacta al equipo de soporte.
          </p>
        </div>

        {this.state.error?.message && (
          <pre
            className="max-w-lg overflow-auto rounded-lg px-4 py-3 text-left font-mono text-xs"
            style={{
              background: 'var(--c-danger-soft, rgba(239,68,68,0.1))',
              color: 'var(--c-danger, #f87171)',
            }}
          >
            {this.state.error.message}
          </pre>
        )}

        <button
          onClick={this.handleReload}
          style={{ background: 'var(--c-primary, #7c3aed)' }}
          className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Recargar página
        </button>
      </div>
    );
  }
}
