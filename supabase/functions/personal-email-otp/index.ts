import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { EmailDeliveryError, sendPersonalEmailVerification } from '../_shared/personal-email-mailer.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-app',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ErrorCode =
  | 'UNAUTHORIZED' | 'INVALID_EMAIL' | 'ACADEMIC_EMAIL_NOT_CONFIRMED'
  | 'PERSONAL_EMAIL_EQUALS_ACADEMIC' | 'PERSONAL_EMAIL_ALREADY_IN_USE'
  | 'TOO_MANY_REQUESTS' | 'RESEND_NOT_AVAILABLE' | 'INVALID_CODE'
  | 'CODE_EXPIRED' | 'CODE_ALREADY_USED' | 'TOO_MANY_ATTEMPTS'
  | 'EMAIL_SEND_FAILED' | 'INTERNAL_ERROR';

const ERROR_STATUS: Record<ErrorCode, number> = {
  UNAUTHORIZED: 401,
  INVALID_EMAIL: 400,
  ACADEMIC_EMAIL_NOT_CONFIRMED: 403,
  PERSONAL_EMAIL_EQUALS_ACADEMIC: 400,
  PERSONAL_EMAIL_ALREADY_IN_USE: 409,
  TOO_MANY_REQUESTS: 429,
  RESEND_NOT_AVAILABLE: 429,
  INVALID_CODE: 400,
  CODE_EXPIRED: 410,
  CODE_ALREADY_USED: 409,
  TOO_MANY_ATTEMPTS: 429,
  EMAIL_SEND_FAILED: 502,
  INTERNAL_ERROR: 500,
};

const ERROR_MESSAGE: Record<ErrorCode, string> = {
  UNAUTHORIZED: 'Tu sesión no es válida. Vuelve a iniciar sesión.',
  INVALID_EMAIL: 'Ingresa un correo personal válido.',
  ACADEMIC_EMAIL_NOT_CONFIRMED: 'Primero confirma tu correo académico.',
  PERSONAL_EMAIL_EQUALS_ACADEMIC: 'El correo personal debe ser distinto al académico.',
  PERSONAL_EMAIL_ALREADY_IN_USE: 'No se pudo registrar ese correo personal.',
  TOO_MANY_REQUESTS: 'Alcanzaste el límite de solicitudes. Inténtalo más tarde.',
  RESEND_NOT_AVAILABLE: 'Espera antes de solicitar un código nuevo.',
  INVALID_CODE: 'El código no es válido.',
  CODE_EXPIRED: 'El código expiró. Solicita uno nuevo.',
  CODE_ALREADY_USED: 'El código ya fue utilizado. Solicita uno nuevo.',
  TOO_MANY_ATTEMPTS: 'Superaste el máximo de intentos. Solicita un código nuevo.',
  EMAIL_SEND_FAILED: 'No pudimos enviar el correo. Inténtalo nuevamente.',
  INTERNAL_ERROR: 'No se pudo completar la operación.',
};

function response(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

function fail(code: ErrorCode): Response {
  return response({ ok: false, error: { code, message: ERROR_MESSAGE[code] } }, ERROR_STATUS[code]);
}

function getSecretKey(): string {
  const modern = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (modern) {
    const parsed = JSON.parse(modern) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('Missing Supabase secret key');
  return legacy;
}

function generateCode(): string {
  const range = 900_000;
  const ceiling = Math.floor(0x1_0000_0000 / range) * range;
  const values = new Uint32Array(1);
  do crypto.getRandomValues(values); while (values[0] >= ceiling);
  return String(100_000 + (values[0] % range));
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return response({ ok: false }, 405);

  try {
    const authorization = request.headers.get('Authorization');
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return fail('UNAUTHORIZED');

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, getSecretKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: userError } = await admin.auth.getUser(token);
    if (userError || !user) return fail('UNAUTHORIZED');

    const body = await request.json().catch(() => null) as { action?: string; email?: string; code?: string } | null;
    if (!body) return fail('INTERNAL_ERROR');

    if (body.action === 'status') {
      const { data, error } = await admin.schema('identity').from('correo_personal')
        .select('email, verificado, verificado_at, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) return fail('INTERNAL_ERROR');
      return response({ ok: true, status: data ? {
        email: data.email,
        verified: data.verificado,
        verifiedAt: data.verificado_at,
        updatedAt: data.updated_at,
      } : null });
    }

    if (body.action === 'request') {
      const email = String(body.email ?? '').trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return fail('INVALID_EMAIL');
      if (!user.email_confirmed_at) return fail('ACADEMIC_EMAIL_NOT_CONFIRMED');
      if (email === user.email?.trim().toLowerCase()) return fail('PERSONAL_EMAIL_EQUALS_ACADEMIC');

      const code = generateCode();
      const codeHash = await sha256Hex(`${user.id}:${code}`);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const { data: issue, error: issueError } = await admin.rpc('issue_personal_email_verification', {
        p_user_id: user.id, p_email: email, p_code_hash: codeHash, p_expires_at: expiresAt,
      });
      if (issueError) return fail('INTERNAL_ERROR');
      const result = issue as { ok?: boolean; error?: ErrorCode; request_id?: string };
      if (!result.ok) return fail(result.error ?? 'INTERNAL_ERROR');

      try {
        await sendPersonalEmailVerification(email, code);
      } catch (error) {
        await admin.rpc('cancel_personal_email_verification', { p_user_id: user.id, p_request_id: result.request_id });
        if (error instanceof EmailDeliveryError) return fail('EMAIL_SEND_FAILED');
        return fail('EMAIL_SEND_FAILED');
      }
      return response({ ok: true, retryAfter: 60 });
    }

    if (body.action === 'verify') {
      const code = String(body.code ?? '').trim();
      if (!/^\d{6}$/.test(code)) return fail('INVALID_CODE');
      const codeHash = await sha256Hex(`${user.id}:${code}`);
      const { data: consumed, error } = await admin.rpc('consume_personal_email_verification', {
        p_user_id: user.id, p_code_hash: codeHash,
      });
      if (error) return fail('INTERNAL_ERROR');
      const result = consumed as { ok?: boolean; error?: ErrorCode };
      if (!result.ok) return fail(result.error ?? 'INTERNAL_ERROR');
      return response({ ok: true });
    }

    return response({ ok: false }, 400);
  } catch {
    console.error('[personal-email-otp] request failed');
    return fail('INTERNAL_ERROR');
  }
});
