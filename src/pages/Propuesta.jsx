import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Nav from '../Nav.jsx';
import { animate, stagger } from 'animejs';
import { reveal, useAnime } from '../anim.js';
import GoogleIntro from '../GoogleIntro.jsx';
const Mapa3D = lazy(() => import('../Mapa3D.jsx')); // Three.js solo se descarga en esta página

const INTRO_MS = 3400;

// lat/lng: OpenStreetMap (paradas de bus sobre la avenida / edificio de referencia).
const STATIONS = [
  { short: 'UIP', name: 'Universidad Interamericana', desc: 'Sede de la Universidad Interamericana de Panamá, sobre la Vía Ricardo J. Alfaro.', today: '≈ 0.9 km de la Est. Pueblo Nuevo', lat: 9.03005, lng: -79.51687 },
  { short: 'Condado del Rey', name: 'Condado del Rey', desc: 'Zona residencial y comercial con servicios de uso diario.', today: '≈ 1.7 km de la Est. Pueblo Nuevo', lat: 9.0244, lng: -79.5246 },
  { short: 'UTP', name: 'Universidad Tecnológica', desc: 'Campus de la Universidad Tecnológica de Panamá junto a la Ricardo J. Alfaro.', today: '≈ 1.9 km de la Est. 12 de Octubre', lat: 9.0199, lng: -79.5318 },
  { short: 'El Dorado', name: 'El Dorado', desc: 'Centro Comercial El Dorado, polo comercial y de empleo.', today: '≈ 1.8 km de la Est. El Ingenio', lat: 9.0097, lng: -79.5343 },
  { short: 'Plaza Edison', name: 'Plaza Edison', desc: 'Oficinas y servicios en Bethania que atraen trabajadores cada día.', today: '≈ 1.3 km de la Est. Vía Argentina', lat: 8.9944, lng: -79.5326 },
];

const CHAPTERS = [
  { label: 'Frontal', img: '/img/recorrido-frontal.jpg', alt: 'Vista previa: el tren llega de frente', note: 'Frontal · el tren llega a ' },
  { label: 'Paso aéreo', img: '/img/recorrido-paso-aereo.jpg', alt: 'Vista previa: el tren sobre el viaducto', note: 'Paso aéreo · llegada a ' },
  { label: 'Llegada', img: '/img/recorrido-llegada.jpg', alt: 'Vista previa: andén con el tren detenido', note: 'Llegada · pasajeros bajan en ' },
  { label: 'Vista 360°', img: '/img/recorrido-360.jpg', alt: 'Vista previa 360°: andén de la estación', note: '360° · andén de ' },
];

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

