// supabase/functions/livekit-token/index.ts
// Edge Function que genera un token JWT de LiveKit para el usuario autenticado.
// Usa únicamente APIs nativas de Deno (crypto.subtle) para evitar dependencias
// de npm que no son compatibles con el runtime de Edge Functions.
//
// Variables de entorno requeridas en Supabase → Settings → Edge Functions:
//   LIVEKIT_API_KEY     → clave pública de tu proyecto LiveKit
//   LIVEKIT_API_SECRET  → clave secreta de tu proyecto LiveKit
//   LIVEKIT_URL         → wss://tu-servidor.livekit.cloud

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/* ── CORS ─────────────────────────────────────────────────────────────────── */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-app',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/* ── JWT builder (HMAC-SHA256, sin dependencias externas) ─────────────────── */

function b64url(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

interface LiveKitGrant {
  room: string;
  roomJoin: boolean;
  canPublish: boolean;
  canSubscribe: boolean;
  canPublishData: boolean;
  canUpdateOwnMetadata: boolean;
}

async function buildLiveKitToken(opts: {
  apiKey: string;
  apiSecret: string;
  identity: string;
  name: string;
  roomName: string;
  ttlSeconds?: number;
}): Promise<string> {
  const { apiKey, apiSecret, identity, name, roomName, ttlSeconds = 3600 } = opts;

  const now = Math.floor(Date.now() / 1000);

  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: apiKey,
    sub: identity,
    name,
    iat: now,
    nbf: now,
    exp: now + ttlSeconds,
    video: {
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canUpdateOwnMetadata: true,
    } satisfies LiveKitGrant,
  };

  const enc = new TextEncoder();
  const headerB64  = b64url(enc.encode(JSON.stringify(header)).buffer as ArrayBuffer);
  const payloadB64 = b64url(enc.encode(JSON.stringify(payload)).buffer as ArrayBuffer);
  const input = `${headerB64}.${payloadB64}`;

  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(apiSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(input));
  return `${input}.${b64url(sig)}`;
}

/* ── Handler principal ────────────────────────────────────────────────────── */
Deno.serve(async (req: Request) => {
  // Pre-flight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Método no permitido' }, 405);
  }

  try {
    /* ── 1. Autenticar al usuario ────────────────────────────────────────── */
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return json({ error: 'Sin cabecera Authorization' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Token inválido o sesión expirada' }, 401);
    }

    /* ── 2. Validar body ─────────────────────────────────────────────────── */
    let body: { roomName?: string; participantName?: string; participantIdentity?: string };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Body JSON inválido' }, 400);
    }

    const { roomName, participantName, participantIdentity } = body;

    if (!roomName || !participantName || !participantIdentity) {
      return json(
        { error: 'Faltan parámetros: roomName, participantName, participantIdentity' },
        400,
      );
    }

    // Seguridad: el identity DEBE ser el UUID del usuario autenticado
    if (participantIdentity !== user.id) {
      return json({ error: 'participantIdentity no coincide con el usuario autenticado' }, 403);
    }

    // Las subsalas son privadas: el RLS de chat.subsala solo devuelve la fila
    // al docente/admin del curso o al alumno expresamente asignado.
    const subsalaPrefix = 'unichat-subsala-';
    if (roomName.startsWith(subsalaPrefix)) {
      const subsalaId = roomName.slice(subsalaPrefix.length);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(subsalaId)) {
        return json({ error: 'Identificador de subsala inválido' }, 400);
      }

      const { data: allowedRoom, error: roomError } = await supabase
        .schema('chat')
        .from('subsala')
        .select('id')
        .eq('id', subsalaId)
        .eq('active', true)
        .maybeSingle();

      if (roomError || !allowedRoom) {
        return json({ error: 'No tienes acceso a esta subsala' }, 403);
      }
    }

    /* ── 3. Verificar credenciales de LiveKit ────────────────────────────── */
    const apiKey     = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret  = Deno.env.get('LIVEKIT_API_SECRET');
    const livekitUrl = Deno.env.get('LIVEKIT_URL');

    if (!apiKey || !apiSecret || !livekitUrl) {
      console.error('[livekit-token] Faltan LIVEKIT_API_KEY, LIVEKIT_API_SECRET o LIVEKIT_URL');
      return json({ error: 'Servicio de voz no configurado. Contacta al administrador.' }, 503);
    }

    /* ── 4. Generar token JWT sin dependencias externas ──────────────────── */
    const token = await buildLiveKitToken({
      apiKey,
      apiSecret,
      identity:  participantIdentity,
      name:      participantName,
      roomName,
    });

    return json({ token, url: livekitUrl });

  } catch (err) {
    console.error('[livekit-token] Error interno:', err);
    return json({ error: 'Error interno del servidor' }, 500);
  }
});
