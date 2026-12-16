import { useLayoutEffect, useRef } from 'react'
import './project-flight.css'

// Use one curve in CSS pixels for both the pen stroke and the plane.
// Coordinates are fractions of the page, with y=0 at the section boundary.
function flightPath(w: number, h: number) {
  const pt = (x: number, y: number) => `${x * w} ${(.3 + y) * h}`
  const compact = w <= h * 1.3 || h <= 520
  const launch = compact
    ? `M${pt(.07,.015)} C${pt(.23,.119)} ${pt(.5,.005)} ${pt(.32,.017)}
       C${pt(.19,.028)} ${pt(.29,.087)} ${pt(.48,.052)}`
    : `M${pt(.40248,-.186425)} C${pt(.51,-.156)} ${pt(.49,.028)} ${pt(.29,.036)}
       C${pt(.08,.044)} ${pt(.17,.114)} ${pt(.34,.07)}
       C${pt(.4,.054)} ${pt(.424,.045)} ${pt(.48,.033)}`
  const endY = w <= .8 * h ? .198 : .178
  return `${launch} C${pt(.665,.002)} ${pt(.905,.014)} ${pt(.825,.067)}
    C${pt(.75,.115)} ${pt(.604,-.009)} ${pt(.497,endY)}`.replace(/\s+/g, ' ')
}

export default function ProjectFlight() {
  const stage = useRef<HTMLDivElement>(null)
  const trail = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const el = stage.current!
    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const d = flightPath(width, height)
      trail.current!.setAttribute('d', d)
      el.style.setProperty('--itinerary', `path("${d}")`)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="projectFlight" ref={stage}>
      <svg className="flightTrail" fill="none">
        <path ref={trail} pathLength="1" />
      </svg>
      <div className="flightPlane">
        <div className="flightFold">
          <i className="wing far" />
          <i className="wing keel" />
          <i className="wing near" />
        </div>
      </div>
      <svg className="flightBurst" viewBox="-100 -100 200 200" fill="none">
        <path d="M-55 -19l-36 -10 M-47 -37l-21 -21 M-28 -52l-11 -30
                 M40 -42l19 -27 M56 -25l33 -14 M61 -5l24 2" />
      </svg>
    </div>
  )
}
