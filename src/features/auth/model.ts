/**
 * Auth validation rules.
 * The institutional email is the main credential for UniChat accounts.
 */

const DOMAINS = (import.meta.env.VITE_INSTITUTIONAL_DOMAINS ?? 'ucvvirtual.edu.pe,unichat.edu.pe')
  .split(',')
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

export function institutionalDomains(): string[] {
  return DOMAINS;
}

export function institutionalDomainsLabel(): string {
  return DOMAINS.join(', ');
}

export function isInstitutionalEmail(email: string): boolean {
  const m = email.toLowerCase().match(/^[^\s@]+@([^\s@]+)$/);
  if (!m) return false;
  return DOMAINS.includes(m[1]);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface RegisterInput {
  nombre: string;
  email: string;
  username: string;
  password: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function validateLogin(input: LoginInput): FieldErrors<LoginInput> {
  const errors: FieldErrors<LoginInput> = {};
  const identifier = input.identifier.trim();

  if (!identifier) {
    errors.identifier = 'Ingresa tu correo institucional';
  } else if (!identifier.includes('@')) {
    errors.identifier = 'Ingresa tu correo institucional completo';
  } else if (!isValidEmail(identifier)) {
    errors.identifier = 'Ingresa un correo valido';
  }

  if (!input.password) errors.password = 'Ingresa tu contrasena';
  return errors;
}

export function validateRegister(input: RegisterInput): FieldErrors<RegisterInput> {
  const errors: FieldErrors<RegisterInput> = {};

  if (!input.nombre.trim() || input.nombre.trim().length < 3) {
    errors.nombre = 'Ingresa tu nombre completo';
  }

  if (!input.email.trim()) {
    errors.email = 'El correo institucional es obligatorio';
  } else if (!isValidEmail(input.email)) {
    errors.email = 'Ingresa un correo valido';
  }

  if (!input.username.trim()) {
    errors.username = 'Elige un nombre de usuario';
  } else if (!/^[a-z0-9_.]{3,20}$/i.test(input.username)) {
    errors.username = '3-20 caracteres: letras, numeros, "_" o "."';
  }

  if (!input.password || input.password.length < 8) {
    errors.password = 'Minimo 8 caracteres';
  } else if (!/[A-Z]/.test(input.password) || !/[0-9]/.test(input.password)) {
    errors.password = 'Incluye al menos una mayuscula y un numero';
  }

  return errors;
}
