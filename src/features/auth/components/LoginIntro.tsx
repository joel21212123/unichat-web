import { useEffect } from 'react';
import logoUrl from '/logo.svg';

interface Props {
  onDone: () => void;
  /** Duración total en ms (debe coincidir con la animación CSS). */
  duration?: number;
}

/**
 * Overlay estilo Netflix: pantalla negra fija + logo que hace zoom-in
 * dramático hasta desaparecer. Llama `onDone` al terminar.
 * Animaciones definidas en global.css (uc-intro-root / uc-intro-logo).
 */
export function LoginIntro({ onDone, duration = 2400 }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDone, duration);
    return () => window.clearTimeout(t);
  }, [onDone, duration]);

  return (
    <div className="uc-intro-root" role="presentation" aria-hidden>
      <img src={logoUrl} alt="" className="uc-intro-logo" draggable={false} />
    </div>
  );
}
