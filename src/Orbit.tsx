import { useEffect, useRef, type MutableRefObject } from 'react'

type Meter = MutableRefObject<AnalyserNode | null>

// Project a deformable torus onto the paper. The two families of curves
// share the same surface so the grid stays connected as the music changes.
export function Orbit({ scene, meter, sparse = false }: { scene: number; meter: Meter; sparse?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef(scene)
  const repaint = useRef<() => void>()
  useEffect(() => {
    target.current = scene
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) repaint.current?.()
  }, [scene])
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const spectrum = new Uint8Array(128)
    const { sin, cos, PI } = Math
    const tau = 2 * PI
    let frame = 0,
      last = 0,
      phase = 0,
      bass = 0,
      treble = 0
    let bend = 0,
      tilt = 0,
      px = 0,
      py = 0,
      mx = 0,
      my = 0
    const point = (e: PointerEvent) => {
      mx = e.clientX / innerWidth - 0.5
      my = e.clientY / innerHeight - 0.5
    }
    let visible = true
    function draw(t: number) {
      const reduced = motion.matches
      // Scrolled away on the long page: stop drawing until it comes back.
      if (!reduced && visible) frame = requestAnimationFrame(draw)
      else frame = 0
      if (!reduced && t - last < 31) return
      const delta = Math.min(t - last, 70) / 1000
      last = t
      const ease = reduced ? 1 : 1 - Math.exp(-6 * delta)
      if (!reduced) phase += delta * 0.38
      px += ((reduced ? 0 : mx) - px) * ease
      py += ((reduced ? 0 : my) - py) * ease
      if (meter.current && !reduced) meter.current.getByteFrequencyData(spectrum)
      else spectrum.fill(0)
      bass += (spectrum[0] / 255 - bass) * 0.44
      treble += (spectrum[5] / 255 - treble) * 0.55
      bend += ([0.025, 0.13, 0.085][target.current] - bend) * ease
      tilt += ([-0.54, 0.48, -0.18][target.current] - tilt) * ease

      const c = ctx!
      c.setTransform(el.width * 0.88, 0, 0, el.height * 0.88, el.width / 2, el.height / 2)
      c.clearRect(-1, -1, 2, 2)
      c.rotate(tilt + 0.14 * py + 0.035 * sin(phase))
      c.strokeStyle = '#101ee1'
      c.lineWidth = 0.0014
      c.beginPath()
      function vertex(u: number, v: number, first: boolean) {
        const a = u + 0.3 * px
        const radius = 0.065 + 0.016 * sin(3 * a + phase) + bass * 0.028 + treble * 0.011 * cos(7 * a - phase)
        const x = (0.377 + radius * cos(v)) * cos(a)
        const y =
          (0.17 + radius * cos(v) * 0.46) * sin(a) +
          0.88 * radius * sin(v) +
          bend * sin(3 * a + phase) +
          0.03 * cos(2 * a - phase) +
          0.055 * py * cos(a)
        if (first) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      const strands = sparse ? 9 : 16
      const rings = sparse ? 44 : 76
      for (let i = 0; i < strands; i++) {
        for (let j = 0; j <= 180; j++) vertex((tau * j) / 180, (tau * i) / strands, j === 0)
      }
      for (let i = 0; i < rings; i++) {
        for (let j = 0; j <= 32; j++) vertex((tau * i) / rings, (tau * j) / 32, j === 0)
      }
      c.stroke()
    }
    const reset = () => {
      cancelAnimationFrame(frame)
      const scale = Math.min(devicePixelRatio, 2)
      el.width = Math.round(el.clientWidth * scale)
      el.height = Math.round(el.clientHeight * scale)
      last = -100
      draw(performance.now())
    }
    repaint.current = reset
    const observer = new ResizeObserver(reset)
    observer.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) {
        last = performance.now() - 100
        draw(performance.now())
      }
    })
    seen.observe(el)
    motion.addEventListener('change', reset)
    window.addEventListener('pointermove', point, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      seen.disconnect()
      motion.removeEventListener('change', reset)
      window.removeEventListener('pointermove', point)
    }
  }, [meter, sparse])
  return (
    <>
      <div className="sun" aria-hidden="true" />
      <canvas className="orbit" ref={canvas} aria-hidden="true" />
    </>
  )
}
