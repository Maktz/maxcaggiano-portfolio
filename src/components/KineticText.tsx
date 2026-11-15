import { Fragment } from 'react';
import type { MouseEvent } from 'react';

interface KineticTextProps {
  children: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'span' | 'button' | 'div';
  /**
   * Click sul testo. Opzionale: `KineticText` e' usato anche come titolo puro,
   * ma quando il titolo e' un'azione (il "COSTRUIAMO." che apre il modal) deve
   * poterla ricevere senza che il chiamante avvolga tutto in un wrapper che
   * romperebbe il layout del Tag.
   */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /**
   * WRAP. Il testo si spezza alle SPAZIE e mai dentro una parola — ogni parola
   * resta un blocco `white-space: nowrap` — quindi la riga lunga massima
   * diventa la parola piu' lunga e non l'intera frase.
   */
  wrap?: boolean;
}

function AnimatedLetter({ char, index }: { char: string; index: number }) {
  return (
    <span key={index} className="inline-block whitespace-pre">
      {char === ' ' ? '\u00a0' : char}
    </span>
  );
}

export default function KineticText({ children, className = '', as = 'span', onClick, wrap = false }: KineticTextProps) {
  const Tag = as;

  if (wrap) {
    const words = children.split(' ');
    let letterCursor = 0;
    return (
      <Tag className={className} onClick={onClick} style={{ opacity: 1, pointerEvents: 'auto' }}>
        <span className="whitespace-normal">
          {words.map((word, wordIndex) => {
            // L'indice della lettera continua fra le parole.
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
          <AnimatedLetter key={`${char}-${index}`} char={char} index={index} />
        ))}
      </span>
    </Tag>
  );
}
