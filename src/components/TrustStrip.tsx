import { TRUST_CONTENT } from '@/lib/trust'
import Reveal from '@/components/Reveal'
import { useSmoothScroll } from '@/providers/smoothScrollContext'
import { useEffect, useRef, useState } from 'react'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const computeInitialPositions = () => {
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i < 6; i++) {
    const angle = i * GOLDEN_ANGLE
    const fractVal = Math.sin(i * 12.9898) * 43758.5453 - Math.floor(Math.sin(i * 12.9898) * 43758.5453)
    const radius = Math.min(1, 0.6 + 0.45 * fractVal)
    xs.push(50 + radius * 42 * Math.cos(angle))
    ys.push(50 + radius * 40 * Math.sin(angle))
  }
  return { xs, ys }
}

export default function TrustStrip() {
  const { label, clients, quote, folio } = TRUST_CONTENT
  const { scrollY } = useSmoothScroll()
  const sectionRef = useRef<HTMLDivElement>(null)
  const [sectionSize, setSectionSize] = useState<{ width: number; height: number } | null>(null)
  const [cardPositions, setCardPositions] = useState<{ left: string; top: string }[]>([])

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        setSectionSize({ width, height })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!sectionSize) return
    const { width, height } = sectionSize
    const initial = computeInitialPositions()
    const xPx = initial.xs.map((x) => (x / 100) * width)
    const yPx = initial.ys.map((y) => (y / 100) * height)

    // Collision avoidance in pixels, one pass over pairs (a, b) with a < b
    for (let b = 1; b < xPx.length; b++) {
      for (let a = 0; a < b; a++) {
        if (Math.abs(xPx[b] - xPx[a]) < 130 && Math.abs(yPx[b] - yPx[a]) < 150) {
          if (xPx[b] > width / 2) {
            xPx[b] -= 120
          } else {
            xPx[b] += 120
          }
        }
      }
    }

    const positions = xPx.map((x, i) => ({
      left: ((x / width) * 100).toString() + '%',
      top: ((yPx[i] / height) * 100).toString() + '%',
    }))
    setCardPositions(positions)
  }, [sectionSize])

  if (!sectionSize || cardPositions.length === 0) {
    return null
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Testimonianze"
      className="relative z-10 border-t border-b border-swiss-pink/20 bg-canvas px-4 py-6 sm:px-6 md:px-8 md:py-8 lg:px-10"
      style={{ height: '70vh' }}
    >
      <div className="flex flex-col md:flex-row items-start gap-3 md:gap-4 w-full max-w-full mx-0 mb-8">
        <span className="text-label text-secondary w-full md:w-auto">{label}</span>
        <span className="text-label text-secondary ml-auto md:ml-4">{folio}</span>
      </div>

      {clients.map((c, i) => {
        const pos = cardPositions[i]
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pos.left,
              top: pos.top,
              transform: 'translate(-50%, -50%)',
              width: '110px',
            }}
          >
            <Reveal index={i} scrollY={scrollY}>
              <div
                style={{
                  aspectRatio: '1 / 1',
                  backgroundColor: 'rgb(var(--color-canvas))',
                  border: '1px solid rgb(var(--color-border-strong) / 0.2)',
                  position: 'relative',
                }}
              >
                {c.logo ? (
                  <img
                    src={c.logo}
                    alt={c.name}
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      width: '80px',
                      height: '80px',
                      objectFit: 'contain',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      color: 'swiss-pink',
                    }}
                  >
                    {c.name.charAt(0)}
                  </div>
                )}
              </div>
              <p className="text-micro text-secondary text-center mt-1">{c.name}</p>
            </Reveal>
          </div>
        )
      })}

      <p className="mt-4 text-body-lg text-secondary">{quote}</p>
    </section>
  )
}