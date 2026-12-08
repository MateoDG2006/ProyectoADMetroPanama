import { lazy, Suspense, useRef, useState } from 'react';
import Nav from '../Nav.jsx';
import { reveal, useAnime } from '../anim.js';
import GoogleIntro from '../GoogleIntro.jsx';
const Mapa3D = lazy(() => import('../Mapa3D.jsx')); // Three.js solo se descarga en esta página

// lat/lng: OpenStreetMap (paradas de bus sobre la avenida / edificio de referencia).
// shortcut: el video es public/video/<slug>.mp4; si el archivo no está, el reproductor lo dice.
const STATIONS = [
  { short: 'UIP', name: 'Universidad Interamericana', desc: 'Sede de la Universidad Interamericana de Panamá, sobre la Vía Ricardo J. Alfaro.', today: '≈ 0.9 km de la Est. Pueblo Nuevo', lat: 9.03005, lng: -79.51687, video: '/video/uip.mp4' },
  { short: 'Condado del Rey', name: 'Condado del Rey', desc: 'Zona residencial y comercial con servicios de uso diario.', today: '≈ 1.7 km de la Est. Pueblo Nuevo', lat: 9.0244, lng: -79.5246, video: '/video/condado.mp4' },
  { short: 'UTP', name: 'Universidad Tecnológica', desc: 'Campus de la Universidad Tecnológica de Panamá junto a la Ricardo J. Alfaro.', today: '≈ 1.9 km de la Est. 12 de Octubre', lat: 9.0199, lng: -79.5318, video: '/video/utp.mp4' },
  { short: 'El Dorado', name: 'El Dorado', desc: 'Centro Comercial El Dorado, polo comercial y de empleo.', today: '≈ 1.8 km de la Est. El Ingenio', lat: 9.0097, lng: -79.5343, video: '/video/dorado.mp4' },
  { short: 'Plaza Edison', name: 'Plaza Edison', desc: 'Oficinas y servicios en Bethania que atraen trabajadores cada día.', today: '≈ 1.3 km de la Est. Vía Argentina', lat: 8.9944, lng: -79.5326, video: '/video/edison.mp4' },
];

// Las tres tomas que no son la 360. Entrar abre la 360; estos puntos saltan entre sí.
const SPOTS = [
  { id: 'frontal', label: 'Frontal', img: '/img/recorrido-frontal.jpg', alt: 'Vista frontal: el tren llega a la estación' },
  { id: 'aereo', label: 'Paso aéreo', img: '/img/recorrido-paso-aereo.jpg', alt: 'Vista del paso aéreo: el tren sobre el viaducto' },
  { id: 'llegada', label: 'Llegada', img: '/img/recorrido-llegada.jpg', alt: 'Vista de llegada: andén con el tren detenido' },
];
const PANO = { id: '360', label: 'Vista 360°', img: '/img/recorrido-360.jpg', alt: 'Vista 360° del andén' };

function Look({ src, alt }) {
  const drag = useRef(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hint, setHint] = useState(true);
  const down = (e) => {
    setHint(false);
    drag.current = { px: pan.x, py: pan.y, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    setPan({
      x: Math.max(-80, Math.min(80, d.px + (e.clientX - d.x) * 0.45)),
      y: Math.max(-40, Math.min(40, d.py + (e.clientY - d.y) * 0.45)),
    });
  };
  return (
    <div className="look" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <img src={src} alt={alt} style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }} draggable="false" />
      {hint && <span className="look-hint">Arrastra para mirar</span>}
    </div>
  );
}

