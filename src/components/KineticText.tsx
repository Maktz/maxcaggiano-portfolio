import { motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { Fragment } from 'react';
import type { MouseEvent } from 'react';

interface KineticTextProps {
  children: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'span' | 'button' | 'div';
  scrollProgress?: MotionValue<number>;
  idle?: boolean;
  intensity?: number;
  /**
   * Click sul testo. Opzionale: `KineticText` e' usato anche come titolo puro,
   * ma quando il titolo e' un'azione (il "COSTRUIAMO." che apre il modal) deve
   * poterla ricevere senza che il chiamante avvolga tutto in un wrapper che
   * romperebbe il layout del Tag.
   */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /**
   * WRAP. Di default il testo sta su una riga sola (`flex-nowrap` + spazi
   * `\u00a0`): e' giusto per un h1 o un h2 centrato, ma sui titoli delle card
   * Works, a fonti grandi, l'intera riga supera la card e le lettere ai lati
   * finiscono sotto l'`overflow-hidden`. Con `wrap: true` il testo si spezza
   * alle SPAZIE e mai dentro una parola — ogni parola resta un blocco
   * `white-space: nowrap` — quindi la riga lunga massima diventa la parola piu'
   * lunga e non l'intera frase. E' la condizione che rende accettabile un
   * titolo su due righe nelle card verticali.
   */
  wrap?: boolean;
}

function AnimatedLetter({ char, index, scrollProgress, idle, intensity }: { char: string; index: number; scrollProgress: MotionValue<number>; idle: boolean; intensity: number }) {
  const letterY = useTransform(scrollProgress, [0, 0.5 + index * 0.05, 1], [0, -40, 0]);
  const letterScaleY = useTransform(scrollProgress, [0, 0.5, 1], [1, 1.45, 1]);
  const letterSkew = useTransform(scrollProgress, [0, 0.5, 1], [0, -16, 0]);

  return (
    <motion.span
      key={index}
      className="inline-block whitespace-pre"
      initial={{ y: 0, scaleY: 1, skewX: 0, opacity: 1 }}
      animate={idle ? { y: [0, -18 * intensity, 0], scaleY: [1, 1 + 0.25 * intensity, 1], skewX: [0, -10 * intensity, 0] } : undefined}
      whileHover={{ scaleY: 1 + 0.4 * intensity, skewX: -12 * intensity, y: -6 * intensity }}
      transition={idle ? { duration: 1.8, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut', delay: index * 0.08 } : { type: 'spring', stiffness: 400, damping: 15 }}
      style={{
        display: 'inline-block',
        willChange: 'transform',
        // Colore ereditato dal Tag: la classe del chiamante decide (giallo per i
        // titoli display, rosa per gli altri). Non forzare qui: uno style inline
        // batterebbe sempre la classe Tailwind.
        opacity: 1,
        ...(idle ? {} : { y: letterY, scaleY: letterScaleY, skewX: letterSkew }),
      }}
    >
      <motion.span
        style={{ display: 'inline-block', willChange: 'transform', opacity: 1 }}
        whileHover={{ scaleY: 1 + 0.7 * intensity, skewX: -20 * intensity, y: -12 * intensity }}
        transition={{ type: 'spring', stiffness: 500, damping: 15 }}
      >
        {char === ' ' ? '\u00a0' : char}
      </motion.span>
    </motion.span>
  );
}

export default function KineticText({ children, className = '', as = 'span', scrollProgress, idle = false, intensity = 1, onClick, wrap = false }: KineticTextProps) {
  const Tag = as;
  const fallbackProgress = useMotionValue(0);
  const progress = scrollProgress ?? fallbackProgress;

  // WRAP: il titolo e' spezzato per parole, non per lettere. Ogni parola e' un
  // blocco `white-space: nowrap` (le lettere al suo interno non possono
  // separarsi), e fra una parola e l'altra resta un normale spazio testuale,
  // che e' l'unico punto in cui il browser puo' andare a capo. La variante
  // default qui sotto resta rigida: un h1 centrato o un h2 di sezione non
  // devono mai cadere su due righe da soli.
  if (wrap) {
    const words = children.split(' ');
    let letterCursor = 0;
    return (
      <Tag className={className} onClick={onClick} style={{ opacity: 1, pointerEvents: 'auto' }}>
        <span className="whitespace-normal">
          {words.map((word, wordIndex) => {
            // L'indice della lettera continua fra le parole: lo stagger
            // dell'animazione (delay e curva di scroll) deve propagarsi
            // sull'intero titolo come se fosse ancora una riga sola.
            const wordStart = letterCursor;
            letterCursor += word.length + 1;
            return (
              <Fragment key={`${word}-${wordIndex}`}>
                <span className="whitespace-nowrap">
                  {word.split('').map((char, index) => (
                    <AnimatedLetter
                      key={`${char}-${wordStart + index}`}
                      char={char}
                      index={wordStart + index}
                      scrollProgress={progress}
                      idle={idle}
                      intensity={intensity}
                    />
                  ))}
                </span>
                {wordIndex < words.length - 1 ? ' ' : null}
              </Fragment>
            );
          })}
        </span>
      </Tag>
    );
  }

  return (
    <Tag className={className} onClick={onClick} style={{ opacity: 1, pointerEvents: 'auto' }}>
      <span className="inline-flex flex-nowrap items-center justify-center whitespace-nowrap">
        {children.split('').map((char, index) => (
          <AnimatedLetter key={`${char}-${index}`} char={char} index={index} scrollProgress={progress} idle={idle} intensity={intensity} />
        ))}
      </span>
    </Tag>
  );
}