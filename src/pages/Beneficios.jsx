import Nav from '../Nav.jsx';

const BENEFITS = [
  { title: 'Capacidad', text: 'Hasta 15,000 pasajeros por hora y sentido en la Línea 1 (diseño).', icon: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 2 6 5.5" /></> },
  { title: 'Conectividad', text: 'Transbordo L1–L2 en San Miguelito y ramal al aeropuerto.', icon: <><circle cx="5" cy="6" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="M7.5 6H14a4 4 0 0 1 0 8h-4a4 4 0 0 0 0 8" /></> },
  { title: 'Accesibilidad', text: 'Un mismo sistema para estudiantes, trabajadores y adultos mayores.', icon: <><circle cx="12" cy="4.5" r="2" /><path d="M5 8.5h14M12 8.5V14M12 14l-4 7M12 14l4 7" /></> },
  { title: 'Ahorro de tiempo', text: 'Viajes predecibles: velocidad comercial de 35 km/h, sin semáforos.', icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></> },
  { title: 'Desarrollo sostenible', text: 'Trenes eléctricos como alternativa al automóvil.', icon: <><path d="M5 21c0-9 5-15 15-17-1 10-6 15-13 15" /><path d="M5 21l7-7" /></> },
];

export default function Beneficios() {
  return (
    <div className="beneficios">
      <Nav active="beneficios" />
      <section className="ben-hero">
        <img src="/img/beneficios.jpg" alt="Render 3D: el Metro cruza la ciudad al atardecer" />
        <div aria-hidden="true" className="fill ben-hero-shade" />
        <div className="ben-hero-content">
          <div className="kicker"><span aria-hidden="true" />07 · BENEFICIOS</div>
          <h1>Más personas, en menos tiempo, sin sumar autos a la vía</h1>
        </div>
      </section>

      <main className="ben-main">
        <div className="ben-grid">
          {BENEFITS.map((b) => (
            <article key={b.title} className="ben-card">
              <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3FB8FF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{b.icon}</svg>
              <h2>{b.title}</h2>
              <p>{b.text}</p>
            </article>
          ))}
        </div>
        <p className="ben-source">Fuentes: elmetrodepanama.com (Línea 1; parámetros de operación, mayo 2025).</p>

        <blockquote className="ben-quote">“Conectando personas, acercando oportunidades y <span>transformando la ciudad</span>”</blockquote>

        <section aria-labelledby="sobre" className="ben-about">
          <div className="ben-about-text">
            <h2 id="sobre">Sobre el proyecto</h2>
            <p className="muted">Propuesta académica de Animación Digital de la Universidad Tecnológica de Panamá, Facultad de Ingeniería de Sistemas Computacionales. No es un proyecto oficial del Metro de Panamá.</p>
            <p>Mateo · Mario · Ian · Diego · Tomás</p>
          </div>
          <div className="ben-about-ctas">
            <a href="#/" className="btn btn-primary">Volver al inicio</a>
            <a href="#/propuesta/mapa" className="btn btn-outline">Abrir la maqueta 3D</a>
          </div>
        </section>
      </main>

      <footer className="ben-footer">
        <div>
          <span>Extensión Línea 1 · Vía Ricardo J. Alfaro · 2026</span>
          <span>Imágenes: renders 3D ilustrativos del proyecto, no fotografías</span>
        </div>
      </footer>
    </div>
  );
}
