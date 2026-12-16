import { memo, useEffect, useRef } from 'react'

// A brushed mirror finish built from parallel highlights following each curve.
function Rings() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const c = ctx
    function render() {
      const dpr = Math.min(2, window.devicePixelRatio)
      canvas.width = Math.ceil(canvas.clientWidth * dpr)
      canvas.height = Math.ceil(canvas.clientHeight * dpr)
      c.scale(canvas.width / 1600, canvas.height / 820)
      const colors = [
        '#573727',
        '#b29c90',
        '#fff9ec',
        '#fffeff',
        '#bcceff',
        '#3e4875',
        '#18182f',
        '#090a14',
        '#59483c',
        '#fffffd',
        '#fffdfd',
        '#e1e3e7',
        '#c9b9a8',
        '#705647',
        '#271916',
        '#ffebc3',
        '#67402b',
      ]
      function hoop(x: number, y: number, rx: number, ry: number, angle: number, width: number) {
        c.save()
        c.translate(x, y)
        c.rotate(angle)
        c.shadowColor = '#3a200b44'
        c.shadowBlur = 7
        c.shadowOffsetY = 6
        c.beginPath()
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
        c.strokeStyle = '#524637'
        c.lineWidth = width
        c.stroke()
        c.shadowColor = 'transparent'
        for (let i = 0; i < colors.length; i++) {
          const offset = (i / 16 - 0.5) * width
          const g = c.createLinearGradient(-rx, -ry, rx, ry)
          for (let j = 0; j <= 44; j++) {
            const shift = Math.round(Math.sin(j * 0.76) * 2 + Math.cos(j * 1.7))
            let shade = colors[Math.min(16, Math.max(0, i + shift))]
            if (j % 9 === 0 && i > 3 && i < 10) shade = '#fff'
            if (j % 13 === 3 && i > 5 && i < 10) shade = '#071ebc'
            if (j % 11 === 0 && i > 10 && i < 14) shade = '#ff8226'
            g.addColorStop(j / 44, shade)
          }
          c.strokeStyle = g
          c.lineWidth = width / 16 + 1.3
          c.beginPath()
          c.ellipse(0, 0, rx + offset, ry + offset, 0, 0, Math.PI * 2)
          c.stroke()
        }
        c.restore()
      }
      hoop(645, 452, 624, 126, 0.315, 21)
      hoop(868, 452, 575, 137, -0.31, 25)
    }
    const observer = new ResizeObserver(render)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])
  return <canvas className="tracks" ref={ref} aria-hidden="true" />
}
export const ChromeTracks = memo(Rings)
