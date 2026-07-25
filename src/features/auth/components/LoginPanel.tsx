import { useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../../../shared/components/Field';
import { Button } from '../../../shared/components/Button';
import { useLogin } from '../hooks';
import { resetPassword } from '../service';
import type { FieldStatus } from '../../../shared/components/Field';

interface Props {
  onSwitchToRegister: () => void;
  onLoginSuccess: () => void;
}

/** Helper para los staggers (CSS animation-delay). */
const stagger = (i: number, base = 80): CSSProperties =>
  ({ '--uc-delay': `${i * base}ms` } as CSSProperties);

export function LoginPanel({ onSwitchToRegister, onLoginSuccess }: Props) {
  const { loading, errors, formError, submit } = useLogin();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [focused, setFocused] = useState<string | null>(null);
  const [pwResetSent, setPwResetSent] = useState(false);
  const [pwResetSending, setPwResetSending] = useState(false);

  const fieldStatus = (name: string, hasError: boolean, hasValue: boolean): FieldStatus => {
    if (hasError) return 'error';
    if (loading) return 'loading';
    if (focused === name) return 'focus';
    if (hasValue) return 'success';
    return 'idle';
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await submit({ identifier, password });
    if (r.ok) onLoginSuccess();
  };

  const handleForgotPassword = async () => {
    if (pwResetSending || pwResetSent) return;
    const email = /@/.test(identifier) ? identifier.trim() : window.prompt('Ingresa tu correo institucional para recuperar tu contraseña:');
    if (!email) return;
    setPwResetSending(true);
    try {
      await resetPassword(email);
      setPwResetSent(true);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'No pudimos enviar el enlace. Intenta de nuevo.');
    } finally {
      setPwResetSending(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-5" noValidate>
      <header className="uc-stagger-in mb-2" style={stagger(0)}>
        <h1 className="text-3xl font-semibold tracking-tight">Bienvenido de nuevo</h1>
        <p className="mt-2 text-sm text-[var(--c-text-muted)]">
          Inicia sesión con tu cuenta
        </p>
      </header>

      {formError && (
        <div className="uc-shake rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
          {formError}
        </div>
      )}

      <div className="uc-stagger-in" style={stagger(1)}>
        <Field
          label="Correo institucional"
          type="email"
          autoComplete="email"
          placeholder="tu@ucvvirtual.edu.pe"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          onFocus={() => setFocused('identifier')}
          onBlur={() => setFocused((f) => (f === 'identifier' ? null : f))}
          status={fieldStatus('identifier', !!errors.identifier, !!identifier)}
          error={errors.identifier ?? null}
        />
      </div>

      <div className="uc-stagger-in" style={stagger(2)}>
        <Field
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onFocus={() => setFocused('password')}
          onBlur={() => setFocused((f) => (f === 'password' ? null : f))}
          status={fieldStatus('password', !!errors.password, !!password)}
          error={errors.password ?? null}
        />
      </div>

      <div className="uc-stagger-in -mt-1 flex items-center justify-between text-xs" style={stagger(3)}>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--c-text-muted)]">
          <input type="checkbox" className="accent-[var(--c-primary)]" defaultChecked /> Recordarme
        </label>
        <button
          type="button"
          onClick={handleForgotPassword}
          disabled={pwResetSending || pwResetSent}
          className={[
            'text-xs transition-colors',
            pwResetSent
              ? 'text-[var(--c-success)] cursor-default'
              : pwResetSending
                ? 'text-[var(--c-text-subtle)] cursor-wait'
                : 'text-[var(--c-primary)] hover:underline',
          ].join(' ')}
        >
          {pwResetSent ? '✓ Enlace enviado — revisa tu correo' : pwResetSending ? 'Enviando…' : '¿Olvidaste tu contraseña?'}
        </button>
      </div>

      <div className="uc-stagger-in" style={stagger(4)}>
        <Button type="submit" full loading={loading} size="lg">
          Iniciar sesión
        </Button>
      </div>

      <p className="uc-stagger-in text-center text-sm text-[var(--c-text-muted)]" style={stagger(5)}>
        ¿Aún no tienes cuenta?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="font-medium text-[var(--c-primary)] hover:underline"
        >
          Crear cuenta
        </button>
      </p>

      <p className="uc-stagger-in text-center text-[11px] text-[var(--c-text-subtle)]" style={stagger(6)}>
        <Link to="/terminos" className="hover:text-[var(--c-primary)] transition-colors">
          Términos y Condiciones
        </Link>
        <span className="mx-1.5 text-[var(--c-text-subtle)]">·</span>
        <Link to="/privacidad" className="hover:text-[var(--c-primary)] transition-colors">
          Política de Privacidad
        </Link>
      </p>
    </form>
  );
}
