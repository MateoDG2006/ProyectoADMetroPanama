import { useEffect, useState } from 'react';

// Datos que generan los scripts de render (public/...json). Se leen en tiempo de ejecución:
// al volver a renderizar, la web toma los nuevos sin recompilar.
const cache = new Map();

// Devuelve null mientras carga y false si el archivo no existe o no es JSON.
export function useJson(url) {
  const [data, setData] = useState(() => (url && cache.has(url) ? cache.get(url) : null));
  useEffect(() => {
    if (!url) return undefined;
    if (cache.has(url)) { setData(cache.get(url)); return undefined; }
    let alive = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => { cache.set(url, j); if (alive) setData(j); })
      .catch(() => { if (alive) setData(false); });
    return () => { alive = false; };
  }, [url]);
  return data;
}

// Tours 360: une public/pano/manifest.json (estaciones) y manifest-extra.json (interior y terminales).
export function usePanos() {
  const a = useJson('/pano/manifest.json');
  const b = useJson('/pano/manifest-extra.json');
  if (a === null || b === null) return null;
  return { ...(a || {}), ...(b || {}) };
}

// Imagen que cambia a otra si la primera aún no existe (por ejemplo, antes del render final).
export function useFallback(primary, fallback) {
  const [src, setSrc] = useState(primary);
  useEffect(() => setSrc(primary), [primary]);
  return [src, () => { if (fallback && src !== fallback) setSrc(fallback); }];
}
