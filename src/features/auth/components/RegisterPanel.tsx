import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Field } from '../../../shared/components/Field';
import { Button } from '../../../shared/components/Button';
import { MailCheckIcon } from '../../../shared/components/Icon';
import { useRegister } from '../hooks';
import { resendSignupVerification, verifySignupOtp } from '../service';
import type { FieldStatus } from '../../../shared/components/Field';

interface Props {
  onSwitchToLogin: () => void;
}

const stagger = (i: number, base = 70): CSSProperties =>
  ({ '--uc-delay': `${i * base}ms` } as CSSProperties);

type Step = 'form' | 'verify';

export function RegisterPanel({ onSwitchToLogin }: Props) {
  const { loading, errors, formError, submit } = useRegister();
  const navigate = useNavigate();

  const [step, setStep]                   = useState<Step>('form');
  const [registeredEmail, setRegisteredEmail] = useState('');

  // Form fields
  const [nombre, setNombre]     = useState('');
  const [email, setEmail]       = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [focused, setFocused]   = useState<string | null>(null);

  // OTP step
  const [otpCode, setOtpCode]     = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError]   = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const fieldStatus = (name: string, hasError: boolean, hasValue: boolean): FieldStatus => {
    if (hasError) return 'error';
    if (loading) return 'loading';
    if (focused === name) return 'focus';
    if (hasValue) return 'success';
    return 'idle';
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await submit({ nombre, email, username, password });
    if (r.ok) {
      setRegisteredEmail(email.trim().toLowerCase());
      setResendCooldown(60);
      setResendMessage(null);
      setStep('verify');
    }
  };

  useEffect(() => {
    if (step !== 'verify' || resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [step, resendCooldown]);

  const onVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) return;
    setOtpLoading(true);
    setOtpError(null);
    try {
      await verifySignupOtp(registeredEmail, otpCode);
      navigate('/app', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Código incorrecto o expirado';
      setOtpError(
        msg.toLowerCase().includes('token') || msg.toLowerCase().includes('otp')
          ? 'Código incorrecto o expirado. Revisa tu correo.'
          : msg,
      );
    } finally {
      setOtpLoading(false);
    }
  };

  const onResend = async () => {
    if (!registeredEmail || resendCooldown > 0) return;
    setResendLoading(true);
    setOtpError(null);
    setResendMessage(null);
    try {
      await resendSignupVerification(registeredEmail);
      setResendCooldown(60);
      setResendMessage('Correo reenviado. Revisa entrada principal, spam o promociones.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo reenviar el correo';
      setOtpError(
        msg.toLowerCase().includes('rate')
          ? 'Demasiados intentos. Espera unos minutos antes de reenviar.'
          : msg,
      );
    } finally {
      setResendLoading(false);
    }
  };

  // ── Paso 2: ingresar código ────────────────────────────────
  if (step === 'verify') {
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        {/* Icono */}
        <div className="uc-stagger-in flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-primary-soft)]" style={stagger(0)}>
          <MailCheckIcon size={28} className="text-[var(--c-primary)]" />
        </div>

        <div className="uc-stagger-in text-center" style={stagger(1)}>
          <h2 className="text-2xl font-semibold tracking-tight">Verifica tu correo institucional</h2>
          <p className="mt-2 text-sm text-[var(--c-text-muted)]">
            Enviamos un código de 6 dígitos a{' '}
            <span className="font-medium text-[var(--c-text)]">{registeredEmail}</span>
          </p>
        </div>

        <form onSubmit={onVerifyOtp} className="uc-stagger-in w-full flex flex-col gap-4" style={stagger(2)} noValidate>
          {otpError && (
            <div className="uc-shake rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
              {otpError}
            </div>
          )}

          {resendMessage && (
            <div className="rounded-[var(--radius-md)] border border-[var(--c-success)]/35 bg-[var(--c-success)]/10 px-4 py-3 text-sm text-[var(--c-success)]">
              {resendMessage}
            </div>
          )}

          {/* Código input — dígitos separados visualmente */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-[var(--c-text-muted)] uppercase tracking-wider">
              Código de verificación
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              placeholder="000000"
              autoFocus
              autoComplete="one-time-code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-4 text-center text-4xl font-bold tracking-[0.6em] text-[var(--c-primary)] outline-none placeholder:text-[var(--c-text-subtle)] placeholder:tracking-[0.4em] focus:border-[var(--c-primary)] focus:ring-2 focus:ring-[var(--c-primary)]/20 transition-all"
            />
            <p className="text-xs text-[var(--c-text-subtle)] text-center">
              Valido por 60 minutos. Revisa spam o promociones.
            </p>
            <p className="text-center text-[11px] text-[var(--c-text-subtle)]">
              Si recibes un enlace de confirmacion en lugar de un codigo, tambien puedes abrirlo.
            </p>
          </div>

          <Button
            type="submit"
            full
            size="lg"
            loading={otpLoading}
            disabled={otpCode.length !== 6}
          >
            Verificar y entrar
          </Button>
        </form>

        <div className="uc-stagger-in flex flex-col items-center gap-2 text-sm text-[var(--c-text-muted)]" style={stagger(3)}>
          <button
            type="button"
            onClick={onResend}
            disabled={resendLoading || resendCooldown > 0}
            className="font-medium text-[var(--c-primary)] transition-colors hover:underline disabled:cursor-not-allowed disabled:text-[var(--c-text-subtle)] disabled:no-underline"
          >
            {resendLoading
              ? 'Reenviando...'
              : resendCooldown > 0
                ? `Reenviar correo en ${resendCooldown}s`
                : 'Reenviar correo'}
          </button>
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="hover:text-[var(--c-text)] transition-colors"
          >
            Volver a iniciar sesión
          </button>
        </div>
      </div>
    );
  }

  // ── Paso 1: formulario de registro ────────────────────────
  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-4" noValidate>
      <header className="uc-stagger-in mb-2" style={stagger(0)}>
        <h1 className="text-3xl font-semibold tracking-tight">Crea tu cuenta</h1>
        <p className="mt-2 text-sm text-[var(--c-text-muted)]">
          Te enviaremos un código de verificación por correo.
        </p>
      </header>

      {formError && (
        <div className="uc-shake rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
          {formError}
        </div>
      )}

      <div className="uc-stagger-in" style={stagger(1)}>
        <Field
          label="Nombre completo"
          autoComplete="name"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onFocus={() => setFocused('nombre')}
          onBlur={() => setFocused((f) => (f === 'nombre' ? null : f))}
          status={fieldStatus('nombre', !!errors.nombre, !!nombre)}
          error={errors.nombre ?? null}
          placeholder="Joel Pérez"
        />
      </div>

      <div className="uc-stagger-in" style={stagger(2)}>
        <Field
          label="Correo institucional"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onFocus={() => setFocused('email')}
          onBlur={() => setFocused((f) => (f === 'email' ? null : f))}
          status={fieldStatus('email', !!errors.email, !!email)}
          error={errors.email ?? null}
          placeholder="tu@ucvvirtual.edu.pe"
        />
      </div>

      <div className="uc-stagger-in" style={stagger(3)}>
        <Field
          label="Usuario"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase())}
          onFocus={() => setFocused('username')}
          onBlur={() => setFocused((f) => (f === 'username' ? null : f))}
          status={fieldStatus('username', !!errors.username, !!username)}
          error={errors.username ?? null}
          placeholder="joel.perez"
          hint="3–20 caracteres · letras, números, '_' o '.'"
        />
      </div>

      <div className="uc-stagger-in" style={stagger(4)}>
        <Field
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onFocus={() => setFocused('password')}
          onBlur={() => setFocused((f) => (f === 'password' ? null : f))}
          status={fieldStatus('password', !!errors.password, !!password)}
          error={errors.password ?? null}
          placeholder="Mínimo 8 caracteres"
        />
      </div>

      <div className="uc-stagger-in mt-1" style={stagger(5)}>
        <Button type="submit" full loading={loading} size="lg">
          Crear cuenta
        </Button>
      </div>

      <p className="uc-stagger-in text-center text-[11px] text-[var(--c-text-subtle)]" style={stagger(6)}>
        Al crear tu cuenta, aceptas nuestros{' '}
        <Link to="/terminos" className="underline hover:text-[var(--c-primary)] transition-colors">
          Términos y Condiciones
        </Link>
        {' '}y nuestra{' '}
        <Link to="/privacidad" className="underline hover:text-[var(--c-primary)] transition-colors">
          Política de Privacidad
        </Link>
        .
      </p>

      <p className="uc-stagger-in text-center text-sm text-[var(--c-text-muted)]" style={stagger(7)}>
        ¿Ya tienes cuenta?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-medium text-[var(--c-primary)] hover:underline"
        >
          Inicia sesión
        </button>
      </p>
    </form>
  );
}
