import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Nav from '../Nav.jsx';
import { reveal, useAnime } from '../anim.js';
import GoogleIntro from '../GoogleIntro.jsx';
import { useJson, usePanos } from '../assets.js';
import MediaSwap, { FadeImg, useLeaving } from '../MediaSwap.jsx';
const Mapa3D = lazy(() => import('../Mapa3D.jsx')); // Three.js solo se descarga en esta página
const Pano360 = lazy(() => import('../Pano360.jsx'));
const Modelo3D = lazy(() => import('../Modelo3D.jsx'));

// Tipo de estación de cada parada: decide qué renders usa (tours 360, vistas y video).
// 'aire-libre' = Estación tierra (elevada); 'subterranea' = estación subterránea.
// shortcut: reparto provisional (elevadas en el tramo norte, subterráneas al acercarse a Iglesia del Carmen,
// que es subterránea). Cambiar aquí cuando el equipo lo confirme.
const TIPO = { UIP: 'aire-libre', 'Condado del Rey': 'aire-libre', UTP: 'aire-libre', 'El Dorado': 'subterranea', 'Plaza Edison': 'subterranea' };
const TIPO_LABEL = { 'aire-libre': 'Estación elevada', subterranea: 'Estación subterránea' };
// Videos renderizados por el equipo (public/video/). Uno por tipo de estación y uno por terminal.
const VIDEOS = { 'aire-libre': '/video/aire-libre.mp4', subterranea: '/video/subterranea.mp4' };
// Maquetas 3D por tipo (public/model/, exportadas con Web/scripts/modelo3d.py).
const MODELS = { 'aire-libre': '/model/aire-libre.json', subterranea: '/model/subterranea.json' };
// Imágenes extra de la galería, además de las vistas de cada tipo.
const EXTRA = {
  'aire-libre': [{ id: 'atardecer', label: 'Al atardecer', img: '/img/render/beneficios.jpg', alt: 'La estación elevada al atardecer' }],
  subterranea: [],
};
const INTERIOR_IMG = { id: 'interior', label: 'Interior del tren', img: '/img/render/interior.jpg', alt: 'Pasillo del interior del tren' };

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// lat/lng: OpenStreetMap (paradas de bus sobre la avenida / edificio de referencia).
const STATIONS = [
  { short: 'UIP', name: 'Universidad Interamericana', desc: 'Sede de la Universidad Interamericana de Panamá, sobre la Vía Ricardo J. Alfaro.', today: '≈ 0.9 km de la Est. Pueblo Nuevo', lat: 9.03005, lng: -79.51687 },
  { short: 'Condado del Rey', name: 'Condado del Rey', desc: 'Zona residencial y comercial con servicios de uso diario.', today: '≈ 1.7 km de la Est. Pueblo Nuevo', lat: 9.0244, lng: -79.5246 },
  { short: 'UTP', name: 'Universidad Tecnológica', desc: 'Campus de la Universidad Tecnológica de Panamá junto a la Ricardo J. Alfaro.', today: '≈ 1.9 km de la Est. 12 de Octubre', lat: 9.0199, lng: -79.5318 },
  { short: 'El Dorado', name: 'El Dorado', desc: 'Centro Comercial El Dorado, polo comercial y de empleo.', today: '≈ 1.8 km de la Est. El Ingenio', lat: 9.0097, lng: -79.5343 },
  { short: 'Plaza Edison', name: 'Plaza Edison', desc: 'Oficinas y servicios en Bethania que atraen trabajadores cada día.', today: '≈ 1.3 km de la Est. Vía Argentina', lat: 8.9944, lng: -79.5326 },
].map((s) => ({ ...s, tipo: TIPO[s.short], slug: slug(s.short) }));

// Estaciones existentes de la Línea 1 donde se conecta el corredor (marcadas en el mapa).
const TERMINALS = {
  'San Miguelito': { slug: 'san-miguelito', group: 'san-miguelito', still: '/img/render/san-miguelito.jpg', video: '/video/san-miguelito.mp4', kind: 'Transbordo Línea 1 · Línea 2' },
  'Iglesia del Carmen': { slug: 'iglesia-del-carmen', group: 'iglesia-del-carmen', still: '/img/render/iglesia-del-carmen.jpg', video: '/video/iglesia-del-carmen.mp4', kind: 'Conexión con la Línea 1' },
};

