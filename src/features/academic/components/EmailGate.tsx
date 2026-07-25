import { useEffect, useState } from 'react';
import { Field } from '../../../shared/components/Field';
import { Button } from '../../../shared/components/Button';
import { useInstitutionalGate } from '../hooks';
import { Logo } from '../../../shared/components/Logo';
import { MailIcon, KeyIcon } from '../../../shared/components/Icon';
import { isInstitutionalEmail } from '../../auth/model';
import {
  getPersonalEmailStatus,
  requestPersonalEmailVerification,
  verifyPersonalEmailCode,
  type PersonalEmailStatus,
} from '../service';

/**
 * Bloqueo previo al entorno académico: el usuario ingresa su correo
 * institucional, recibe un OTP (modo demo: lo mostramos en pantalla)
 * y al verificarlo se desbloquea el resto del flujo académico.
 */
export function EmailGate() {
  const { sendCode, verify } = useInstitutionalGate();
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode]   = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSendCode = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Ingresa un correo válido');
      return;
    }
    setLoading(true); setError(null);
    try {
      await sendCode(email);
      setStep('otp');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el código');
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async () => {
    setLoading(true); setError(null);
    const r = await verify(code);
    setLoading(false);
    if (!r.ok) setError(r.reason ?? 'Código inválido');
  };

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[var(--c-bg)] px-6 py-10">
      <div className="uc-halo" style={{ top: '-15%', left: '-10%', width: 480, height: 480, background: 'var(--c-primary)' }} />
      <div className="uc-halo" style={{ bottom: '-15%', right: '-10%', width: 520, height: 520, background: 'var(--c-secondary)', animationDelay: '-5s' }} />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <Logo size={64} />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">
          Verifica tu correo institucional
        </h1>
        <p className="mt-3 text-sm text-[var(--c-text-muted)]">
          Para acceder al entorno universitario necesitamos confirmar tu correo institucional.
          Te enviaremos un código de 6 dígitos al correo que ingreses.
        </p>

        <div className="mt-8 w-full rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 shadow-[var(--shadow-soft)]">
          {step === 'email' ? (
            <>
              <Field
                label="Correo institucional"
                type="email"
                autoComplete="email"
                placeholder="tu.correo@ucvvirtual.edu.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={error}
                leading={<MailIcon size={16} />}
              />
              <Button
                full size="lg" onClick={onSendCode} loading={loading} className="mt-5"
              >
                Enviarme el código
              </Button>
            </>
          ) : (
            <>
              <Field
                label="Código de verificación"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                error={error}
                leading={<KeyIcon size={16} />}
                maxLength={6}
              />
              <Button
                full size="lg" onClick={onVerify} loading={loading}
                disabled={code.length !== 6} className="mt-4"
              >
                Verificar y entrar
              </Button>
              <button
                type="button"
                className="mt-4 w-full text-xs text-[var(--c-text-muted)] hover:text-[var(--c-text)]"
                onClick={() => { setStep('email'); setCode(''); setError(null); }}
              >
                Cambiar de correo
              </button>
            </>
          )}
        </div>

        <p className="mt-6 max-w-sm text-xs text-[var(--c-text-subtle)]">
          ¿No tienes correo institucional? Usa el switch de <strong>Entorno</strong> en la barra superior
          para cambiar al modo <strong>Personal</strong>.
        </p>
      </div>
    </div>
  );
}

export function PersonalEmailGate({ onSaved, forceChange = false }: { onSaved: () => void; forceChange?: boolean }) {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<PersonalEmailStatus | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    getPersonalEmailStatus().then((current) => {
      setStatus(forceChange && current?.verified ? null : current);
      if (current && !current.verified) {
        setEmail(current.email);
        setStep('otp');
      }
    }).catch(() => undefined);
  }, [forceChange]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const onSendCode = async () => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError('Ingresa un correo personal valido.');
      return;
    }
    if (isInstitutionalEmail(clean)) {
      setError('Ingresa un correo personal, distinto al correo institucional.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const retryAfter = await requestPersonalEmailVerification(clean);
      setEmail(clean);
      setStatus({ email: clean, verified: false, verifiedAt: null, updatedAt: new Date().toISOString() });
      setCooldown(retryAfter);
      setStep('otp');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el codigo.');
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      const verified = await verifyPersonalEmailCode(code);
      setStatus(verified);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo verificar el correo personal.');
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (!email || cooldown > 0) return;
    setLoading(true); setError(null);
    try { setCooldown(await requestPersonalEmailVerification(email)); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo reenviar el código.'); }
    finally { setLoading(false); }
  };

  if (status?.verified) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--c-bg)] px-6 text-center">
        <div><h2 className="text-xl font-semibold">Correo personal verificado</h2><p className="mt-2 text-sm text-[var(--c-text-muted)]">{status.email}</p></div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[var(--c-bg)] px-6 py-10">
      <div className="uc-halo" style={{ top: '-15%', left: '-10%', width: 480, height: 480, background: 'var(--c-primary)' }} />
      <div className="uc-halo" style={{ bottom: '-15%', right: '-10%', width: 520, height: 520, background: 'var(--c-secondary)', animationDelay: '-5s' }} />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <Logo size={64} />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">
          Registra tu correo personal
        </h1>
        <p className="mt-3 text-sm text-[var(--c-text-muted)]">
          Agrega un correo personal para completar tu perfil y acceder al entorno personal.
        </p>

        <div className="mt-8 w-full rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 shadow-[var(--shadow-soft)]">
          {step === 'email' ? (
            <>
              <Field
                label="Correo personal"
                type="email"
                autoComplete="email"
                placeholder="tu.correo@gmail.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(null); }}
                error={error}
                leading={<MailIcon size={16} />}
              />
              <p className="mt-3 text-xs text-[var(--c-text-subtle)]">
                Este correo es solo de contacto; tu inicio de sesion sigue usando el correo institucional.
              </p>
              <Button
                full size="lg" onClick={onSendCode} loading={loading} className="mt-5"
              >
                Enviarme el codigo
              </Button>
            </>
          ) : (
            <>
              <p className="mb-4 text-xs text-[var(--c-text-subtle)]">
                Enviamos un codigo de 6 digitos a <span className="font-medium text-[var(--c-text)]">{email}</span>.
              </p>
              <Field
                label="Codigo de confirmacion"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="123456"
                value={code}
                onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null); }}
                error={error}
                leading={<KeyIcon size={16} />}
                maxLength={6}
              />
              <Button
                full size="lg" onClick={onVerify} loading={loading}
                disabled={code.length !== 6} className="mt-5"
              >
                Verificar y entrar
              </Button>
              <button
                type="button"
                disabled={loading || cooldown > 0}
                className="mt-4 w-full text-xs text-[var(--c-primary)] disabled:text-[var(--c-text-subtle)]"
                onClick={onResend}
              >
                {cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar código'}
              </button>
              <button
                type="button"
                className="mt-4 w-full text-xs text-[var(--c-text-muted)] hover:text-[var(--c-text)]"
                onClick={() => { setStep('email'); setCode(''); setEmail(''); setStatus(null); setError(null); }}
              >
                Cambiar correo personal
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
