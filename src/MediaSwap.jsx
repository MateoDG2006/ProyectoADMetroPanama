import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

// Transición entre medios (tour 360, imágenes, maqueta 3D, fotos de la galería).
// Cuando cambia `k`, la capa que sale se queda debajo un momento mientras la nueva entra encima,
// así nunca hay un corte en seco ni un cuadro vacío. `v` elige la animación (ver .media-layer en styles.css):
// 'fade' = fundido con un leve acercamiento, 'next' / 'prev' = deslizar hacia un lado, como un carrusel.
// Si se vuelve a una capa que todavía está saliendo, se reutiliza (no se vuelve a cargar).
// Lo que tarda en cargar (un 360, una imagen grande) pide con useMediaHold que la capa anterior siga
// visible hasta tener algo que mostrar; así el cambio es un fundido de una imagen a otra y no pasa por negro.
export const MEDIA_MS = 800;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let seq = 0;
const HOLD_MAX = 6000; // ms: nunca esperar más que esto a la capa nueva

const Hold = createContext(null);
// Devuelve hold() → release(), o null si el componente no está dentro de un MediaSwap.
export const useMediaHold = () => useContext(Hold);

export default function MediaSwap({ k, v = 'fade', children }) {
  const [st, setSt] = useState({ k, v, gone: [] });
  const last = useRef(children);
  const holds = useRef(0);
  const [held, setHeld] = useState(0); // cambia cada vez que se suelta una espera
  const hold = useMemo(() => () => {
    holds.current += 1;
    let done = false;
    const release = () => {
      if (done) return;
      done = true;
      clearTimeout(t);
      holds.current -= 1;
      setHeld((x) => x + 1);
    };
    const t = setTimeout(release, HOLD_MAX);
    return release;
  }, []);

  // Quitar las capas que ya terminaron de salir.
  useEffect(() => {
    if (!st.gone.length || holds.current > 0) return undefined;
    const top = st.gone[st.gone.length - 1].id;
    const t = setTimeout(() => setSt((s) => ({ ...s, gone: s.gone.filter((g) => g.id > top) })), reduced() ? 0 : MEDIA_MS);
    return () => clearTimeout(t);
  }, [st.gone, held]);

  if (st.k !== k) {
    // La capa actual pasa a "saliendo" con lo último que mostró; como mucho quedan dos saliendo a la vez.
    const keep = st.gone.filter((g) => g.k !== k && g.k !== st.k).slice(-1);
    setSt({ k, v, gone: [...keep, { k: st.k, node: last.current, v, id: ++seq }] });
    return null;
  }
  last.current = children;

  return (
    <>
      {st.gone.map((g) => (
        <div key={`m-${g.k}`} className="media-layer media-out" data-v={g.v} aria-hidden="true"><Hold.Provider value={hold}>{g.node}</Hold.Provider></div>
      ))}
      <div key={`m-${k}`} className="media-layer media-in" data-v={st.v}><Hold.Provider value={hold}>{children}</Hold.Provider></div>
    </>
  );
}

// Imagen que entra con un fundido cuando termina de cargar y, mientras tanto, deja visible la capa anterior.
export function FadeImg({ className = '', ...props }) {
  const hold = useMediaHold();
  const [ok, setOk] = useState(false);
  const release = useRef(null);
  useEffect(() => {
    release.current = hold?.() ?? null;
    return () => release.current?.();
  }, [hold]);
  const done = () => { setOk(true); release.current?.(); };
  return <img {...props} className={`fade-img${ok ? ' loaded' : ''} ${className}`} onLoad={done} onError={done} />;
}

// Para paneles que se abren y cierran (video, galería): siguen montados `ms` después de cerrarse
// para que se vea su animación de salida. Devuelve [montado, saliendo].
export function useLeaving(on, ms = 350) {
  const [mounted, setMounted] = useState(on);
  useEffect(() => {
    if (on) { setMounted(true); return undefined; }
    const t = setTimeout(() => setMounted(false), reduced() ? 0 : ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return [on || mounted, !on && mounted];
}