export default function Propuesta({ playIntro = true }) {
  const [stage, setStage] = useState(playIntro ? 'intro' : 'map');
  const [sel, setSel] = useState(null);
  const [chap, setChap] = useState(0);
  const [q, setQ] = useState('');
  const [g3d, setG3d] = useState(!!import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const [handoff, setHandoff] = useState(false); // Google se desvanece sobre el mapa 3D
  const timer = useRef();
  const overlay = useRef();
  const panel = useRef();

  const startIntro = (css = !g3d) => {
    clearTimeout(timer.current);
    if (css) timer.current = setTimeout(() => setStage('relief'), INTRO_MS);
  };
  useEffect(() => {
    if (stage === 'intro') startIntro();
    return () => clearTimeout(timer.current);
  }, []);

  useAnime(overlay, reveal, [stage === 'map', sel === null]);
  useAnime(panel, (el) => animate(el.children, { opacity: [0, 1], x: [24, 0], duration: 600, delay: stagger(45), ease: 'outExpo' }), [sel]);

  const pick = (i) => { setSel(i); setChap(0); setQ(''); };
  const has = sel !== null;
  const cur = STATIONS[sel ?? 0];
  const pc = CHAPTERS[chap];
  const nq = norm(q);
  const results = nq ? DESTS.filter((d) => norm(d.name).includes(nq)) : [];

  return (
    <div className="page">
      <Suspense fallback={null}>
        <Mapa3D stations={STATIONS} active={stage !== 'intro'} tour={stage === 'relief'} focus={sel} onTourEnd={() => setStage('map')}
          renderStation={(s, i) => (
            <button type="button" className="station" onClick={() => pick(i)}
              aria-label={`Estación ${i + 1}: ${s.name}`} aria-pressed={i === sel}>
              <span className="ring" aria-hidden="true" style={{ animationDelay: `${-i * 0.4}s` }} />
              <span className={i === sel ? 'dot dot-on' : 'dot'}>{i + 1}</span>
              {!has && <span className="station-label">{s.short}</span>}
            </button>
          )} />
      </Suspense>

      {stage === 'map' && (
        <div ref={overlay} className="fadein fill overlay">
          {!has && (
            <>
              <header className="hero">
                <span className="eyebrow">LA PROPUESTA</span>
                <h1>Cinco estaciones nuevas sobre la Ricardo J. Alfaro</h1>
                <p>Toca una estación para acercarte, ver sus datos y recorrerla.</p>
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
                <button type="button" className="pill" onClick={() => { setStage('intro'); setSel(null); startIntro(); }}>
                  <Icon size={14} sw={2} d={['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5']} />Ver intro de nuevo
                </button>
              </div>
            </>
          )}

          {has && (
            <>
              <button type="button" className="back" onClick={() => setSel(null)}>
                <Icon d="M19 12H5M11 6l-6 6 6 6" />Volver al mapa
              </button>
              <aside ref={panel} className="panel slidein" aria-live="polite">
                <div className="panel-top">
                  <span className="panel-count">ESTACIÓN <span className="tnum">{sel + 1}</span> DE 5</span>
                  <span className="panel-btns">
                    <button type="button" aria-label="Estación anterior" onClick={() => { setSel((sel + 4) % 5); setChap(0); }}><Icon d="M15 6l-6 6 6 6" /></button>
                    <button type="button" aria-label="Estación siguiente" onClick={() => { setSel((sel + 1) % 5); setChap(0); }}><Icon d="M9 6l6 6-6 6" /></button>
                    <button type="button" aria-label="Cerrar" onClick={() => setSel(null)}><Icon d="M6 6l12 12M18 6L6 18" /></button>
                  </span>
                </div>
                <h2>{cur.name}</h2>
                <p className="panel-desc">{cur.desc}</p>
                <dl>
                  <dt>Hoy</dt><dd>{cur.today}</dd>
                  <dt>Tipo</dt><dd className="tbd">[ELEVADA / SUBTERRÁNEA]</dd>
                  <dt>Accesos</dt><dd className="tbd">[POR DEFINIR]</dd>
                </dl>
                <div className="divider" />
                <h3>Recorrido por la estación</h3>
                <div className="poster">
                  <img src={pc.img} alt={pc.alt} />
                  <div aria-hidden="true" className="fill poster-shade" />
                  {chap === 3
                    ? <span className="center-chip">360° · Arrastra para mirar</span>
                    : <button type="button" aria-label="Reproducir recorrido" className="play"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg></button>}
                  <span className="poster-label">{pc.note + cur.short}</span>
                </div>
                <div role="tablist" aria-label="Tomas del recorrido" className="chapters">
                  {CHAPTERS.map((c, i) => (
                    <button key={c.label} type="button" role="tab" aria-selected={i === chap} onClick={() => setChap(i)}>{c.label}</button>
                  ))}
                </div>
                <span className="footnote">Vistas previas de los renders · nombres de estación provisionales</span>
              </aside>
            </>
          )}
        </div>
      )}

      {(stage === 'intro' || handoff) && g3d && (
        <GoogleIntro stations={STATIONS} leaving={stage !== 'intro'} onDone={() => { setStage('relief'); setHandoff(true); setTimeout(() => setHandoff(false), 900); }} onFail={() => { setG3d(false); startIntro(true); }} />
      )}

      {stage === 'intro' && !g3d && (
        <div className="intro">
          <div className="world">
            <img src="/world.svg" alt="Mapa del mundo acercándose a Panamá" />
          </div>
          <span className="pin" aria-hidden="true" />
          <div className="captions">
            <span className="cap1">Panamá</span>
            <span className="cap2">Ciudad de Panamá · Vía Ricardo J. Alfaro</span>
          </div>
        </div>
      )}

      {stage !== 'map' && (
        <button type="button" className="skip" onClick={() => { clearTimeout(timer.current); setStage('map'); }}>Saltar intro</button>
      )}

      <div className="nav-wrap"><Nav active="propuesta" look="inmersiva" /></div>
    </div>
  );
}
