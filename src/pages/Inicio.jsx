import { useEffect, useState } from 'react';
import Nav from '../Nav.jsx';

// Intro: el tren llega a la estación, abre puertas y la puerta central lleva al problema; desde ahí se sigue a la propuesta.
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

export default function Inicio() {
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

      <div className="st-title">
        <h1>Extensión Línea 1</h1>
        <p>Vía Ricardo J. Alfaro</p>
      </div>

      <div aria-hidden="true" className="st-floor" />
      <div aria-hidden="true" className="st-edge" />

      <div className={`train${phase === 'away' ? '' : ' in'}`}>
        <div aria-hidden="true" className="train-body" />
        <div aria-hidden="true" className="train-win" />
        <div aria-hidden="true" className="train-stripe" />
        <div aria-hidden="true" className="train-base" />
        {SIDE_DOORS.map((left) => <div key={left} aria-hidden="true" className="door" style={{ left }}><Leaves /></div>)}
        <a href="#/problema" className="door" style={{ left: '50%' }}>
          <span className="enter">
            <span className="enter-pill">Explorar la propuesta
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </span>
          <Leaves />
        </a>
      </div>

      <div className="st-title st-bottom">
        <p><span className="hl">Cinco estaciones nuevas</span> entre San Miguelito e Iglesia del Carmen para las universidades, comercios y barrios que hoy <span className="hl">no tienen Metro</span>.</p>
      </div>
    </div>
  );
}
