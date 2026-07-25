// src/shared/lib/sounds.ts
// Sintetizador de sonidos de eventos usando Web Audio API.
// Importa `playUniSound` desde cualquier componente para reproducir efectos.

export type SoundEvent = 'join' | 'leave' | 'message' | 'mute';

const LS_VOL = 'unichat.sound-vol';
const LS_EVENT = (e: SoundEvent) => `unichat.sound-${e}`;

/**
 * Reproduce un efecto de sonido sintetizado para el evento dado.
 * - Lee el volumen maestro de localStorage (clave `unichat.sound-vol`).
 * - Respeta el estado habilitado por evento (clave `unichat.sound-{event}`).
 * - Si se pasa `volumeOverride`, ignora el valor guardado (útil para preview).
 */
export function playUniSound(event: SoundEvent, volumeOverride?: number): void {
  const volPct = volumeOverride ?? parseInt(localStorage.getItem(LS_VOL) ?? '80', 10);
  if (volPct === 0) return;
  if (volumeOverride === undefined && localStorage.getItem(LS_EVENT(event)) === 'false') return;

  try {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = (volPct / 100) * 0.22; // max gain para evitar clipping
    master.connect(ctx.destination);

    type Note = { freq: number; dur: number; delay: number };

    const patterns: Record<SoundEvent, Note[]> = {
      // Tríada ascendente C5→E5→G5: alguien llega
      join: [
        { freq: 523.25, dur: 0.12, delay: 0.00 },
        { freq: 659.25, dur: 0.12, delay: 0.13 },
        { freq: 783.99, dur: 0.20, delay: 0.26 },
      ],
      // Tríada descendente G5→E5→C5: alguien sale
      leave: [
        { freq: 783.99, dur: 0.12, delay: 0.00 },
        { freq: 659.25, dur: 0.12, delay: 0.13 },
        { freq: 523.25, dur: 0.20, delay: 0.26 },
      ],
      // Doble pip A5→C6: mensaje entrante
      message: [
        { freq: 880.00, dur: 0.07, delay: 0.00 },
        { freq: 1046.5, dur: 0.09, delay: 0.09 },
      ],
      // Dos tonos descendentes A4→F4: mute/unmute
      mute: [
        { freq: 440.00, dur: 0.10, delay: 0.00 },
        { freq: 349.23, dur: 0.14, delay: 0.13 },
      ],
    };

    const notes = patterns[event];
    const now = ctx.currentTime;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = note.freq;
      osc.connect(env);
      env.connect(master);

      const t = now + note.delay;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + note.dur);

      osc.start(t);
      osc.stop(t + note.dur + 0.05);
    }

    const totalMs =
      (notes.reduce((mx, n) => Math.max(mx, n.delay + n.dur), 0) + 0.4) * 1000;
    setTimeout(() => {
      try { ctx.close(); } catch { /* ignore */ }
    }, totalMs);
  } catch {
    // Web Audio API no disponible (SSR, permisos, etc.)
  }
}
