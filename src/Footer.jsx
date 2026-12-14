// Pie de página de las páginas con scroll (El problema y Beneficios).
const LINKS = [
  ['Inicio', '#/'],
  ['El problema', '#/problema'],
  ['La propuesta', '#/propuesta'],
  ['Maqueta 3D', '#/propuesta/mapa'],
  ['Beneficios', '#/beneficios'],
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-in">
        <div className="site-footer-about">
          <strong>Extensión Línea 1 · Vía Ricardo J. Alfaro</strong>
          <p>Proyecto semestral de Animación Digital. Facultad de Ingeniería de Sistemas Computacionales, Universidad Tecnológica de Panamá. Profesor: Ing. Samuel Jiménez. Panamá, 2026.</p>
        </div>
        <nav aria-label="Secciones del sitio" className="site-footer-links">
          <span className="eyebrow">RECORRIDO</span>
          {LINKS.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        <div className="site-footer-sources">
          <span className="eyebrow">FUENTES</span>
          <p>Calles, edificios y Línea 1: © colaboradores de OpenStreetMap. Relieve: SRTM. Estaciones, trenes, renders y animaciones: modelos 3D del equipo hechos en Blender.</p>
        </div>
      </div>
    </footer>
  );
}
