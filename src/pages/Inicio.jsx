import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Nav from '../Nav.jsx';
import { useJson } from '../assets.js';

// Portada: video renderizado en Blender (Web/scripts/portada.py). El tren llega, se detiene y abre las puertas;
// el video se queda en el último cuadro y la puerta central lleva al problema.
// public/video/portada.json dice dónde quedan las puertas en ese cuadro, así el botón cae justo en la puerta.
// Si el video no carga o la persona prefiere menos movimiento, se muestra el último cuadro como imagen;
// si tampoco existe, queda la escena hecha con CSS.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait = () => matchMedia('(max-aspect-ratio: 4/5)').matches;

const EnterPill = () => (
  <span className="enter-pill">Explorar la propuesta
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  </span>
);

const Titles = () => (
  <>
    <div className="st-title">
      <h1>Extensión Línea 1</h1>
      <p>Vía Ricardo J. Alfaro</p>
    </div>
    <div className="st-title st-bottom">
      <p><span className="hl">Cinco estaciones nuevas</span> entre San Miguelito e Iglesia del Carmen para las universidades, comercios y barrios que hoy <span className="hl">no tienen Metro</span>.</p>
    </div>
  </>
);

// Acercamiento sobre el video horizontal: el render deja mucho piso y techo, así el tren se ve más grande.
// En celular se usa el video vertical, que ya viene encuadrado en la puerta central.
const ZOOM = { desktop: { z: 1.5, fx: 0.5, fy: 0.47 }, movil: { z: 1, fx: 0.5, fy: 0.5 } };

// Rectángulo donde se dibuja el cuadro de video (como object-fit: cover, más el acercamiento).
function useCover(box, res, zoom) {
  const [r, setR] = useState(null);
  useLayoutEffect(() => {
    if (!box.current || !res) return undefined;
    const el = box.current;
    const calc = () => {
      const W = el.clientWidth, H = el.clientHeight, [vw, vh] = res;
      const s = Math.max(W / vw, H / vh) * zoom.z;
      const w = vw * s, h = vh * s;
      const x = Math.min(0, Math.max(W - w, W / 2 - zoom.fx * w));
      const y = Math.min(0, Math.max(H - h, H / 2 - zoom.fy * h));
      setR({ x, y, w, h });
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [box, res?.[0], res?.[1], zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return r;
}

export default function Inicio() {
  const [movil] = useState(portrait);
  const base = movil ? 'portada-movil' : 'portada';
  const meta = useJson(`/video/${base}.json`);
  const [mode, setMode] = useState(() => (reduced() ? 'still' : 'video')); // video | still | css
  const [open, setOpen] = useState(false);
  const box = useRef();
  const vid = useRef();
  const cover = useCover(box, meta?.resolucion ?? (movil ? [1080, 1920] : [1920, 1080]), movil ? ZOOM.movil : ZOOM.desktop);
  const frame = cover ? { left: cover.x, top: cover.y, width: cover.w, height: cover.h, right: 'auto', bottom: 'auto', objectFit: 'fill' } : undefined;

  useEffect(() => { if (mode === 'still') setOpen(true); }, [mode]);
  useEffect(() => {
    if (mode !== 'video' || !vid.current) return;
    vid.current.play()?.catch(() => setMode('still')); // sin reproducción automática: mostrar la escena final
  }, [mode]);

  if (mode === 'css') return <EscenaCSS />;

  const doors = meta?.puertas ?? [];
  const mid = doors[Math.floor((doors.length - 1) / 2)];
  const hit = mid && cover
    ? { left: cover.x + mid.x * cover.w, top: cover.y + mid.y * cover.h, width: mid.w * cover.w, height: mid.h * cover.h }
    : { left: '50%', top: '50%', width: 0, height: 0 };
  const onTime = (e) => {
    const t = meta?.puertas_abiertas_s;
    if (t != null && e.currentTarget.currentTime >= t - 0.4) setOpen(true);
  };

  return (
    <div ref={box} className={`inicio${open ? ' open' : ''}`}>
      {mode === 'video'
        ? <video ref={vid} className="portada-media" style={frame} src={`/video/${base}.mp4`} muted playsInline autoPlay preload="auto"
            onTimeUpdate={onTime} onEnded={() => setOpen(true)} onError={() => setMode('still')} aria-hidden="true" />
        : <img className="portada-media" style={frame} src={`/img/${base}-final.jpg`} alt="" onError={() => setMode('css')} />}
      <div aria-hidden="true" className="fill portada-shade" />
      <div className="nav-wrap"><Nav active="inicio" look="inmersiva" /></div>
      <Titles />
      <a href="#/problema" className="door-hit" style={hit} tabIndex={open ? 0 : -1} aria-hidden={!open}>
        <EnterPill />
      </a>
    </div>
  );
}

// ---------- Respaldo: la escena original hecha con CSS ----------
const SIDE_DOORS = ['22%', '78%'];

function Leaves() {
  return (
    <>
      <span aria-hidden="true" className="door-pole" />
      <span aria-hidden="true" className="door-seat" />
      <span aria-hidden="true" className="leaf leaf-l"><span /></span>
      <span aria-hidden="true" className="leaf leaf-r"><span /></span>
      <span aria-hidden="true" className="lamp" />
    </>
  );
}

function EscenaCSS() {
  const [phase, setPhase] = useState('away');
  useEffect(() => {
    const t = [setTimeout(() => setPhase('arriving'), 120), setTimeout(() => setPhase('open'), 4300)];
    return () => t.forEach(clearTimeout);
  }, []);

  return (
    <div className={`inicio${phase === 'open' ? ' open' : ''}`}>
      <div className="nav-wrap"><Nav active="inicio" look="inmersiva" /></div>
      <div aria-hidden="true" className="st-wall" />
      <div aria-hidden="true" className="st-light" />
      <div aria-hidden="true" className="st-floor" />
      <div aria-hidden="true" className="st-edge" />
      <div className={`train${phase === 'away' ? '' : ' in'}`}>
        <div aria-hidden="true" className="train-body" />
        <div aria-hidden="true" className="train-win" />
        <div aria-hidden="true" className="train-stripe" />
        <div aria-hidden="true" className="train-base" />
        {SIDE_DOORS.map((left) => <div key={left} aria-hidden="true" className="door" style={{ left }}><Leaves /></div>)}
        <a href="#/problema" className="door" style={{ left: '50%' }}>
          <span className="enter"><EnterPill /></span>
          <Leaves />
        </a>
      </div>
      <Titles />
    </div>
  );
}
