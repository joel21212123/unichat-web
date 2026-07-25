import { supabase } from '../../shared/lib/supabase';
import { institutionalDomainsLabel, isValidEmail, type LoginInput, type RegisterInput } from './model';

/**
 * Capa de servicio: única superficie con Supabase.
 * Los hooks consumen estas funciones; las vistas no llaman a Supabase directo.
 */

export async function signInWithIdentifier({ identifier, password }: LoginInput) {
  const email = identifier.trim().toLowerCase();
  const looksLikeEmail = /@/.test(email);

  if (looksLikeEmail) {
    await assertAuthEmailAllowed(email);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  }

  /**
   * Username login: requiere lookup en identity.usuario_base.
   * Hasta que se exponga la vista pública correspondiente,
   * pedimos al usuario ingresar su correo institucional.
   */
  throw new Error('Por ahora inicia sesión con tu correo institucional.');
}

export async function signUpInstitutional({ nombre, email, username, password }: RegisterInput) {
  const cleanEmail = email.trim().toLowerCase();
  await assertAuthEmailAllowed(cleanEmail);

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        nombre,
        username,
        role_request: 'Alumno',
      },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  if (error) throw error;
  return data;
}

export async function resetPassword(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  await assertAuthEmailAllowed(cleanEmail);

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${window.location.origin}/auth/recover`,
  });
  if (error) throw error;
}

export async function verifySignupOtp(email: string, token: string) {
  const cleanEmail = email.trim().toLowerCase();
  await assertAuthEmailAllowed(cleanEmail);

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: token.trim(),
    type: 'signup',
  });
  if (error) throw error;
  return data;
}

export async function resendSignupVerification(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  await assertAuthEmailAllowed(cleanEmail);

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: cleanEmail,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

async function assertAuthEmailAllowed(email: string): Promise<void> {
  if (!isValidEmail(email)) {
    throw new Error('Ingresa un correo valido');
  }

  const { data, error } = await supabase.rpc('is_auth_email_allowed', {
    p_email: email,
  });

  if (error) throw new Error(error.message);
  if (!data) {
    throw new Error(`Usa tu correo institucional (${institutionalDomainsLabel()}) o una excepcion autorizada`);
  }
}
