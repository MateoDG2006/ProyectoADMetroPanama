import { useEffect, useState } from 'react';

const ITEMS = [
  { id: 'inicio', label: 'Inicio', href: '#/' },
  { id: 'problema', label: 'El problema', href: '#/problema' },
  { id: 'propuesta', label: 'Propuesta', href: '#/propuesta' },
  { id: 'beneficios', label: 'Beneficios', href: '#/beneficios' },
];

const CubeIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 22V12M21 7l-9 5-9-5" /></svg>
);

// look: 'inmersiva' (transparente sobre la imagen) o 'solida' (barra con fondo).
// En pantallas angostas los enlaces se pliegan en un menú que se abre con el botón de tres líneas.
export default function Nav({ active = 'inicio', look = 'solida' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('hashchange', close);
    addEventListener('keydown', esc);
    return () => { removeEventListener('hashchange', close); removeEventListener('keydown', esc); };
  }, [open]);

  const brand = look === 'inmersiva'
    ? <a href="#/" aria-label="Inicio" className="nav-logo"><img src="/img/gobierno_logotema-01.png" alt="" /></a>
    : (
      <a href="#/" className="nav-brand">
        <span aria-hidden="true" className="nav-badge">L1</span>
        <span className="nav-brand-text">
          <strong>Extensión Línea 1</strong>
          <small>Vía Ricardo J. Alfaro</small>
        </span>
      </a>
    );

  return (
    <header className={`nav ${look === 'inmersiva' ? 'nav-imm' : 'nav-solid'}${open ? ' nav-open' : ''}`}>
      {brand}
      <button type="button" className="nav-toggle" aria-expanded={open} aria-controls="nav-menu" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setOpen((o) => !o)}>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <div id="nav-menu" className="nav-menu">
        <nav aria-label="Principal" className="nav-links">
          {ITEMS.map((i) => (
            <a key={i.id} href={i.href} aria-current={i.id === active ? 'page' : undefined}>{i.label}</a>
          ))}
        </nav>
        <a href="#/propuesta/mapa" className="nav-cta">{look === 'solida' && <CubeIcon />}Maqueta 3D</a>
      </div>
    </header>
  );
}
