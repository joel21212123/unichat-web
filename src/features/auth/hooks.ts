import { useCallback, useState } from 'react';
import {
  validateLogin,
  validateRegister,
  type FieldErrors,
  type LoginInput,
  type RegisterInput,
} from './model';
import { signInWithIdentifier, signUpInstitutional } from './service';

interface AsyncState<E> {
  loading: boolean;
  errors: FieldErrors<E>;
  formError: string | null;
}

const initial = <E,>(): AsyncState<E> => ({ loading: false, errors: {}, formError: null });

export function useLogin() {
  const [state, setState] = useState<AsyncState<LoginInput>>(initial<LoginInput>());

  const submit = useCallback(async (input: LoginInput) => {
    const errors = validateLogin(input);
    if (Object.keys(errors).length) {
      setState({ loading: false, errors, formError: null });
      return { ok: false as const };
    }
    setState({ loading: true, errors: {}, formError: null });
    try {
      await signInWithIdentifier(input);
      setState(initial<LoginInput>());
      return { ok: true as const };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No pudimos iniciar sesión';
      setState({ loading: false, errors: {}, formError: humanize(msg) });
      return { ok: false as const };
    }
  }, []);

  return { ...state, submit };
}

export function useRegister() {
  const [state, setState] = useState<AsyncState<RegisterInput>>(initial<RegisterInput>());

  const submit = useCallback(async (input: RegisterInput) => {
    const errors = validateRegister(input);
    if (Object.keys(errors).length) {
      setState({ loading: false, errors, formError: null });
      return { ok: false as const };
    }
    setState({ loading: true, errors: {}, formError: null });
    try {
      await signUpInstitutional(input);
      setState(initial<RegisterInput>());
      return { ok: true as const };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No pudimos crear la cuenta';
      setState({ loading: false, errors: {}, formError: humanize(msg) });
      return { ok: false as const };
    }
  }, []);

  return { ...state, submit };
}

function humanize(msg: string): string {
  const lc = msg.toLowerCase();
  if (lc.includes('invalid login')) return 'Correo o contraseña incorrectos';
  if (lc.includes('email not confirmed')) return 'Confirma tu correo antes de iniciar sesión';
  if (lc.includes('user already registered')) return 'Ese correo ya está registrado';
  if (lc.includes('rate limit')) return 'Demasiados intentos, espera unos minutos';
  return msg;
}
