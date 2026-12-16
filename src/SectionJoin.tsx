import ProjectFlight from './ProjectFlight'

// Keep the arrow for browsers without motion paths and local comparison.
const previewArrow = import.meta.env.DEV && new URLSearchParams(location.search).get('flight') === '0'
const usePlane = !previewArrow && CSS.supports('offset-path', 'path("M0 0L1 1")')

// The boundary is at y=112.5. Keep loops below the outgoing controls.
const strokes = {
  about: ['M1080 107 C994 158 578 185 615 126 C653 77 839 147 540 160 S62 171 108 223', 'M103 193 L109 224 146 207'],
  experience: ['M1090 31 C1050 178 680 161 477 133 C315 110 277 196 419 177 C584 156 813 134 697 201', 'M736 202 L695 202 709 175'],
  toolkit: ['M1159 116 C989 184 632 81 532 150 C433 218 396 121 504 121 C641 121 478 199 201 185', 'M244 169 L199 185 236 204'],
  certifications: ['M53 107 C87 191 483 74 737 130 C980 183 1064 94 932 116 C820 135 908 193 1050 173', 'M1011 156 L1052 173 1019 196'],
}

type Destination = keyof typeof strokes | 'projects' | 'contact'

// Continue the signature at the end of the hero underline. On narrow
// layouts the portrait sits below the name, so start under Shuffle instead.
function ProjectInk() {
  return (
    <svg className="inkFlow projectInk" viewBox="0 0 1200 300" preserveAspectRatio="none" fill="none">
      <g className="signature">
        <path pathLength="1" d="M482 0 C625 31 465 175 612 199 C756 222 1014 171 974 218 C934 264 585 168 311 213 C124 244 234 287 322 243 C430 189 573 215 598 269" />
        <path className="inkTip" pathLength="1" d="M556 250 L599 270 607 228" />
      </g>
      <g className="shortSignature">
        <path pathLength="1" d="M340 44 C534 89 1135 9 1101 104 C1071 192 336 18 150 119 C18 191 209 222 323 155 C414 101 569 111 599 234" />
        <path className="inkTip" pathLength="1" d="M546 202 L600 235 619 182" />
      </g>
      <path className="inkFlash" pathLength="1" d="M647 228 l20 -27 M665 248 l39 -10 M669 267 l23 6" />
    </svg>
  )
}

export function SectionJoin({ into }: { into: Destination }) {
  return (
    <div className="sectionJoin" aria-hidden="true">
      {into === 'projects' ? (
        usePlane ? <ProjectFlight /> : <ProjectInk />
      ) : into === 'contact' ? (
        <div className="paperLift" />
      ) : (
        <svg className="inkFlow" viewBox="0 0 1200 300" preserveAspectRatio="none" fill="none">
          <path d={strokes[into][0]} pathLength="1" />
          <path d={strokes[into][0]} pathLength="1" transform="translate(4 5)" />
          <path className="inkTip" d={strokes[into][1]} pathLength="1" />
        </svg>
      )}
    </div>
  )
}

