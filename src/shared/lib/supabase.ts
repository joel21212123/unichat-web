import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en .env.local');
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'unichat.auth',
  },
  global: {
    headers: { 'x-app': 'unichat-web' },
  },
});

/**
 * Acceso a schemas no-public (chat, academic, identity, social, ops, security).
 * Uso: db('chat').from('mensaje').select('*')
 *
 * El único `as any` del proyecto para acceso multi-schema.
 * Cuando se generen tipos completos con `supabase gen types`, reemplazar por el overload tipado.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = (schema: string): any => (supabase as any).schema(schema);

/**
 * Crea un canal Realtime con nombre garantizadamente único.
 *
 * Supabase v2 reutiliza canales existentes si el `topic` coincide.
 * React StrictMode ejecuta mount → cleanup → remount en el MISMO milisegundo,
 * por lo que `Date.now()` solo no basta — el canal anterior sigue en el registro
 * y se devuelve subscrito, causando el error "cannot add postgres_changes callbacks
 * after subscribe()".
 *
 * Esta función añade un contador de módulo (nunca se repite en la misma sesión)
 * para garantizar que cada suscripción obtenga un canal nuevo e independiente.
 */
let _chanCounter = 0;
export function realtimeChannel(name: string) {
  return supabase.channel(`${name}:${++_chanCounter}`);
}