const DESTS = [
  { name: 'Universidad Tecnológica de Panamá', st: 2 },
  { name: 'Universidad Interamericana de Panamá', st: 0 },
  { name: 'Centro Comercial El Dorado', st: 3 },
  { name: 'Plaza Edison', st: 4 },
  { name: 'Condado del Rey', st: 1 },
];

const short = (label) => label.split(' · ')[0];
// Nombre corto para la barra, salvo que dos puntos queden iguales (p. ej. "Andén" y "Andén · extremo este").
const barLabel = (p, all) => (all.filter((o) => short(o.label) === short(p.label)).length > 1 ? p.label.replace(' · ', ' ') : short(p.label));

const Icon = ({ d, size = 16, sw = 2.2 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    {[].concat(d).map((p) => <path key={p} d={p} />)}
  </svg>
);

const G3D = !!import.meta.env.GOOGLE_MAPS_API_KEY;

export default function Propuesta({ playIntro = true, sub = [] }) {
  const [stage, setStage] = useState(!playIntro ? 'map' : G3D ? 'intro' : 'relief');
  const [playing, setPlaying] = useState(false);
  const [vidErr, setVidErr] = useState(false);
  const [q, setQ] = useState('');
  const [gal, setGal] = useState(null); // null | -1 (cuadrícula) | índice de la imagen abierta
  const [galDir, setGalDir] = useState(0); // hacia dónde se movió la galería: -1, 0 (abrir) o 1
  const [handoff, setHandoff] = useState(false); // Google se desvanece sobre el mapa 3D
  const overlay = useRef();
  const vistas = useJson('/img/estaciones/vistas.json');
  const panos = usePanos();

  // Lo que se ve sale de la URL (#/propuesta/mapa/<estación>/<vista>/<punto>): así funcionan Atrás y los enlaces.
  const [slugSel, kind, pid] = sub;
  const idx = STATIONS.findIndex((s) => s.slug === slugSel);
  const sel = idx >= 0 ? idx : null;
  const term = Object.keys(TERMINALS).find((k) => TERMINALS[k].slug === slugSel) ?? null;
  const has = sel !== null;
  const cur = STATIONS[sel ?? 0];
  const place = term
    ? { slug: TERMINALS[term].slug, name: term, sub: TERMINALS[term].kind, group: TERMINALS[term].group, interior: false, video: TERMINALS[term].video, model: null,
        stills: [{ id: 'general', label: 'Vista general', img: TERMINALS[term].still, alt: `Vista general de la estación ${term}` }],
        extra: [INTERIOR_IMG] }
    : has
      ? { slug: cur.slug, name: cur.name, sub: TIPO_LABEL[cur.tipo], group: cur.tipo, interior: true, video: VIDEOS[cur.tipo], model: MODELS[cur.tipo],
          stills: (vistas && vistas[cur.tipo]) || [], extra: [...EXTRA[cur.tipo], INTERIOR_IMG] }
      : null;
  const view = !place ? null
    : kind === 'vista' ? { kind: 'still', id: pid }
      : kind === 'modelo' && place.model ? { kind: 'modelo' }
      : kind === 'interior' ? { kind: 'pano', group: 'interior', id: pid ?? null }
        : kind === '360' || term ? { kind: 'pano', group: place.group, id: pid ?? null } // una terminal abre directo su 360
          : null;

  useAnime(overlay, reveal, [stage === 'map', sel === null]);

  const go = (...parts) => { location.hash = ['/propuesta/mapa', ...parts].map((x, k) => (k ? encodeURIComponent(x) : x)).join('/'); };
  const show = (v) => {
    if (!v) { if (place) go(...(term ? [] : [place.slug])); return; }
    if (v.kind === 'still') go(place.slug, 'vista', v.id);
    else if (v.kind === 'modelo') go(place.slug, 'modelo');
    else if (v.group === 'interior') go(place.slug, 'interior');
    else go(place.slug, '360', ...(v.id ? [v.id] : []));
  };
  const enterPlace = (p) => {
    const g = panos?.[p.group];
    if (g?.points?.length || panos === null) go(p.slug, '360');
    else if (p.stills.length) go(p.slug, 'vista', p.stills[0].id);
    else go(p.slug, '360'); // el visor avisa que aún no está disponible
  };
  const pick = (i) => { setQ(''); if (i == null) go(); else go(STATIONS[i].slug); };
  const step = (dir) => pick((sel + dir + STATIONS.length) % STATIONS.length);
  const openTerminal = (name) => { setQ(''); go(TERMINALS[name].slug); };
  const back = () => show(null);

  useEffect(() => { setPlaying(false); setVidErr(false); setGal(null); }, [slugSel, kind, pid]);
  useEffect(() => {
    if (!view && !has) return undefined;
    const esc = (e) => {
      if (gal !== null && gal >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        galGo(e.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (gal !== null) setGal(gal >= 0 ? -1 : null);
      else if (playing) setPlaying(false);
      else if (view) back();
      else pick(null);
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  });

  const nq = norm(q);
  const results = nq ? DESTS.filter((d) => norm(d.name).includes(nq)) : [];

  // Vista abierta
  const group = view?.kind === 'pano' ? panos?.[view.group] : null;
  const pointId = view?.kind === 'pano' ? (view.id ?? group?.start ?? group?.points?.[0]?.id) : null;
  const point = group?.points?.find((p) => p.id === pointId);
  const still = view?.kind === 'still' ? place?.stills.find((s) => s.id === view.id) : null;
  const viewLabel = point ? point.label : still ? still.label : view?.group === 'interior' ? 'Dentro del tren' : '';
  const tour = place && panos?.[place.group]?.points ? panos[place.group].points : [];
  const isOn = (g, id) => view?.kind === 'pano' && view.group === g && pointId === id;
  // Secuencia de vistas para las flechas anterior / siguiente: recorrido 360, interior y vistas fijas.
  const seq = !place ? [] : [
    ...tour.map((p) => ({ kind: 'pano', group: place.group, id: p.id })),
    ...(place.interior && panos?.interior ? [{ kind: 'pano', group: 'interior', id: panos.interior.start }] : []),
    ...place.stills.map((s) => ({ kind: 'still', id: s.id })),
  ];
  const seqAt = seq.findIndex((v) => (v.kind === 'still' ? view?.kind === 'still' && view.id === v.id
    : view?.kind === 'pano' && view.group === v.group && (v.group === 'interior' || pointId === v.id)));
  const stepView = (d) => { if (seq.length) show(seq[(Math.max(0, seqAt) + d + seq.length) % seq.length]); };
  const gallery = place ? [...place.stills, ...place.extra] : [];
  const galGo = (d) => { setGalDir(d); setGal((gal + d + gallery.length) % gallery.length); };
  const galOpen = (i) => { setGalDir(0); setGal(i); };

  // Transiciones entre medios: cada 360, vista fija o maqueta es una capa (ver MediaSwap.jsx).
  // Los saltos entre puntos 360 los anima el propio visor, por eso todo el recorrido 360 comparte una capa.
  // Entre dos vistas fijas la imagen se desliza hacia el lado de la flecha o del botón elegido.
  const mediaKey = !view ? '' : view.kind === 'pano' ? 'pano' : view.kind === 'modelo' ? 'modelo' : `vista:${view.id}`;
  const prevNav = useRef({ key: mediaKey, at: seqAt });
  let mediaV = 'fade';
  if (view?.kind === 'still' && prevNav.current.key.startsWith('vista:') && prevNav.current.key !== mediaKey && seqAt >= 0 && prevNav.current.at >= 0) {
    let d = seqAt - prevNav.current.at;
    if (Math.abs(d) > seq.length / 2) d = -d; // dar la vuelta al final de la lista
    mediaV = d > 0 ? 'next' : 'prev';
  }
  useEffect(() => { prevNav.current = { key: mediaKey, at: seqAt }; });

  // El video y la galería siguen montados un momento al cerrarse, para animar su salida.
  const [vidOn, vidLeaving] = useLeaving(playing);
  const [galOn, galLeaving] = useLeaving(gal !== null);
  const lastGal = useRef(-1);
  if (gal !== null) lastGal.current = gal;
  const g = gal ?? lastGal.current;

  return (
    <div className="page">
      <Suspense fallback={null}>
        <Mapa3D stations={STATIONS} active={stage !== 'intro'} tour={stage === 'relief'} focus={sel} onTourEnd={() => setStage('map')}
          onTerminal={stage === 'map' && !view ? openTerminal : null}
          renderStation={(s, i) => (
            <>
              <button type="button" className="station" onClick={() => pick(i)}
                aria-label={`Estación ${i + 1}: ${s.name}`} aria-pressed={i === sel}>
                <span className="ring" aria-hidden="true" style={{ animationDelay: `${-i * 0.4}s` }} />
                <span className={i === sel ? 'dot dot-on' : 'dot'}>{i + 1}</span>
                {!has && <span className="station-label">{s.short}</span>}
              </button>
            </>
          )} />
      </Suspense>

      {stage === 'map' && !view && (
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
                <button type="button" className="pill" onClick={() => setStage(G3D ? 'intro' : 'relief')}>
                  <Icon size={14} sw={2} d={['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5']} />Ver intro de nuevo
                </button>
              </div>
            </>
          )}

          {has && (
            <>
              <button type="button" className="back" onClick={() => pick(null)}>
                <Icon d="M19 12H5M11 6l-6 6 6 6" />Volver al mapa
              </button>
              <div className="st-dock fadein" key={cur.short}>
                <span className="eyebrow st-kind">{TIPO_LABEL[cur.tipo].toUpperCase()}</span>
                <h2>{cur.name}</h2>
                <div className="st-info">
                  <p>{cur.desc}</p>
                  <p className="st-today"><span>Metro más cercano hoy</span>{cur.today}</p>
                  <button type="button" className="btn btn-primary st-go" onClick={() => enterPlace(place)}>
                    Recorrer en 360°
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </button>
                </div>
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

      {stage === 'map' && view && place && (
        <div className="station-view fadein">
          <div className="media-host">
          <MediaSwap k={mediaKey} v={mediaV}>
          {view.kind === 'pano'
            ? (panos === null
              ? <span className="pano-msg">Cargando vista 360°…</span>
              : (
                <Suspense fallback={null}>
                  <Pano360 src={point?.img} yaw0={point?.yaw0 ?? 0} label={`${place.name}, ${viewLabel}`}
                    hotspots={point?.hotspots ?? []} onJump={(to) => show({ kind: 'pano', group: view.group, id: to })} />
                </Suspense>
              ))
            : view.kind === 'modelo'
              ? <Suspense fallback={<span className="pano-msg">Cargando maqueta 3D…</span>}><Modelo3D src={place.model} name={place.name} /></Suspense>
              : still && <FadeImg className="view-still" src={still.img} alt={`${still.alt}: ${place.name}`} />}
          </MediaSwap>
          </div>

          <button type="button" className="back" onClick={back}>
            <Icon d="M19 12H5M11 6l-6 6 6 6" />{term ? 'Volver al mapa' : 'Volver'}
          </button>
          <div className="view-title">
            <strong>{place.name}</strong>
            <span>{view.kind === 'modelo' ? 'Maqueta 3D' : viewLabel || place.sub}</span>
          </div>

          {!playing && view.kind !== 'modelo' && (
            <div className="side-actions">
              {place.video && (
                <button type="button" className="vid-side" onClick={() => { setVidErr(false); setPlaying(true); }}>
                  <span className="play-orb" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg></span>
                  Video
                </button>
              )}
              {gallery.length > 0 && (
                <button type="button" className="vid-side" onClick={() => galOpen(-1)}>
                  <span className="play-orb" aria-hidden="true"><Icon size={22} sw={2} d={['M4 5h16v14H4z', 'M4 15l4-4 4 4 3-3 5 5', 'M15.5 9.5h.01']} /></span>
                  Galería
                </button>
              )}
              {place.model && (
                <button type="button" className="vid-side" onClick={() => show({ kind: 'modelo' })}>
                  <span className="play-orb" aria-hidden="true"><Icon size={22} sw={2} d={['M12 2l9 5v10l-9 5-9-5V7z', 'M12 22V12M21 7l-9 5-9-5']} /></span>
                  Modelo 3D
                </button>
              )}
            </div>
          )}

          {view.kind !== 'modelo' && (
          <div className="view-bar">
            {seq.length > 1 && (
              <button type="button" className="view-step" aria-label="Vista anterior" onClick={() => stepView(-1)}><Icon size={22} d="M15 6l-6 6 6 6" /></button>
            )}
            <div className="view-groups">
              {(tour.length > 0 || (place.interior && panos?.interior)) && (
                <div className="view-group" role="group" aria-label="Recorrido 360°">
                  <span className="eyebrow">RECORRIDO 360°</span>
                  <div className="view-points">
                    {tour.map((p) => (
                      <button key={p.id} type="button" className="spot-btn" aria-pressed={isOn(place.group, p.id)} onClick={() => show({ kind: 'pano', group: place.group, id: p.id })}>
                        <span className="spot-dot" />{barLabel(p, tour)}
                      </button>
                    ))}
                    {place.interior && panos?.interior && (
                      <button type="button" className="spot-btn" aria-pressed={view.kind === 'pano' && view.group === 'interior'} onClick={() => show({ kind: 'pano', group: 'interior', id: panos.interior.start })}>
                        <span className="spot-dot" />Dentro del tren
                      </button>
                    )}
                  </div>
                </div>
              )}
              {place.stills.length > 0 && (
                <>
                  <span className="view-sep" aria-hidden="true" />
                  <div className="view-group" role="group" aria-label="Vistas">
                    <span className="eyebrow">VISTAS</span>
                    <div className="view-points">
                      {place.stills.map((s) => (
                        <button key={s.id} type="button" className="spot-btn" aria-pressed={view.kind === 'still' && view.id === s.id} onClick={() => show({ kind: 'still', id: s.id })}>
                          <span className="spot-dot spot-sq" />{s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            {seq.length > 1 && (
              <button type="button" className="view-step" aria-label="Vista siguiente" onClick={() => stepView(1)}><Icon size={22} d="M9 6l6 6-6 6" /></button>
            )}
          </div>
          )}

          {galOn && gallery.length > 0 && (
            <div className={`gallery${galLeaving ? ' leaving' : ''}`} role="dialog" aria-label={`Galería de ${place.name}`}>
              {g === -1 || !gallery[g] ? (
                <div className="gallery-grid">
                  {gallery.map((it, i) => (
                    <button key={it.id} type="button" className="gallery-thumb" style={{ '--i': i }} onClick={() => galOpen(i)}>
                      <img src={it.img} alt={it.alt} loading="lazy" />
                      <span>{it.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <figure className="gallery-big">
                  <div className="gallery-stage">
                    <MediaSwap k={gallery[g].id} v={galDir > 0 ? 'next' : galDir < 0 ? 'prev' : 'fade'}>
                      <FadeImg src={gallery[g].img} alt={gallery[g].alt} />
                    </MediaSwap>
                  </div>
                  <figcaption key={gallery[g].id} className="fadein">{gallery[g].label} <span className="tnum">{g + 1} / {gallery.length}</span></figcaption>
                  <button type="button" className="gallery-nav prev" aria-label="Imagen anterior" onClick={() => galGo(-1)}><Icon size={26} d="M15 6l-6 6 6 6" /></button>
                  <button type="button" className="gallery-nav next" aria-label="Imagen siguiente" onClick={() => galGo(1)}><Icon size={26} d="M9 6l6 6-6 6" /></button>
                  <button type="button" className="pill gallery-all" onClick={() => setGal(-1)}>Ver todas</button>
                </figure>
              )}
              <button type="button" className="vid-close" aria-label="Cerrar galería" onClick={() => setGal(null)}><Icon d="M6 6l12 12M18 6L6 18" /></button>
            </div>
          )}

          {vidOn && (
            <div className={`vid-stage${vidLeaving ? ' leaving' : ''}`} role="dialog" aria-label={`Video de ${place.name}`}>
              {vidErr
                ? <p>El video de {place.name} todavía no está disponible.</p>
                : <video key={place.video} src={place.video} controls autoPlay playsInline onError={() => setVidErr(true)} />}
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
