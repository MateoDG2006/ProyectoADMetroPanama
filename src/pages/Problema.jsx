import Nav from '../Nav.jsx';
import Footer from '../Footer.jsx';

const Bus = ({ className }) => (
  <span className={`timeline-icon ${className}`}>
    <svg width="30" height="30" viewBox="0 0 24 24" fill="#2B2010" stroke="#F5A524" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="13" rx="3" /><path d="M3 10h18" fill="none" /><path d="M7 17v2.5M17 17v2.5" fill="none" /><circle cx="7.5" cy="14" r="0.8" fill="#F5A524" /><circle cx="16.5" cy="14" r="0.8" fill="#F5A524" /></svg>
  </span>
);

const STATS = [
  { tag: 'DISTANCIA', value: 'hasta 1.9 km', text: 'a pie hasta el Metro para estudiar o trabajar en la zona' },
  { tag: 'COBERTURA', value: '0 de 5', text: 'zonas de estudio y empleo con estación' },
];

export default function Problema() {
  return (
    <>
    <div className="problema">
      <img src="/img/estaciones/aire-libre/paso-aereo.jpg" alt="" className="problema-bg" style={{ objectPosition: '60% 30%' }} />
      <div aria-hidden="true" className="fill problema-shade" />
      <div className="nav-wrap"><Nav active="problema" look="inmersiva" /></div>
      <main className="problema-main">
        <div className="problema-top">
          <section className="problema-title">
            <h1>La Vía Ricardo J. Alfaro todavía <span>NO TIENE METRO</span></h1>
            <span className="caption-chip">Render 3D del equipo: el tren sobre el viaducto</span>
          </section>
          <div className="mosaic">
            <article className="stat stat-big">
              <span className="stat-tag">DEMANDA</span>
              <span className="stat-value"><span>+7.3 M</span></span>
              <span className="stat-text">pasajeros más en MiBus de enero a mayo de 2026</span>
            </article>
            {STATS.map((s) => (
              <article key={s.tag} className="stat">
                <span className="stat-tag">{s.tag}</span>
                <span className="stat-value"><span>{s.value}</span></span>
                <span className="stat-text">{s.text}</span>
              </article>
            ))}
          </div>
        </div>

        <article className="timeline">
          <h2>Un día cualquiera</h2>
          <ol>
            <li className="timeline-end">
              <span className="time accent">4:30 <small>a.m.</small></span>
              <span className="timeline-note">Se levanta para alcanzar el bus.</span>
            </li>
            <li className="timeline-mid">
              <span className="sr-only">Camina, toma un bus, vuelve a caminar y toma otro bus.</span>
              <div aria-hidden="true" className="timeline-track">
                <span className="track-dots" />
                <span className="track-stop" style={{ left: '22%' }} />
                <span className="track-stop" style={{ left: '64%' }} />
                <Bus className="bus1" />
                <Bus className="bus2" />
                <span className="timeline-icon walker"><span className="bob">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F2F5FA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13" cy="4" r="1.8" /><path d="M9 21l2.5-6.5L14 17v4M7.5 12l2.5-3.5 3 1 2.5 3" /><path d="M11.5 14.5l1-5" /></svg>
                </span></span>
              </div>
              <span className="duration-chip">2 h 30 min antes de empezar a trabajar</span>
            </li>
            <li className="timeline-end right">
              <span className="time">7:00 <small>a.m.</small></span>
              <span className="timeline-note">Entra a trabajar en El Dorado.</span>
            </li>
          </ol>
        </article>

        <div className="problema-cta">
          <a href="#/propuesta" className="btn btn-primary">Ver la propuesta
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
        </div>
      </main>
    </div>
    <Footer />
    </>
  );
}
