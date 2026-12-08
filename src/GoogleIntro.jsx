import { useEffect, useRef, useState } from 'react';
import { animate } from 'animejs';
import { circle } from './geo.js';

// Intro 3D con Google Maps (Photorealistic 3D Tiles): globo → Panamá → ciudad → corredor. Luego sigue <Relief>.
const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const CORRIDOR = { lat: 9.017, lng: -79.528 };

let loading;
const loadMaps = () => loading ??= new Promise((resolve, reject) => {
  window.__gmInit = () => resolve(window.google.maps.importLibrary('maps3d'));
  const s = document.createElement('script');
  s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=beta&loading=async&callback=__gmInit`;
  s.async = true;
  s.onerror = () => { loading = null; reject(new Error('Google Maps no cargó')); };
  document.head.appendChild(s);
});

const cam = ({ lat, lng }, range, tilt = 0, heading = 0) => ({ center: { lat, lng, altitude: 0 }, range, tilt, heading });
// Cámara que encuadra un contorno [[lat, lng]...]: centro de su caja y rango según su tamaño.
const fit = (ring, k = 1.7) => {
  const lats = ring.map((p) => p[0]), lngs = ring.map((p) => p[1]);
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2, lng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const span = Math.max(Math.max(...lats) - Math.min(...lats), (Math.max(...lngs) - Math.min(...lngs)) * Math.cos((lat * Math.PI) / 180));
  return cam({ lat, lng }, span * 111e3 * k);
};


export default function GoogleIntro({ stations, leaving, onDone, onFail }) {
  const host = useRef();
  const [cap, setCap] = useState(['', '']);

  useEffect(() => {
    let alive = true;
    let map, Polyline3DElement;
    const anims = [], lines = [];
    // Borde que se dibuja de a poco sobre el terreno y luego late; devuelve la animación de trazado (await-able).
    const border = (ring, ms, width, delay = 0) => {
      const line = new Polyline3DElement({
        // Blanco con halo celeste: el filtro azul del mapa (.gtint) también tiñe las líneas, así que parten claras.
        strokeColor: '#FFFFFF', strokeWidth: width, outerColor: '#7FD0FF', outerWidth: 0.45,
        altitudeMode: 'CLAMP_TO_GROUND', drawsOccludedSegments: true,
      });
      map.append(line);
      lines.push(line);
      const t = { p: 0 };
      const draw = animate(t, {
        p: 1, duration: ms, delay, ease: 'inOutSine',
        onUpdate: () => {
          const k = t.p * (ring.length - 1), i = Math.floor(k), f = k - i;
          const pts = ring.slice(0, i + 1);
          if (ring[i + 1]) pts.push([ring[i][0] + (ring[i + 1][0] - ring[i][0]) * f, ring[i][1] + (ring[i + 1][1] - ring[i][1]) * f]);
          if (pts.length > 1) line.path = pts.map(([lat, lng]) => ({ lat, lng })); // Google rechaza rutas vacías
        },
        onComplete: () => anims.push(animate(line, { strokeWidth: width * 1.8, duration: 700, ease: 'inOutSine', loop: true, alternate: true })),
      });
      anims.push(draw);
      return draw;
    };
    const clear = () => { anims.splice(0).forEach((a) => a.pause()); lines.splice(0).forEach((l) => l.remove()); };
    const fly = (endCamera, durationMillis, caption) => new Promise((res) => {
      if (!alive) return;
      setCap(caption);
      map.addEventListener('gmp-animationend', res, { once: true });
      map.flyCameraTo({ endCamera, durationMillis });
    });
    const hold = (ms) => new Promise((r) => setTimeout(r, ms));

    (async () => {
      const [lib, bounds] = await Promise.all([loadMaps(), fetch('/relief/bounds.json').then((r) => r.json())]);
      if (!alive) return;
      const { Map3DElement } = lib;
      ({ Polyline3DElement } = lib);
      map = new Map3DElement({ ...cam(CORRIDOR, 18e6), mode: 'SATELLITE', defaultUIHidden: true });
      host.current.appendChild(map);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onDone();
      await hold(1200); // deja cargar el globo antes de volar
      await fly(fit(bounds.country, 1.5), 3500, ['Panamá', '']);
      await border(bounds.country, 2200, 8);
      await hold(700);
      clear();
      await fly({ ...fit(bounds.city, 2.2), tilt: 30 }, 3000, ['Ciudad de Panamá', '']);
      await border(bounds.city, 1800, 8);
      await hold(700);
      clear();
      await fly(cam(CORRIDOR, 7e3, 55, 20), 2800, ['Vía Ricardo J. Alfaro', `${stations.length} zonas con estación nueva`]);
      await Promise.all(stations.map((s, i) => border(circle(s), 1100, 6, i * 180)));
      await hold(900);
      if (alive) onDone();
    })().catch((e) => { console.warn(e); if (alive) onFail(); });

    return () => { alive = false; clear(); map?.remove(); };
  }, []);

  return (
    <div className={leaving ? 'gintro leaving' : 'gintro'}>
      <div ref={host} className="fill" />
      <div aria-hidden="true" className="fill gtint" />
      <div className="captions" aria-live="polite">
        {cap[0] && <span key={cap[0]} className="gcap1 fadein">{cap[0]}</span>}
        {cap[1] && <span key={cap[1]} className="gcap2 fadein">{cap[1]}</span>}
      </div>
    </div>
  );
}
