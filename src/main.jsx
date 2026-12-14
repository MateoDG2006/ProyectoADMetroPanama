import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Inicio from './pages/Inicio.jsx';
import Problema from './pages/Problema.jsx';
import Propuesta from './pages/Propuesta.jsx';
import Beneficios from './pages/Beneficios.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';
import './styles.css';
import { flourishes, reveal, useAnime } from './anim.js';

const PAGES = {
  '/': [Inicio, 'Inicio'],
  '/problema': [Problema, 'El problema'],
  '/beneficios': [Beneficios, 'Beneficios'],
};

// La propuesta tiene subrutas para que el botón Atrás y los enlaces compartidos funcionen dentro de la maqueta:
//   /propuesta                         intro + mapa
//   /propuesta/mapa                    mapa sin intro
//   /propuesta/mapa/<estación>         estación seleccionada (o terminal: abre su 360)
//   /propuesta/mapa/<estación>/360/<punto> · /interior · /vista/<id>
// Todas comparten la misma clave para que el mapa 3D no se vuelva a montar al moverse entre ellas.
function resolve(path) {
  if (PAGES[path]) return { key: path, Page: PAGES[path][0], title: PAGES[path][1], props: {} };
  if (path === '/propuesta') return { key: 'propuesta', Page: Propuesta, title: 'La propuesta', props: { playIntro: true, sub: [] } };
  if (path === '/propuesta/mapa' || path.startsWith('/propuesta/mapa/')) {
    const sub = path.slice('/propuesta/mapa'.length).split('/').filter(Boolean).map(decodeURIComponent);
    return { key: 'propuesta', Page: Propuesta, title: 'La propuesta', props: { playIntro: false, sub } };
  }
  return { key: '404', Page: NoEncontrada, title: 'Página no encontrada', props: {} };
}

// shortcut: hash routing sin dependencias; pasar a react-router si se necesitan URLs limpias.
const currentPath = () => (location.hash.replace(/^#/, '') || '/').replace(/(.)\/$/, '$1');

function App() {
  const [path, setPath] = useState(currentPath);
  const route = resolve(path);
  useEffect(() => {
    let lastKey = resolve(currentPath()).key;
    const onHash = () => {
      const p = currentPath();
      const k = resolve(p).key;
      if (k !== lastKey) window.scrollTo(0, 0); // solo al cambiar de página, no al moverse dentro de la maqueta
      lastKey = k;
      setPath(p);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => { document.title = `${route.title} · Extensión Línea 1`; }, [route.title]);
  useAnime({ current: document.getElementById('root') }, (el) => { reveal(el); flourishes(el); }, [route.key]);
  const { Page } = route;
  return <Page key={route.key} {...route.props} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
