import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Menu,
  X,
  Hand,
} from "lucide-react";
import { projects, github } from "./data";
import { ChromeTracks } from "./ChromeTracks";
import "./collection.css";

type Project = (typeof projects)[number];
const catalog = [
  [2, "CodeGen OS", "#ba78dc", "PyTorch · PEFT · AWS Lambda"],
  [4, "FASL", "#c1d626", "JavaScript · Cloudflare · Groq"],
  [9, "CLV", "#f6c136", "Python · SQL Server · Power BI"],
  [8, "Vision", "#ff609c", "YOLOv8 · Python · FastAPI"],
  [0, "Qalb", "#fa526c", "PyTorch · JavaScript · Cloudflare"],
  [1, "Warehouse", "#31cbc3", "Qwen · LoRA · SQLite"],
  [5, "Nouba", "#ffcd18", "Cloudflare · SQLite · WebSockets"],
  [3, "Souk Pulse", "#ff8947", "Three.js · Python · Vite"],
  [6, "MécaTrack", "#72dfac", "Next.js · Supabase · R2"],
  [10, "Sentiment", "#fa631c", "Python · MongoDB · Power BI"],
  [7, "Oil Spill", "#198bea", "PyTorch · VMUNet · Gradio"],
] as const;
export const projectOrder = catalog.map(([id]) => projects[id]);
const n = catalog.length;
const wrap = (i: number) => ((i % n) + n) % n;
const delta = (i: number) => wrap(i + n / 2) - n / 2;
const number = (i: number) => String(i).padStart(2, "0");
// Screen-space guide points for the front and back of the orbit.
// Each tuple is x, y, apparent size, yaw, roll, pitch, visibility.
const stops = [
  [49, 46, 0.18, 55, 5, 6, 0],
  [33, 36, 0.25, 52, 8, 5, 0],
  [21.4, 37, 0.35, 34, 10, 10, 1],
  [12.2, 64, 0.58, 32, -14, 16, 1],
  [49.7, 49, 1.01, 28, -5, 19, 1],
  [78, 64, 0.51, -28, 6, 16, 1],
  [73.5, 37, 0.29, -32, 8, 14, 1],
  [90.8, 51, 0.455, -27, 7, 17, 1],
  [73, 43, 0.31, -51, -11, 8, 0],
  [51, 43, 0.19, -58, -6, 7, 0],
];
function pose(distance: number, phone: boolean) {
  const d = Math.max(0, Math.min(stops.length - 1.001, distance + 4));
  const k = Math.floor(d),
    t = d - k;
  const result = stops[k].map(
    (value, i) => value + (stops[k + 1][i] - value) * t,
  );
  if (phone) {
    const side = Math.min(1, Math.abs(distance));
    result[0] = 50 + Math.sign(distance) * side * 44;
    result[1] = 48 + side * (distance < 0 ? 24 : 19);
    result[2] = 1 - side * 0.47;
    result[6] = Math.max(0, Math.min(1, 2 - Math.abs(distance)));
  }
  return result;
}

