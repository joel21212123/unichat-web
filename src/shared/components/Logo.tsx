import { motion } from 'framer-motion';
import logoUrl from '/logo.svg';

interface LogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Logo de UniChat. Carga el archivo de `/public/logo.svg` (puedes
 * reemplazarlo por `/public/logo.png` y cambiar el import si tienes
 * la imagen final). El bloque animado mantiene la entrada
 * (opacidad + escala + blur) usada en la pantalla de bienvenida.
 */
export function Logo({ size = 88, animated = false, className = '' }: LogoProps) {
  const img = (
    <img
      src={logoUrl}
      width={size}
      height={size}
      alt="UniChat"
      draggable={false}
      style={{ width: size, height: size, display: 'block' }}
    />
  );

  if (!animated) {
    return <div className={className}>{img}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, scale: 0.7, filter: 'blur(14px)' }}
      animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
    >
      {img}
    </motion.div>
  );
}
