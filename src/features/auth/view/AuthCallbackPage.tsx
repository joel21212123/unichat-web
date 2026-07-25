import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../shared/lib/supabase';

export function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;

    const finish = async () => {
      await supabase.auth.getSession();
      if (alive) navigate('/app', { replace: true });
    };

    void finish();
    return () => { alive = false; };
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--c-bg)] text-sm text-[var(--c-text-muted)]">
      <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
      Confirmando correo...
    </div>
  );
}
