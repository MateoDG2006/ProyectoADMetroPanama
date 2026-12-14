import { useState } from 'react';
import { useFallback } from '../assets.js';
import Nav from '../Nav.jsx';
import Footer from '../Footer.jsx';

const BENEFITS = [
  { title: 'Capacidad', fact: '15,000', text: 'Pasajeros por hora y sentido en la Línea 1 (diseño).', more: 'En un solo sentido mueve lo que hoy se reparte entre buses y autos sobre la Ricardo J. Alfaro.', icon: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 2 6 5.5" /></> },
  { title: 'Conectividad', fact: 'L1–L2', text: 'Transbordo en San Miguelito y ramal al aeropuerto.', more: 'Las estaciones nuevas unen universidades y comercios con la red actual, y en San Miguelito se cambia a la Línea 2.', icon: <><circle cx="5" cy="6" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="M7.5 6H14a4 4 0 0 1 0 8h-4a4 4 0 0 0 0 8" /></> },
  { title: 'Accesibilidad', fact: 'Un sistema', text: 'Estudiantes, trabajadores y adultos mayores.', more: 'El mismo viaje sirve a quien estudia, trabaja o se mueve con menos facilidad, sin encadenar varios buses.', icon: <><circle cx="12" cy="4.5" r="2" /><path d="M5 8.5h14M12 8.5V14M12 14l-4 7M12 14l4 7" /></> },
  { title: 'Ahorro de tiempo', fact: '2 h', text: 'Menos que en bus o carro para llegar a El Dorado.', more: 'Hoy son 2 h 30 min en bus, de 4:30 a 7:00. En Metro ese corredor son unos 15 min, sin quedarse parado en el tráfico.', icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></> },
  { title: 'Desarrollo sostenible', fact: 'Eléctrico', text: 'Trenes como alternativa al automóvil.', more: 'Cada viaje que pasa del auto al Metro es un vehículo menos sobre la Ricardo J. Alfaro.', icon: <><path d="M5 21c0-9 5-15 15-17-1 10-6 15-13 15" /><path d="M5 21l7-7" /></> },
];

const TEAM = [
  { name: 'Mateo Del Giudice', role: 'Desarrollador Web', photo: '/img/equipo/mateo.jpg', opinion: 'Armar el sitio me dejó claro que la extensión se entiende cuando se puede recorrer: el mapa, los tiempos y las estaciones, no solo leerlos.' },
  { name: 'Mario Fernandez', role: 'Modelador', photo: '/img/equipo/mario.jpg', opinion: 'Modelar el viaducto y las estaciones fue ver la Línea 1 ocupando de verdad la Ricardo J. Alfaro, no como un trazo sobre un plano.' },
  { name: 'Ian Nieto', role: 'Animador', photo: '/img/equipo/ian.jpg', opinion: 'Animar el tren al llegar al andén convirtió los quince minutos del recorrido en algo que se siente, no en una cifra de una lámina.' },
  { name: 'Diego Sanhur', role: 'Diseño UI/UX', photo: '/img/equipo/diego.jpg', opinion: 'Ordenar la interfaz me obligó a contar primero el corredor sin Metro y después lo que gana quien estudia o trabaja ahí.' },
  { name: 'Tomás Vezga', role: 'DevOps · Despliegue continuo', photo: '/img/equipo/tomas.jpg', opinion: 'Publicar el proyecto y dejarlo actualizándose sirvió para que la propuesta no se quedara en una carpeta: cualquiera puede abrirla y recorrerla.' },
];

function ProfilePhoto({ src, name }) {
  const [missing, setMissing] = useState(false);
  if (missing) {
    return (
      <span className="team-photo team-photo-empty" aria-hidden="true">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.2" /><path d="M5 19.2c.6-3.2 3.2-5 7-5s6.4 1.8 7 5" /></svg>
        Foto
      </span>
    );
  }
  return <img className="team-photo" src={src} alt={`Foto de ${name}`} onError={() => setMissing(true)} />;
}

export default function Beneficios() {
  const [hero, heroMiss] = useFallback('/img/render/beneficios.jpg', '/img/beneficios.jpg');
  const [team, teamMiss] = useFallback('/img/render/interior.jpg', '/img/recorrido-360.jpg');
  return (
    <div className="beneficios">
      <div className="nav-wrap"><Nav active="beneficios" look="inmersiva" /></div>
      <section className="ben-hero">
        <img src={hero} onError={heroMiss} alt="Render 3D: estación elevada de la extensión al atardecer" />
        <div aria-hidden="true" className="fill ben-hero-shade" />
        <div className="ben-hero-content">
          <h1>“Conectando personas, acercando oportunidades y <span>transformando la ciudad</span>”</h1>
        </div>
      </section>

      <main className="ben-main">
        <div className="ben-grid">
          {BENEFITS.map((b) => (
            <article key={b.title} className="ben-card" tabIndex={0}>
              <div className="ben-card-in">
                <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3FB8FF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{b.icon}</svg>
                <h2>{b.title}</h2>
                <p className="ben-fact">{b.fact}</p>
                <p>{b.text}</p>
                <div className="ben-more"><p>{b.more}</p></div>
              </div>
            </article>
          ))}
        </div>
      </main>

      <section aria-labelledby="equipo" className="ben-team">
        <img src={team} onError={teamMiss} alt="" />
        <div aria-hidden="true" className="fill ben-team-shade" />
        <div className="ben-team-inner">
          <div className="ben-team-head">
            <h2 id="equipo">Equipo de trabajo</h2>
            <p className="ben-team-lead">
              Proyecto final de Animación Digital: una propuesta para extender la Línea 1 del Metro de Panamá por la Vía Ricardo J. Alfaro. Entre San Miguelito y el centro, universidades y barrios quedan hasta 1.9 km del Metro, y el bus hacia El Dorado puede tomar más de dos horas. Con animación, renders y una maqueta 3D, cinco paradas nuevas dejarían ese trayecto en unos quince minutos.
            </p>
          </div>
          <ul className="ben-team-list">
            {TEAM.map((p, i) => (
              <li key={p.name} className={i % 2 ? 'team-right' : undefined}>
                <ProfilePhoto src={p.photo} name={p.name} />
                <div className="team-copy">
                  <p>{p.name}</p>
                  <p className="team-role">{p.role}</p>
                  <p className="team-opinion">{p.opinion}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="cierre" className="ben-end">
        <h2 id="cierre">Recorre la extensión por tu cuenta</h2>
        <p>Entra a las cinco estaciones nuevas, mira los tours 360° y sigue el corredor de San Miguelito a Iglesia del Carmen.</p>
        <div className="ben-end-actions">
          <a href="#/propuesta/mapa" className="btn btn-primary">Abrir la maqueta 3D
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
          <a href="#/" className="btn btn-outline">Volver al inicio</a>
        </div>
      </section>
      <Footer />
    </div>
  );
}
