import { useState } from 'react';
import Nav from '../Nav.jsx';

const ZONES = [
  { short: 'UIP', name: 'Universidad Interamericana', desc: 'Sede de la UIP sobre la Vía Ricardo J. Alfaro. Hoy, a ≈ 0.9 km de la Est. Pueblo Nuevo.', left: '22%', top: '34%' },
  { short: 'Condado del Rey', name: 'Condado del Rey', desc: 'Zona residencial y comercial. Hoy, a ≈ 1.7 km de la Est. Pueblo Nuevo.', left: '36%', top: '44%' },
  { short: 'UTP', name: 'Universidad Tecnológica', desc: 'Campus de la UTP junto a la Ricardo J. Alfaro. Hoy, a ≈ 1.9 km de la Est. 12 de Octubre.', left: '51%', top: '53%' },
  { short: 'El Dorado', name: 'El Dorado', desc: 'Polo comercial y de empleo. Hoy, a ≈ 1.8 km de la Est. El Ingenio.', left: '66%', top: '63%' },
  { short: 'Plaza Edison', name: 'Plaza Edison', desc: 'Oficinas y servicios en Bethania. Hoy, a ≈ 1.3 km de la Est. Vía Argentina.', left: '82%', top: '72%' },
];

const LAYERS = [
  { id: 'l1', label: 'Línea 1', color: '#E5383B' },
  { id: 'corr', label: 'Corredor propuesto', color: '#3FB8FF' },
  { id: 'bld', label: 'Edificios', color: '#A9B8CE' },
  { id: 'lbl', label: 'Etiquetas', color: '#F2F5FA' },
];

// Botones de cámara: sin acción hasta que exista el visor Three.js (la imagen es una vista previa).
const TOOLS = [
  { label: 'Acercar', d: 'M12 5v14M5 12h14' },
  { label: 'Alejar', d: 'M5 12h14' },
  { label: 'Restablecer cámara', d: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'] },
  { label: 'Pantalla completa', d: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5' },
];

export default function Maqueta() {
  const [hot, setHot] = useState(2);
  const [layers, setLayers] = useState({ l1: true, corr: true, bld: true, lbl: true });
  const cur = ZONES[hot];

  return (
    <div className="maqueta">
      <Nav active="propuesta" />
      <main className="maqueta-main">
        <header className="maqueta-head">
          <div className="section-head">
            <div className="kicker"><span aria-hidden="true" />03 · MAQUETA INTERACTIVA</div>
            <h1>Recorre el corredor a escala y entra a cada zona</h1>
          </div>
          <div role="tablist" aria-label="Vista" className="seg">
            <a href="#/propuesta" role="tab" aria-selected="false">Mapa del corredor</a>
            <a href="#/maqueta" role="tab" aria-selected="true">Maqueta 3D</a>
          </div>
        </header>

        <section aria-label="Visor de la maqueta 3D" className="viewer">
          <img src="/img/maqueta.jpg" alt="Vista previa de la maqueta: viaducto del Metro atravesando la ciudad" />
          <div aria-hidden="true" className="fill viewer-vignette" />

          {ZONES.map((z, i) => (
            <button key={z.short} type="button" className="hotspot" onClick={() => setHot(i)}
              aria-label={`Zona ${i + 1}: ${z.name}`} aria-pressed={i === hot}
              style={{ left: z.left, top: z.top }}>
              <span className="ring" aria-hidden="true" />
              <span className={i === hot ? 'hs-dot hs-on' : 'hs-dot'}>{i + 1}</span>
              {layers.lbl && <span className="hs-label">{z.short}</span>}
            </button>
          ))}

          <div className="layers">
            <span className="layers-title">CAPAS</span>
            {LAYERS.map((l) => (
              <button key={l.id} type="button" aria-pressed={layers[l.id]}
                onClick={() => setLayers({ ...layers, [l.id]: !layers[l.id] })}>
                <span className="layer-name"><span aria-hidden="true" style={{ background: l.color }} />{l.label}</span>
                <span aria-hidden="true" className="switch"><span /></span>
              </button>
            ))}
          </div>

          <div className="tools">
            {TOOLS.map((t) => (
              <button key={t.label} type="button" aria-label={t.label}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  {[].concat(t.d).map((p) => <path key={p} d={p} />)}
                </svg>
              </button>
            ))}
          </div>

          <div aria-live="polite" className="zone-card">
            <span className="zone-count">ZONA {hot + 1} DE 5</span>
            <h2>{cur.name}</h2>
            <p>{cur.desc}</p>
            <div className="zone-ctas">
              <a href="#/propuesta" className="btn btn-primary btn-sm">Entrar a la zona
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </a>
              <a href="#/propuesta" className="btn btn-outline btn-sm">Ver recorrido</a>
            </div>
          </div>

          <div className="hint">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v5" /><path d="M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 3 1.7V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L5 15a2 2 0 0 1 3-2.5L9 14" /></svg>
            Arrastra para girar · pellizca para acercar · toca una zona
          </div>
        </section>
      </main>
    </div>
  );
}
