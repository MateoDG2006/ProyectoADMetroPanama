import Nav from '../Nav.jsx';

export default function NoEncontrada() {
  return (
    <div className="notfound">
      <div className="nav-wrap"><Nav active="" look="inmersiva" /></div>
      <main className="notfound-main">
        <span className="kicker"><span aria-hidden="true" />ERROR 404</span>
        <h1>Esta parada no existe</h1>
        <p>La página que buscas no está en el recorrido. Puedes volver al inicio o ir directo a la maqueta 3D.</p>
        <div className="notfound-actions">
          <a href="#/" className="btn btn-primary">Volver al inicio</a>
          <a href="#/propuesta/mapa" className="btn btn-outline">Abrir la maqueta 3D</a>
        </div>
      </main>
    </div>
  );
}
