import { useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import { motion } from 'framer-motion';
import type { GalleryItem } from '@/data/projects';
import { capTransition } from '@/lib/motionPreference';
import { composeGallery, type PlacedItem } from '@/lib/galleryLayout';
import VideoPlayer from './VideoPlayer';

// Galleria del modal: colonne fisse sfalsate, ogni elemento nella sua proporzione.
// Le proporzioni arrivano da Sanity (immagini) o si misurano al caricamento.

const GAP = 12;
const FALLBACK_RATIO = { immagine: 4 / 3, video: 16 / 9 };

interface Props {
  items: GalleryItem[];
  title: string;
  /** Riferimenti alle celle nell'ordine in cui compaiono, usati da contatore e frecce. */
  imageRefs: MutableRefObject<Array<HTMLDivElement | null>>;
  /** Chiamata quando il layout cambia e i riferimenti sono pronti. */
  onLayout?: () => void;
}

export default function ProjectGallery({ items, title, imageRefs, onLayout }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 900 : window.innerHeight,
  );
  const [measured, setMeasured] = useState<Record<number, number>>({});

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => {
      setWidth(el.clientWidth);
      setViewportHeight(window.innerHeight);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const measure = (index: number, w: number, h: number) => {
    if (!(w > 0 && h > 0)) return;
    setMeasured((prev) => (prev[index] === w / h ? prev : { ...prev, [index]: w / h }));
  };

  const ratios = items.map((item, i) =>
    item.ratio ?? measured[i] ?? (item.tipo === 'video' ? FALLBACK_RATIO.video : FALLBACK_RATIO.immagine),
  );

  const layout = composeGallery(ratios, { containerWidth: width, viewportHeight, gap: GAP });

  // Ordine di visualizzazione: prima immagine, poi colonna per colonna.
  const order: PlacedItem[] = [
    ...(layout.featured ? [layout.featured] : []),
    ...layout.columns.flatMap((col) => col.items),
  ];
  const positionOf = new Map(order.map((item, pos) => [item.index, pos]));

  useLayoutEffect(() => {
    imageRefs.current.length = items.length;
  });

  const layoutKey = order.map((o) => o.index).join(',');
  useLayoutEffect(() => {
    onLayout?.();
  }, [layoutKey, onLayout]);

  const renderItem = (placed: PlacedItem) => {
    const item = items[placed.index];
    const pos = positionOf.get(placed.index) ?? 0;
    return (
      <motion.div
        key={placed.index}
        ref={(el) => { imageRefs.current[pos] = el; }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={capTransition(0.6, 0.4 + pos * 0.15)}
        className="group relative shrink-0 overflow-hidden bg-canvas/30"
        style={{ width: placed.width, height: placed.height }}
      >
        {item.tipo === 'video' ? (
          <VideoPlayer
            src={item.url}
            onLoadedMetadata={(w, h) => measure(placed.index, w, h)}
          />
        ) : (
          <img
            src={item.url}
            alt={`${title} visual ${pos + 1}`}
            loading="lazy"
            draggable={false}
            onLoad={(e) =>
              measure(placed.index, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)
            }
            className="block w-full h-full object-contain transition duration-[800ms] ease-out origin-center group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        )}
      </motion.div>
    );
  };

  return (
    <div ref={boxRef} className="w-full flex flex-col" style={{ gap: GAP }}>
      {layout.featured && (
        <div className="flex justify-center">{renderItem(layout.featured)}</div>
      )}

      {layout.columns.length > 0 && (
        <div className="flex items-start" style={{ gap: GAP }}>
          {layout.columns.map((col, c) => (
            <div
              key={c}
              className="flex flex-col"
              style={{ width: layout.colWidth, marginTop: col.offset, gap: GAP }}
            >
              {col.items.map((placed) => (
                <div key={placed.index} className="flex justify-center">
                  {renderItem(placed)}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