export function Collection({
  initial,
  open,
  dismiss,
  inline = false,
}: {
  initial: Project;
  open: (p: Project) => void;
  dismiss: () => void;
  /** A section of the scrolling page rather than a full-screen panel: vertical
      wheel and swipes scroll the page, and arrow keys work while it is on screen. */
  inline?: boolean;
}) {
  const fromLink = projectOrder.findIndex(
    (p) =>
      location.hash.startsWith("#projects/") &&
      (p.repo || "customer-lifetime-value") === location.hash.split("/")[1],
  );
  const start = Math.max(
    0,
    inline && fromLink >= 0
      ? fromLink
      : catalog.findIndex(([i]) => projects[i] === initial),
  );
  const root = useRef<HTMLDivElement>(null);
  const onScreen = useRef(!inline);
  const [index, select] = useState(start);
  const [menu, toggle] = useState(false);
  const [opening, unbox] = useState<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const motion = useRef({
    position: start,
    target: start,
    velocity: 0,
    raf: 0,
    last: 0,
    wheel: 0,
    wheelAt: 0,
  });
  const pointer = useRef<{
    x: number;
    y: number;
    pos: number;
    id: number;
    moved: boolean;
    trail: { t: number; pos: number }[];
  } | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const suppress = useRef(false);
  const timer = useRef<number>();
  const selected = projects[catalog[index][0]];
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function paint() {
    if (!stage.current) return;
    const phone = matchMedia("(max-aspect-ratio: 4/5)").matches;
    const current = motion.current.position;
    const { w, h } = size.current;
    stage.current
      .querySelectorAll<HTMLElement>(".parcel")
      .forEach((node, i) => {
        const dist = delta(i - current);
        const [x, y, size, yaw, roll, pitch, visible] = pose(dist, phone);
        node.style.visibility = visible < 0.01 ? "hidden" : "visible";
        if (visible < 0.01) return;
        // Transforms only: moving left/top re-ran layout for all eleven boxes on every frame.
        node.style.transform = `translate3d(${((x * w) / 100).toFixed(2)}px, ${((y * h) / 100).toFixed(2)}px, 0)`;
        node.style.opacity = String(visible);
        node.style.zIndex = String(Math.round(size * 100));
        // Write each pose straight onto the element that uses it. Changing inherited
        // custom properties here made every face of every box repaint on each frame.
        const [cast, carton] = node.children as unknown as HTMLElement[];
        const model = carton.querySelector<HTMLElement>(".model")!;
        carton.style.transform = `translate(-50%, -50%) scale(${size.toFixed(4)})`;
        model.style.transform = `rotateZ(${roll.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
        cast.style.top = (phone ? 94 : 93) - y + "%";
        cast.style.transform = `translate(-50%, -50%) rotate(-2deg) scale(${size.toFixed(4)})`;
        cast.style.opacity = String(size * 0.87 + 0.22);
      });
  }
  // The unboxing turns the chosen box to face the camera, so it needs the
  // front pose as variables, set once when it opens.
  function face(i: number) {
    const node = stage.current?.querySelectorAll<HTMLElement>(".parcel")[i];
    if (!node) return;
    const [, , , yaw, roll, pitch] = pose(
      0,
      matchMedia("(max-aspect-ratio: 4/5)").matches,
    );
    node.style.setProperty("--turn", yaw + "deg");
    node.style.setProperty("--roll", roll + "deg");
    node.style.setProperty("--pitch", pitch + "deg");
  }
  // A critically damped spring follows the target. New targets bend the
  // current motion instead of restarting it, so quick clicks, wheel ticks and
  // flicks blend into one continuous glide.
  function animate() {
    const m = motion.current;
    if (reduced()) {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      m.position = m.target;
      m.velocity = 0;
      paint();
      return;
    }
    if (m.raf) return;
    m.last = performance.now();
    function tick(now: number) {
      let dt = Math.min(0.05, (now - m.last) / 1000);
      m.last = now;
      const omega = 10.5;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 120);
        const accel =
          omega * omega * (m.target - m.position) - 2 * omega * m.velocity;
        m.velocity += accel * h;
        m.position += m.velocity * h;
        dt -= h;
      }
      if (
        Math.abs(m.target - m.position) < 0.0006 &&
        Math.abs(m.velocity) < 0.004
      ) {
        m.position = m.target;
        m.velocity = 0;
        m.raf = 0;
      } else m.raf = requestAnimationFrame(tick);
      paint();
    }
    m.raf = requestAnimationFrame(tick);
  }
  function stop() {
    const m = motion.current;
    cancelAnimationFrame(m.raf);
    m.raf = 0;
  }
  function go(next: number) {
    if (opening !== null) return;
    const m = motion.current;
    m.target = Math.round(next);
    const i = wrap(m.target);
    select(i);
    animate();
    const p = projects[catalog[i][0]];
    history.replaceState(
      null,
      "",
      "#projects/" + (p.repo || "customer-lifetime-value"),
    );
  }
  function reveal(i: number) {
    if (opening !== null) return;
    const m = motion.current;
    const center = Math.abs(delta(i - m.position)) < 0.08;
    go(m.position + delta(i - m.position));
    const item = projects[catalog[i][0]];
    if (reduced()) {
      open(item);
      return;
    }
    face(i);
    unbox(i);
    timer.current = window.setTimeout(
      () => {
        open(item);
        // On the page the carousel stays mounted under the case study: close the box again.
        if (inline) timer.current = window.setTimeout(() => unbox(null), 400);
      },
      center ? 610 : 1030,
    );
  }
  useEffect(() => {
    const m = motion.current;
    const measure = () => {
      size.current = {
        w: stage.current!.clientWidth,
        h: stage.current!.clientHeight,
      };
      paint();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(stage.current!);
    // Off screen, the boxes stop bobbing so the rest of the page keeps its frame rate.
    const seen = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
      root.current?.classList.toggle("asleep", !entry.isIntersecting);
    });
    if (inline) seen.observe(root.current!);
    return () => {
      seen.disconnect();
      resize.disconnect();
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    const m = motion.current;
    const keys = (e: KeyboardEvent) => {
      if (e.metaKey || e.altKey || e.ctrlKey) return;
      if (inline) {
        // Only while the carousel is on screen, and never from inside other controls.
        const t = e.target instanceof HTMLElement ? e.target : document.body;
        if (!onScreen.current || document.querySelector("dialog[open]")) return;
        if (t.closest("input, textarea, select, [role=tablist], [role=slider]"))
          return;
        if (t !== document.body && !root.current?.contains(t)) return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        go(m.target + (e.key === "ArrowLeft" ? -1 : 1));
      }
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || pointer.current) return;
      // On the page, an up/down wheel scrolls on past the carousel; sideways swipes spin it.
      if (inline && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const amount =
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) *
        (e.deltaMode === 1 ? 40 : 1);
      const now = performance.now();
      // Collect wheel and trackpad deltas: one mouse notch or a steady swipe moves one box,
      // and a long swipe keeps going without racing far ahead of what is on screen.
      if (now - m.wheelAt > 260 || Math.sign(amount) !== Math.sign(m.wheel))
        m.wheel = 0;
      m.wheelAt = now;
      m.wheel += amount;
      if (Math.abs(m.wheel) < 70) return;
      const dir = Math.sign(m.wheel);
      m.wheel = 0;
      if (Math.abs(m.target + dir - m.position) > 2.2) return;
      go(m.target + dir);
    };
    const area = stage.current!;
    const followLink = () => {
      if (location.hash.split("/")[0] !== "#projects") return;
      const slug = location.hash.split("/")[1];
      const i = Math.max(
        0,
        projectOrder.findIndex(
          (p) => (p.repo || "customer-lifetime-value") === slug,
        ),
      );
      m.target += delta(i - m.target);
      select(i);
      animate();
    };
    window.addEventListener("hashchange", followLink);
    window.addEventListener("projectschange", followLink);
    area.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keys);
    return () => {
      area.removeEventListener("wheel", wheel);
      window.removeEventListener("hashchange", followLink);
      window.removeEventListener("projectschange", followLink);
      window.removeEventListener("keydown", keys);
    };
  });
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || opening !== null) return;
    const m = motion.current;
    suppress.current = false;
    pointer.current = {
      x: e.clientX,
      y: e.clientY,
      pos: m.position,
      id: e.pointerId,
      moved: false,
      trail: [{ t: e.timeStamp, pos: m.position }],
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < 6) return;
    if (!p.moved && inline && Math.abs(dy) > Math.abs(dx)) {
      pointer.current = null; // An up/down drag scrolls the page instead
      return;
    }
    p.moved = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const m = motion.current;
    stop();
    const distance = inline || Math.abs(dx) > Math.abs(dy) ? -dx : dy;
    m.position =
      p.pos + distance / Math.max(145, e.currentTarget.clientWidth * 0.22);
    m.velocity = 0;
    p.trail.push({ t: e.timeStamp, pos: m.position });
    while (p.trail.length > 2 && e.timeStamp - p.trail[0].t > 90)
      p.trail.shift();
    select(wrap(Math.round(m.position)));
    paint();
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    pointer.current = null;
    if (!p.moved) return;
    suppress.current = true;
    const m = motion.current;
    // Hand the flick's speed to the spring and let it coast to the box it would reach.
    const first = p.trail[0];
    const span = (e.timeStamp - first.t) / 1000;
    const speed =
      span > 0.012 && e.timeStamp - p.trail[p.trail.length - 1].t < 80
        ? (m.position - first.pos) / span
        : 0;
    m.velocity = Math.max(-14, Math.min(14, speed));
    const dragged = m.position - p.pos;
    const coast = m.position + m.velocity * 0.16;
    let next = Math.round(coast);
    if (next === Math.round(p.pos) && Math.abs(dragged) > 0.18)
      next += Math.sign(dragged);
    go(next);
  }
  return (
    <div className={"collection" + (inline ? " inline" : "")} ref={root}>
      {!inline && (
        <header>
          <button className="logo" onClick={dismiss} aria-label="Home">
            <img src="/mf.svg" alt="MF" />
          </button>
          <nav className={menu ? "show" : ""} aria-label="Portfolio sections">
            <a
              href="#projects"
              aria-current="page"
              onClick={(e) => {
                e.preventDefault();
                toggle(false);
                go(0);
              }}
            >
              Projects
            </a>
            <a href="#about">About</a>
            <a href="#experience">Experience</a>
            <a href="#contact">Contact</a>
          </nav>
          <a className="pill talk" href="#contact">
            Let’s talk <ArrowUpRight />
          </a>
          <button
            className="menu"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
      )}
      <div
        className={"turntable" + (opening !== null ? " opening" : "")}
        ref={stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
      >
        <h2
          id={inline ? "projectsTitle" : "panelTitle"}
          aria-label="Projects"
          tabIndex={-1}
        >
          <svg viewBox="0 0 5000 1760" preserveAspectRatio="none">
            <text
              x="-40"
              y="1760"
              fontSize="2048"
              textLength="5080"
              lengthAdjust="spacingAndGlyphs"
            >
              PROJECTS
            </text>
          </svg>
        </h2>
        <ChromeTracks />
        <div className="orb cobalt" />
        <div className="orb small" />
        <div className="orb flame" />
        <div className="sparkle" aria-hidden="true" />
        <svg
          className="scrawls"
          viewBox="0 0 1600 820"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M206 184Q264 129 326 129M254 168Q301 143 344 143M1460 619Q1508 581 1551 579M1509 621L1578 592M585 762C619 727 846 732 718 751S687 743 801 747" />
        </svg>
        {catalog.map(([id, title, color], i) => {
          const item = projects[id];
          const cell = [0, 1, 2, 3, 6, 7, 8, 9, 10, 5, 4][i];
          return (
            <div
              className={"parcel" + (opening === i ? " unpack" : "")}
              key={title}
              style={
                {
                  "--color": color,
                  "--phase": -i * 0.65 + "s",
                  "--delay":
                    opening === i &&
                    Math.abs(delta(i - motion.current.position)) > 0.1
                      ? "420ms"
                      : "0ms",
                  "--atlas":
                    cell < 6
                      ? "url(/work/boxes-a.webp)"
                      : "url(/work/boxes-b.webp)",
                  "--u": (cell % 3) * 50 + "%",
                  "--v": (cell % 6 < 3 ? 0 : 100) + "%",
                } as CSSProperties
              }
            >
              <div className="cast" />
              <button
                aria-label={"Open " + item.title}
                tabIndex={index === i ? 0 : -1}
                className="carton"
                onClick={(e) => {
                  if (!suppress.current || !e.detail) reveal(i);
                }}
              >
                <span className="hoverLift">
                  <span className="model">
                    <span className="face rear" />
                    <span className="face end base" />
                    <span className="face end lid" />
                    <span className="face edge leftEdge">
                      <b>{title}</b>
                    </span>
                    <span className="face edge rightEdge">
                      <b>{title}</b>
                    </span>
                    <span className="inlay">
                      {opening === i && (
                        <img src={item.images[0]} draggable="false" alt="" />
                      )}
                    </span>
                    <span className="face cover" />
                  </span>
                </span>
              </button>
            </div>
          );
        })}
        <div className="spin">
          <Hand fill="white" />
          <svg viewBox="0 0 100 48">
            <path d="M97 40Q43 59 10 6l2 15M10 6l15 3" />
          </svg>
          spin me
        </div>
      </div>
      <div className="consoleBar">
        <button
          className="projectName"
          onClick={() => reveal(index)}
          aria-label={"View details for " + selected.title}
        >
          <strong
            aria-live="polite"
            className={selected.title.length > 13 ? "long" : ""}
          >
            {selected.title}
          </strong>
          <span>{catalog[index][3]}</span>
        </button>
        <div className="pager">
          <button
            aria-label="Previous project"
            onClick={() => go(motion.current.target - 1)}
          >
            <ArrowLeft />
          </button>
          <button
            className="counter"
            title="Open project"
            onClick={() => reveal(index)}
          >
            {number(index + 1)} / {n}
          </button>
          <button
            aria-label="Next project"
            onClick={() => go(motion.current.target + 1)}
          >
            <ArrowRight />
          </button>
          <div className="progress">
            <span style={{ width: ((index + 1) / n) * 100 + "%" }} />
          </div>
        </div>
        <div className="orbLinks">
          {selected.live ? (
            <a
              className="pill blue"
              href={selected.live}
              target="_blank"
              rel="noreferrer"
            >
              Live demo <ArrowUpRight />
            </a>
          ) : (
            <button className="pill blue" onClick={() => reveal(index)}>
              Open box <ArrowUpRight />
            </button>
          )}
          {selected.repo && (
            <a
              href={github + "/" + selected.repo}
              target="_blank"
              rel="noreferrer"
            >
              {selected.repo === "mecatrack-captures"
                ? "Walkthrough"
                : "Source code"}{" "}
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
