const ITEMS = [
  { id: 'inicio', label: 'Inicio', href: '#/' },
  { id: 'problema', label: 'El problema', href: '#/problema' },
  { id: 'propuesta', label: 'Propuesta', href: '#/propuesta' },
  { id: 'beneficios', label: 'Beneficios', href: '#/beneficios' },
];

// look: 'inmersiva' (transparente sobre la imagen) o 'solida' (barra con fondo).
export default function Nav({ active = 'inicio', look = 'solida' }) {
  const links = (
    <nav aria-label="Principal" className="nav-links">
      {ITEMS.map((i) => (
        <a key={i.id} href={i.href} aria-current={i.id === active ? 'page' : undefined}>{i.label}</a>
      ))}
    </nav>
  );

  if (look === 'inmersiva') {
    return (
      <header className="nav nav-imm">
        <a href="#/" aria-label="Inicio" className="nav-logo"><img src="/img/gobierno_logotema-01.png" alt="" /></a>
        {links}
        <a href="#/propuesta/mapa" className="nav-cta">Maqueta 3D</a>
      </header>
    );
  }

  return (
    <header className="nav nav-solid">
      <a href="#/" className="nav-brand">
        <span aria-hidden="true" className="nav-badge">L1</span>
        <span className="nav-brand-text">
          <strong>Extensión Línea 1</strong>
          <small>Vía Ricardo J. Alfaro</small>
        </span>
      </a>
      {links}
      <a href="#/propuesta/mapa" className="nav-cta">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 22V12M21 7l-9 5-9-5" /></svg>
        Maqueta 3D
      </a>
    </header>
  );
}
