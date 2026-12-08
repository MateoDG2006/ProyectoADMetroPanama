import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Inicio from './pages/Inicio.jsx';
import Problema from './pages/Problema.jsx';
import Propuesta from './pages/Propuesta.jsx';
import Beneficios from './pages/Beneficios.jsx';
import './styles.css';
import { flourishes, reveal, useAnime } from './anim.js';

const ROUTES = {
  '/': [Inicio, 'Inicio'],
  '/problema': [Problema, 'El problema'],
  '/propuesta': [Propuesta, 'La propuesta'],
  '/propuesta/mapa': [Propuesta, 'La propuesta'],
  '/beneficios': [Beneficios, 'Beneficios'],
};

// shortcut: hash routing sin dependencias; pasar a react-router si se necesitan URLs limpias.
const currentPath = () => location.hash.replace(/^#/, '') || '/';

function App() {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const onHash = () => { setPath(currentPath()); window.scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const [Page, title] = ROUTES[path] ?? ROUTES['/'];
  useEffect(() => { document.title = `${title} · Extensión Línea 1`; }, [title]);
  useAnime({ current: document.getElementById('root') }, (el) => { reveal(el); flourishes(el); }, [path]);
  return <Page key={path} playIntro={path !== '/propuesta/mapa'} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
