import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../../shared/lib/supabase';
import { Logo } from '../../../shared/components/Logo';
import { Button } from '../../../shared/components/Button';

type Step = 'waiting' | 'form' | 'done' | 'expired';

export function RecoverPage() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep]       = useState<Step>('waiting');
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [loading,  setLoading]  = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [expiredReason, setExpiredReason] = useState<string>('');
  const pwRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Si ya hay un error en el hash, el link es inválido de inmediato
    // (no hay necesidad de esperar 10 segundos)
    const hashErr = searchParams.get('error') || window.location.hash.includes('error=');
    if (hashErr) {
      const code = searchParams.get('error_code') || '';
      if (code === 'otp_expired') {
        setExpiredReason(
          'Este enlace ya expiró o fue invalidado porque solicitaste un nuevo cambio de contraseña. ' +
          'Solo el enlace más reciente funciona.',
        );
      } else {
        setExpiredReason('Este enlace es inválido o ya fue usado.');
      }
      setStep('expired');
      return;
    }

    // Supabase detecta el token en el hash (#access_token=...&type=recovery)
    // y dispara PASSWORD_RECOVERY via onAuthStateChange
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setStep('form');
    });

    // Si pasaron 10 segundos y no llegó el evento, el link es inválido/expirado
    const timer = setTimeout(() => {
      setStep((prev) => (prev === 'waiting' ? 'expired' : prev));
    }, 10_000);

    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [searchParams]);

  useEffect(() => {
    if (step === 'form') pwRef.current?.focus();
  }, [step]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setFormError('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (password !== confirm) {
      setFormError('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    setFormError(null);
    try {
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) throw updErr;
      setStep('done');
      setTimeout(() => navigate('/app', { replace: true }), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--c-bg)] px-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="mb-8 flex justify-center">
          <Logo size={48} />
        </div>

        {/* ── Esperando token ── */}
        {step === 'waiting' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
            <p className="text-sm text-[var(--c-text-muted)]">Validando enlace…</p>
          </div>
        )}

        {/* ── Link expirado / inválido ── */}
        {step === 'expired' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--c-danger-soft)] text-[var(--c-danger)]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold">Enlace inválido o expirado</h2>
              <p className="mt-2 text-sm text-[var(--c-text-muted)]">
                {expiredReason || 'Este enlace ya fue usado o ha expirado. Solicita uno nuevo.'}
              </p>
            </div>
            <Button variant="ghost" onClick={() => navigate('/auth', { replace: true })}>
              Volver al inicio
            </Button>
          </div>
        )}

        {/* ── Formulario nueva contraseña ── */}
        {step === 'form' && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <div className="text-center">
              <h1 className="text-2xl font-semibold tracking-tight">Nueva contraseña</h1>
              <p className="mt-2 text-sm text-[var(--c-text-muted)]">
                Elige una contraseña segura para tu cuenta.
              </p>
            </div>

            {formError && (
              <div className="uc-shake rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
                {formError}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-[var(--c-text-muted)]">
                Nueva contraseña
              </label>
              <input
                ref={pwRef}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="h-11 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 text-sm outline-none placeholder:text-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:ring-2 focus:ring-[var(--c-primary)]/20 transition-all"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-[var(--c-text-muted)]">
                Confirmar contraseña
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repite la contraseña"
                className="h-11 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 text-sm outline-none placeholder:text-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:ring-2 focus:ring-[var(--c-primary)]/20 transition-all"
              />
            </div>

            {/* Barra de fortaleza visual */}
            {password.length > 0 && (
              <StrengthBar password={password} />
            )}

            <Button type="submit" full size="lg" loading={loading} disabled={!password || !confirm}>
              Establecer contraseña
            </Button>
          </form>
        )}

        {/* ── Éxito ── */}
        {step === 'done' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--c-primary-soft)] text-[var(--c-primary)]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12.5L10 18 20 6" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-semibold">¡Contraseña actualizada!</h2>
              <p className="mt-2 text-sm text-[var(--c-text-muted)]">
                Redirigiendo a la aplicación…
              </p>
            </div>
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          </div>
        )}

      </div>
    </div>
  );
}

function StrengthBar({ password }: { password: string }) {
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  const labels = ['Muy débil', 'Débil', 'Regular', 'Fuerte'];
  const colors = ['bg-[var(--c-danger)]', 'bg-orange-500', 'bg-yellow-500', 'bg-[var(--c-success)]'];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors ${i < score ? colors[score - 1] : 'bg-[var(--c-border)]'}`}
          />
        ))}
      </div>
      {score > 0 && (
        <p className="text-[11px] text-[var(--c-text-subtle)]">{labels[score - 1]}</p>
      )}
    </div>
  );
}
