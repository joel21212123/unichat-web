/**
 * Utilidad de notificaciones del navegador (Notification API).
 * Un solo lugar para pedir permiso, guardar preferencias y despachar alertas.
 */

export const LS_NOTIF_BROWSER  = 'unichat.notif-browser';
export const LS_NOTIF_SOUND    = 'unichat.notif-sound';
export const LS_NOTIF_MENTIONS = 'unichat.notif-mentions';
export const LS_NOTIF_SILENT   = 'unichat.notif-silent';

/** ¿El navegador soporta la Notification API? */
export function supportsNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** Estado actual del permiso del navegador. */
export function getBrowserPermission(): NotificationPermission {
  if (!supportsNotifications()) return 'denied';
  return Notification.permission;
}

/** ¿Las notificaciones de navegador están activas (permiso + toggle ON)? */
export function isBrowserNotifEnabled(): boolean {
  if (!supportsNotifications()) return false;
  if (Notification.permission !== 'granted') return false;
  try { return localStorage.getItem(LS_NOTIF_BROWSER) === 'true'; } catch { return false; }
}

/**
 * Solicita permiso al navegador y persiste el resultado.
 * Devuelve el permiso resultante.
 */
export async function requestBrowserNotifications(): Promise<NotificationPermission> {
  if (!supportsNotifications()) return 'denied';
  if (Notification.permission === 'granted') {
    try { localStorage.setItem(LS_NOTIF_BROWSER, 'true'); } catch {}
    return 'granted';
  }
  const result = await Notification.requestPermission();
  try {
    localStorage.setItem(LS_NOTIF_BROWSER, result === 'granted' ? 'true' : 'false');
  } catch {}
  return result;
}

/**
 * Muestra una notificación nativa del navegador.
 * Solo dispara si: permiso concedido + toggle ON + pestaña sin foco + No Molestar OFF.
 */
export function showBrowserNotification(
  title: string,
  body: string,
  options: { icon?: string; tag?: string } = {},
): void {
  if (!isBrowserNotifEnabled()) return;
  // No molestar activo
  try { if (localStorage.getItem(LS_NOTIF_SILENT) === 'true') return; } catch {}
  // Solo cuando la pestaña no está en primer plano
  if (document.visibilityState === 'visible') return;
  try {
    new Notification(title, {
      body,
      icon: options.icon ?? '/logo.svg',
      tag: options.tag,
      silent: false,
    });
  } catch { /* noop — algunos browsers bloquean sin service worker en HTTPS */ }
}