const DESTS = [
  { name: 'Universidad Tecnológica de Panamá', st: 2 },
  { name: 'Universidad Interamericana de Panamá', st: 0 },
  { name: 'Centro Comercial El Dorado', st: 3 },
  { name: 'Plaza Edison', st: 4 },
  { name: 'Condado del Rey', st: 1 },
];

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const Icon = ({ d, size = 16, sw = 2.2 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    {[].concat(d).map((p) => <path key={p} d={p} />)}
  </svg>
);

const G3D = !!import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

export default function Propuesta({ playIntro = true }) {
  const [stage, setStage] = useState(!playIntro ? 'map' : G3D ? 'intro' : 'relief');
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState(null); // null | '360' | id de SPOTS
  const [playing, setPlaying] = useState(false);
  const [vidErr, setVidErr] = useState(false);
  const [q, setQ] = useState('');
  const [handoff, setHandoff] = useState(false); // Google se desvanece sobre el mapa 3D
  const overlay = useRef();

  useAnime(overlay, reveal, [stage === 'map', sel === null]);

  const open = (m) => { setMode(m); setPlaying(false); setVidErr(false); };
  const pick = (i) => { setSel(i); open(null); setQ(''); };
  const step = (dir) => pick((sel + dir + STATIONS.length) % STATIONS.length);
  const has = sel !== null;
  const cur = STATIONS[sel ?? 0];
  const frame = mode === '360' ? PANO : SPOTS.find((s) => s.id === mode);
  const others = mode === '360' ? SPOTS : [PANO, ...SPOTS.filter((s) => s.id !== mode)];
  const nq = norm(q);
  const results = nq ? DESTS.filter((d) => norm(d.name).includes(nq)) : [];

  return (
    <div className="page">
      <Suspense fallback={null}>
        <Mapa3D stations={STATIONS} active={stage !== 'intro'} tour={stage === 'relief'} focus={sel} onTourEnd={() => setStage('map')}
          renderStation={(s, i) => (
            <>
              {i === sel && !mode && (
                <button type="button" className="enter-pill station-enter" onClick={() => open('360')}>
                  Entrar
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              )}
              <button type="button" className="station" onClick={() => pick(i)}
                aria-label={`Estación ${i + 1}: ${s.name}`} aria-pressed={i === sel}>
                <span className="ring" aria-hidden="true" style={{ animationDelay: `${-i * 0.4}s` }} />
                <span className={i === sel ? 'dot dot-on' : 'dot'}>{i + 1}</span>
                {!has && <span className="station-label">{s.short}</span>}
              </button>
            </>
          )} />
      </Suspense>

      {stage === 'map' && (
        <div ref={overlay} className="fadein fill overlay">
          {!has && (
            <>
              <header className="hero">
                <span className="eyebrow">LA PROPUESTA</span>
                <h1>Cinco estaciones nuevas sobre la Ricardo J. Alfaro</h1>
                <p>Toca una estación para acercarte y recorrerla.</p>
              </header>

              <div className="search">
                <label htmlFor="dest" className="eyebrow">¿A DÓNDE VAS?</label>
                <div className="search-field">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A9B8CE" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                  <input id="dest" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Universidad, comercio, oficina…" autoComplete="off" />
                </div>
                {nq && (
                  <ul role="listbox" aria-label="Destinos" className="results">
                    {results.map((d) => (
                      <li key={d.name}>
                        <button type="button" role="option" onClick={() => pick(d.st)}>
                          {d.name}<span>Bájate en Estación {STATIONS[d.st].short}</span>
                        </button>
                      </li>
                    ))}
                    {results.length === 0 && <li className="empty">Aún no tenemos ese lugar.</li>}
                  </ul>
                )}
              </div>

              <div className="legend">
                <span><i className="sw-l1" aria-hidden="true" />Línea 1</span>
                <span><i className="sw-corr" aria-hidden="true" />Corredor propuesto</span>
                <span><i className="sw-st" aria-hidden="true" />Estación propuesta</span>
                <button type="button" className="pill" onClick={() => { setSel(null); setStage(G3D ? 'intro' : 'relief'); }}>
                  <Icon size={14} sw={2} d={['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5']} />Ver intro de nuevo
                </button>
              </div>
            </>
          )}

          {has && !mode && (
            <>
              <button type="button" className="back" onClick={() => pick(null)}>
                <Icon d="M19 12H5M11 6l-6 6 6 6" />Volver al mapa
              </button>
              <div className="st-dock fadein" key={cur.short}>
                <h2>{cur.name}</h2>
                <div className="st-nav">
                  <button type="button" aria-label="Estación anterior" onClick={() => step(-1)}><Icon size={22} d="M15 6l-6 6 6 6" /></button>
                  <span className="st-count">ESTACIÓN <span className="tnum">{sel + 1}</span> DE {STATIONS.length}</span>
                  <button type="button" aria-label="Estación siguiente" onClick={() => step(1)}><Icon size={22} d="M9 6l6 6-6 6" /></button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {stage === 'map' && mode && frame && (
        <div className="station-view fadein">
          {mode === '360'
            ? <Look key={cur.short} src={PANO.img} alt={`${PANO.alt}: ${cur.name}`} />
            : <img className="view-still" src={frame.img} alt={`${frame.alt}: ${cur.name}`} />}
          <button type="button" className="back" onClick={() => open(null)}>
            <Icon d="M19 12H5M11 6l-6 6 6 6" />Volver
          </button>
          {mode === '360' && !playing && (
            <button type="button" className="vid-side" onClick={() => { setVidErr(false); setPlaying(true); }}>
              <span className="play-orb" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg></span>
              Video
            </button>
          )}
          <div className="view-bar">
            <div className="view-points" role="group" aria-label="Otras vistas">
              {others.map((s) => (
                <button key={s.id} type="button" className="spot-btn" onClick={() => open(s.id)}>
                  <span className="spot-dot" />
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {playing && (
            <div className="vid-stage" role="dialog" aria-label={`Video de ${cur.name}`}>
              {vidErr
                ? <p>El video de {cur.name} todavía no está disponible.</p>
                : <video key={cur.video} src={cur.video} controls autoPlay playsInline onError={() => setVidErr(true)} />}
              <button type="button" className="vid-close" aria-label="Cerrar video" onClick={() => setPlaying(false)}><Icon d="M6 6l12 12M18 6L6 18" /></button>
            </div>
          )}
        </div>
      )}

      {(stage === 'intro' || handoff) && G3D && (
        <GoogleIntro stations={STATIONS} leaving={stage !== 'intro'} onDone={() => { setStage('relief'); setHandoff(true); setTimeout(() => setHandoff(false), 900); }} onFail={() => setStage('relief')} />
      )}

      {stage !== 'map' && (
        <button type="button" className="skip" onClick={() => setStage('map')}>Saltar intro</button>
      )}

      <div className="nav-wrap"><Nav active="propuesta" look="inmersiva" /></div>
    </div>
  );
}
