import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { circle } from './geo.js';
import { animate } from 'animejs';

// Mapa 3D de la zona: relieve real, imágenes satelitales de Google (Map Tiles API) teñidas como la intro,
// edificios de OpenStreetMap que crecen desde el suelo, Línea 1 y corredor propuesto.
// Datos locales en public/relief/ (scripts/bake-relief.py). Sin clave de Google usa public/relief/dark.jpg.
// Se monta durante la intro (carga en segundo plano) y solo dibuja cuando active=true.
const KEY = import.meta.env.GOOGLE_MAPS_API_KEY;
const VIEW = { lat: 9.012, lng: -79.522 };
const HANDOFF = { lat: 9.017, lng: -79.528, range: 7000, tilt: 55, heading: 20 }; // = última cámara de GoogleIntro
const FOV = 45, G_FOV = 34.5; // G_FOV: campo vertical de Map3DElement (medido); en el relevo se usa ese y luego vuelve a FOV
const JOIN_N = 'San Miguelito'; // conexiones del corredor con la Línea 1 (como en el esquema)
const JOIN_S = 'Iglesia del Carmen';
const SUB = { 'San Miguelito': 'Transbordo L1 · L2', 'Iglesia del Carmen': 'Conexión con Línea 1' };
const LIFT = 35; // líneas y puntos flotan sobre el suelo
const TINT = '#1b3c70'; // mismo tono que .gtint en la intro de Google
const ROAD_MAX = [3200, 2600, 2000]; // calles visibles solo de cerca: distancia máx. de cámara (m) para principales / secundarias / terciarias

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Cámara estilo Google Maps: rango, inclinación y rumbo alrededor de un punto.
const orbit = (target, range, tilt, heading) => {
  const t = THREE.MathUtils.degToRad(tilt), h = THREE.MathUtils.degToRad(heading), d = range * Math.sin(t);
  return target.clone().add(new THREE.Vector3(-Math.sin(h) * d, range * Math.cos(t), Math.cos(h) * d));
};

let session;
const gSession = () => session ??= fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(KEY)}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ mapType: 'satellite', language: 'es-419', region: 'PA' }),
}).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Map Tiles ${r.status}`)))).then((j) => j.session)
  .catch((e) => { session = null; throw e; });

// Mosaico de tiles satelitales de Google en un canvas, oscurecido y teñido de azul.
async function satTexture(s, z, x0, y0, nx, ny) {
  const c = document.createElement('canvas');
  c.width = nx * 256; c.height = ny * 256;
  const ctx = c.getContext('2d');
  ctx.filter = 'brightness(0.55) contrast(1.1)';
  await Promise.all(Array.from({ length: nx * ny }, async (_, i) => {
    const x = i % nx, y = Math.floor(i / nx);
    const r = await fetch(`https://tile.googleapis.com/v1/2dtiles/${z}/${x0 + x}/${y0 + y}?session=${s}&key=${encodeURIComponent(KEY)}`);
    if (!r.ok) throw new Error(`tile ${r.status}`);
    ctx.drawImage(await createImageBitmap(await r.blob()), x * 256, y * 256);
  }));
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = TINT;
  ctx.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Mapa3D({ stations, active, tour, focus, onTourEnd, renderStation, onTerminal }) {
  const host = useRef();
  const api = useRef();
  const activeRef = useRef(active);
  activeRef.current = active;
  const stEls = useRef([]);
  const l1Els = useRef([]);
  const roadEls = useRef([]);
  const [touring, setTouring] = useState(false);
  const [cap, setCap] = useState(['', '']);
  const [meta, setMeta] = useState(null);
  const [credit, setCredit] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true, raf, renderer, ro, controls;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    (async () => {
      const [m, hbuf, bbuf] = await Promise.all([
        fetch('/relief/meta.json').then((r) => r.json()),
        fetch('/relief/heights.bin').then((r) => r.arrayBuffer()),
        fetch('/relief/buildings.bin').then((r) => r.arrayBuffer()),
      ]);
      if (!alive) return;

      // Texturas: Google (zona en z15 + anillo exterior en z12 hasta el horizonte) o el mapa oscuro local.
      const Z = m.z + 1, OZ = m.z - 2;
      const ox = Math.floor((m.x0 + m.nx / 2) / 4) - 2, oy = Math.floor((m.y0 + m.ny / 2) / 4) - 2;
      let inner, outer = null, attribution = m.attribution;
      try {
        if (!KEY) throw new Error('sin clave de Google');
        const s = await gSession();
        [inner, outer] = await Promise.all([
          satTexture(s, Z, m.x0 * 2, m.y0 * 2, m.nx * 2, m.ny * 2),
          satTexture(s, OZ, ox, oy, 5, 5),
        ]);
        const vp = await fetch(`https://tile.googleapis.com/tile/v1/viewport?session=${s}&key=${encodeURIComponent(KEY)}&zoom=15&north=9.05&south=8.975&east=-79.495&west=-79.555`).then((r) => r.json()).catch(() => ({}));
        attribution = `Google · ${vp.copyright ?? 'Imágenes satelitales'} · Edificios y Línea 1: © OpenStreetMap · Relieve: SRTM`;
      } catch (e) {
        console.warn('Texturas de Google no disponibles, uso mapa local:', e);
        inner = await new THREE.TextureLoader().loadAsync('/relief/dark.jpg');
        inner.colorSpace = THREE.SRGBColorSpace;
      }
      if (!alive) return;
      setCredit(attribution);

      const dem = new Int16Array(hbuf);
      const [W, H] = m.demSize;
      const n = 2 ** m.z, tileM = m.tileM;
      // Altura real (m) en coordenadas de tile; promedio 5×5 px para quitar ruido del SRTM.
      const heightUV = (u, v) => {
        const cx = Math.floor(u * 256), cy = Math.floor(v * 256);
        let sum = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sum += dem[clamp(cy + dy, 0, H - 1) * W + clamp(cx + dx, 0, W - 1)];
        return sum / 250;
      };
      const ground = (x, z) => heightUV(x / tileM + m.nx / 2, z / tileM + m.ny / 2);
      const toV3 = (lat, lng, lift = 0) => {
        const u = ((lng + 180) / 360) * n - m.x0;
        const v = ((1 - Math.asinh(Math.tan(THREE.MathUtils.degToRad(lat))) / Math.PI) / 2) * n - m.y0;
        return new THREE.Vector3((u - m.nx / 2) * tileM, heightUV(u, v) + lift, (v - m.ny / 2) * tileM);
      };

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      host.current.prepend(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x071226);
      scene.fog = new THREE.Fog(0x071226, 10000, 26000);
      const cam = new THREE.PerspectiveCamera(FOV, 1, 10, 45000);
      let w = 1, h = 1;
      const lineMats = [];
      const resize = () => {
        w = host.current.clientWidth || innerWidth; h = host.current.clientHeight || innerHeight;
        renderer.setSize(w, h);
        lineMats.forEach((lm) => lm.resolution.set(w, h));
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      };
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(host.current);

      // Terreno: 512×512 vértices con altura real; los bordes bajan a 0 para unirse al anillo exterior.
      const SEG = 511, EDGE = SEG * 0.06;
      const geo = new THREE.PlaneGeometry(m.nx * tileM, m.ny * tileM, SEG, SEG);
      geo.rotateX(-Math.PI / 2); // fila 0 del plano = norte (-Z), igual que la fila 0 del DEM
      const tp = geo.attributes.position;
      for (let iy = 0; iy <= SEG; iy++)
        for (let ix = 0; ix <= SEG; ix++) {
          const taper = clamp(Math.min(ix, iy, SEG - ix, SEG - iy) / EDGE, 0, 1);
          tp.setY(iy * (SEG + 1) + ix, heightUV((ix / SEG) * m.nx, (iy / SEG) * m.ny) * taper);
        }
      geo.computeVertexNormals();
      inner.anisotropy = renderer.capabilities.getMaxAnisotropy();
      scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: inner, roughness: 1 })));
      if (outer) {
        const size = 5 * 4 * tileM; // 5 tiles z12 = 20 tiles z14
        const og = new THREE.PlaneGeometry(size, size);
        og.rotateX(-Math.PI / 2);
        const ring = new THREE.Mesh(og, new THREE.MeshStandardMaterial({ map: outer, roughness: 1 }));
        ring.position.set((ox * 4 + 10 - m.x0 - m.nx / 2) * tileM, -1.5, (oy * 4 + 10 - m.y0 - m.ny / 2) * tileM);
        scene.add(ring);
      }
      scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x020611, 1.6));
      const sun = new THREE.DirectionalLight(0xbfd8ff, 1.8);
      sun.position.set(-4000, 5000, -3000);
      scene.add(sun);

      // Líneas y puntos de metro: se dibujan encima de todo para que siempre se vean.
      const onTop = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
      // Grosor fijo en píxeles (no en metros): con zoom la línea sigue siendo discreta.
      const line = (pts, color, px) => {
        const lg = new LineGeometry();
        lg.setPositions(pts.flatMap((p) => [p.x, p.y, p.z]));
        const lm = new LineMaterial({ color, linewidth: px, depthTest: false, transparent: true });
        lm.resolution.set(w, h);
        lineMats.push(lm);
        const l2 = new Line2(lg, lm);
        l2.renderOrder = 10;
        return l2;
      };
      const tube = (pts, color, px) => {
        const flat = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        return line(flat.getSpacedPoints(Math.max(2, Math.ceil(flat.getLength() / 20))).map((p) => p.setY(ground(p.x, p.z) + LIFT)), color, px);
      };
      const ball = (p, color, r) => {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), onTop(color));
        mesh.position.copy(p);
        mesh.renderOrder = 11;
        return mesh;
      };
      m.line1.forEach((wy) => scene.add(tube(wy.map(([a, b]) => toV3(a, b)), 0xe5383b, 3)));
      const l1Pts = m.line1Stops.map(([a, b]) => toV3(a, b, LIFT));
      const roadAt = m.roads.flatMap((rd) => rd.at.map(([a, b, c, d]) => ({ ...rd, p: toV3(a, b, 8), q: toV3(c, d, 8) })));
      const dots = l1Pts.map((p) => { const b = ball(p, 0xf2f5fa, 30); scene.add(b); return b; });
      const stop = (name) => { const [lat, lng] = m.line1Stops.find((s) => s[2] === name); return toV3(lat, lng); };
      const stPts = stations.map((s) => toV3(s.lat, s.lng));
      scene.add(tube([stop(JOIN_N), ...stPts, stop(JOIN_S)], 0x3fb8ff, 4));
      const stTops = stPts.map((p) => {
        scene.add(line([p, p.clone().setY(p.y + 160)], 0x3fb8ff, 2));
        return p.clone().setY(p.y + 160);
      });
      const pinBalls = stTops.map((p) => { const b = ball(p, 0xeaf6ff, 45); b.visible = false; scene.add(b); return b; }); // solo en el recorrido
      dots.push(...pinBalls);
      // Zonas de estación (las mismas que dibuja la intro de Google): solo en la vista general del recorrido;
      // se desvanecen al empezar el zoom sobre las estaciones. Mismo color claro que el borde de la intro.
      const zones = stations.map((s) => { const z = line(circle(s).map(([a, b]) => toV3(a, b, 12)), 0xdcebff, 3); z.visible = false; scene.add(z); return z; });

      // Edificios: una sola malla. aGrow = (base, retraso): crecen en ola desde el corredor.
      const f = new Float32Array(bbuf);
      const pos = [], col = [], grow = [];
      const cLo = new THREE.Color('#0a1630'), cHi = new THREE.Color('#1d3a66'), cRoof = new THREE.Color('#3a64a0');
      let y0 = 0, delay = 0;
      const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); grow.push(y0, delay); };
      for (let k = 0; k < f.length;) {
        const bh = f[k], cnt = f[k + 1];
        const pts = [];
        for (let i = 0; i < cnt; i++) pts.push(new THREE.Vector2(f[k + 2 + 2 * i], f[k + 3 + 2 * i]));
        k += 2 + 2 * cnt;
        if (!THREE.ShapeUtils.isClockWise(pts)) pts.reverse(); // así las paredes miran hacia afuera
        const c = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).divideScalar(cnt);
        const near = Math.min(...stPts.map((p) => Math.hypot(p.x - c.x, p.z - c.y)));
        delay = Math.min(3.2, near / 1800) + ((k * 7919) % 100) / 300;
        y0 = ground(c.x, c.y) - 3;
        const y1 = y0 + 3 + bh;
        for (let i = 0; i < cnt; i++) {
          const a = pts[i], b = pts[(i + 1) % cnt];
          push(a.x, y0, a.y, cLo); push(b.x, y0, b.y, cLo); push(b.x, y1, b.y, cHi);
          push(a.x, y0, a.y, cLo); push(b.x, y1, b.y, cHi); push(a.x, y1, a.y, cHi);
        }
        for (const [i0, i1, i2] of THREE.ShapeUtils.triangulateShape(pts, [])) {
          const [p0, p1, p2] = [pts[i0], pts[i1], pts[i2]];
          const up = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x) < 0; // techo hacia arriba
          for (const p of up ? [p0, p1, p2] : [p0, p2, p1]) push(p.x, y1, p.y, cRoof);
        }
      }
      const bgeo = new THREE.BufferGeometry();
      bgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bgeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      bgeo.setAttribute('aGrow', new THREE.Float32BufferAttribute(grow, 2));
      bgeo.computeVertexNormals();
      const uGrow = { value: -1e6 }; // segundos desde que empezó a crecer la ciudad
      const bmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
      bmat.onBeforeCompile = (sh) => {
        sh.uniforms.uGrow = uGrow;
        sh.vertexShader = 'attribute vec2 aGrow;\nuniform float uGrow;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float g = smoothstep(0.0, 1.0, clamp((uGrow - aGrow.y) / 0.9, 0.0, 1.0));
          transformed.y = aGrow.x + (transformed.y - aGrow.x) * max(g, 0.001);`);
      };
      const city = new THREE.Mesh(bgeo, bmat);
      city.frustumCulled = false; // la caja de la geometría no cuenta la animación
      scene.add(city);
      let growT0 = null;
      const startGrow = () => { growT0 = reduced ? -1e9 : performance.now(); };

      // ---- Cámara: recorrido o mapa interactivo ----
      controls = new OrbitControls(cam, renderer.domElement);
      Object.assign(controls, { enableDamping: true, maxPolarAngle: 1.35, minDistance: 300, maxDistance: 16000, enabled: false });
      const center = toV3(VIEW.lat, VIEW.lng);
      const overview = { target: center, pos: orbit(center, 8500, 50, 15) };
      const hand = toV3(HANDOFF.lat, HANDOFF.lng);
      const handPos = orbit(hand, HANDOFF.range, HANDOFF.tilt, HANDOFF.heading);
      const look = center.clone();
      cam.position.copy(overview.pos);
      cam.lookAt(look);
      controls.target.copy(look);

      let queue = [], tw = null, isTour = false;
      const start = (s) => { tw = { fov: FOV, ...s, fromFov: cam.fov, fromPos: cam.position.clone(), fromT: look.clone(), t0: performance.now() }; if (s.cap) setCap(s.cap); s.onStart?.(); };

      api.current = {
        play() {
          if (reduced) return onTourEnd();
          isTour = true;
          setTouring(true);
          pinBalls.forEach((b) => (b.visible = true));
          zones.forEach((z) => { z.visible = true; z.material.opacity = 1; });
          const hideZones = () => animate(zones.map((z) => z.material), { opacity: 0, duration: 600, ease: 'outQuad', onComplete: () => zones.forEach((z) => (z.visible = false)) });
          cam.position.copy(handPos);
          cam.fov = G_FOV;
          look.copy(hand);
          startGrow();
          queue = [
            { target: hand, pos: handPos, fov: G_FOV, ms: 0, hold: 3200, cap: ['Vía Ricardo J. Alfaro', 'La ciudad, edificio por edificio'] },
            { target: center, pos: orbit(center, 9500, 48, -25), ms: 3500, hold: 800, cap: ['Línea 1 y corredor propuesto', `Conexión en ${JOIN_N} e ${JOIN_S}`] },
            ...stations.map((s, i) => ({ target: stPts[i], pos: orbit(stPts[i], 1500, 58, 20), ms: 2600, hold: 900, cap: [s.name, 'Estación propuesta'] })).reverse()
              .map((shot, i) => (i === 0 ? { ...shot, onStart: hideZones } : shot)),
            { ...overview, ms: 3000, hold: 600, cap: ['Extensión de la Línea 1', `${stations.length} estaciones nuevas`] },
          ];
          start(queue.shift());
        },
        map() {
          if (isTour) { isTour = false; queue = []; setCap(['', '']); setTouring(false); pinBalls.forEach((b) => (b.visible = false)); zones.forEach((z) => (z.visible = false)); }
          if (growT0 == null) startGrow();
          start({ ...overview, ms: reduced ? 0 : 1800, hold: 0 });
        },
        focus(i) {
          if (isTour) return;
          queue = [];
          const target = i == null ? center : stTops[i]; // el punto de la estación, al centro
          start({ ...(i == null ? overview : { target, pos: orbit(target, 1400, 55, 20) }), ms: reduced ? 0 : 1600, hold: 0 });
        },
      };
      setMeta(m);

      const v = new THREE.Vector3();
      const project = (p) => {
        v.copy(p).project(cam);
        return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
      };
      // Cajas ya ocupadas en pantalla [x, y, medio ancho, medio alto]: las calles no tapan estaciones ni entre sí.
      let boxes = [];
      const hit = (x, y, hw, hh) => boxes.some((b) => Math.abs(b[0] - x) < b[2] + hw && Math.abs(b[1] - y) < b[3] + hh);
      const place = (el, p, box) => {
        if (!el) return;
        const s = project(p);
        el.style.display = s ? '' : 'none';
        if (!s) return;
        el.style.transform = `translate(${s[0]}px, ${s[1]}px)`;
        boxes.push([s[0] + box[0], s[1], box[1], box[2]]);
      };
      const placeRoad = (el, rd) => {
        if (!el) return;
        const s = cam.position.distanceTo(rd.p) < ROAD_MAX[rd.rank] && project(rd.p);
        const hw = rd.name.length * 3.3 + 8;
        if (!s || hit(s[0], s[1], hw, 10)) { el.style.display = 'none'; return; }
        const s2 = project(rd.q) ?? s;
        let ang = (Math.atan2(s2[1] - s[1], s2[0] - s[0]) * 180) / Math.PI;
        if (ang > 90) ang -= 180; else if (ang < -90) ang += 180; // nunca de cabeza
        boxes.push([s[0], s[1], hw, 10]);
        el.style.display = '';
        el.style.transform = `translate(${s[0]}px, ${s[1]}px) translate(-50%, -50%) rotate(${ang}deg)`;
      };
      const frame = (now) => {
        raf = requestAnimationFrame(frame);
        if (!activeRef.current) return; // durante la intro de Google solo se carga, no se dibuja
        uGrow.value = growT0 == null ? -1e6 : (now - growT0) / 1000;
        if (tw) {
          controls.enabled = false;
          const e = ease(tw.ms ? Math.min(1, (now - tw.t0) / tw.ms) : 1);
          cam.position.lerpVectors(tw.fromPos, tw.pos, e);
          cam.lookAt(look.lerpVectors(tw.fromT, tw.target, e));
          cam.fov = tw.fromFov + (tw.fov - tw.fromFov) * e;
          cam.updateProjectionMatrix();
          if (now - tw.t0 >= tw.ms + tw.hold) {
            tw = null;
            controls.target.copy(look);
            if (queue.length) start(queue.shift());
            else if (isTour) onTourEnd(); // Propuesta pasa a 'map' y eso llama a map()
          }
        } else {
          controls.enabled = true;
          controls.update();
          look.copy(controls.target);
        }
        // Puntos con tamaño constante en pantalla (su radio base vale a ~8.5 km de distancia).
        dots.forEach((d) => d.scale.setScalar(clamp(cam.position.distanceTo(d.position) / 8500, 0.05, 2)));
        renderer.render(scene, cam);
        boxes = [];
        stTops.forEach((p, i) => place(stEls.current[i], p, [-40, 70, 22]));
        l1Pts.forEach((p, i) => place(l1Els.current[i], p, [60, 70, 14]));
        roadAt.forEach((rd, i) => placeRoad(roadEls.current[i], rd));
      };
      raf = requestAnimationFrame(frame);
    })().catch((e) => { console.warn(e); if (alive) setFailed(true); });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      controls?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
      renderer?.domElement.remove();
    };
  }, []);

  useEffect(() => {
    if (meta && active) tour ? api.current.play() : api.current.map();
  }, [meta, active, tour]);
  useEffect(() => { if (failed && active && tour) onTourEnd(); }, [failed, active, tour]); // sin 3D, ir directo al mapa
  useEffect(() => { api.current?.focus(focus); }, [focus]);

  return (
    <div ref={host} className="fill map3d" style={{ visibility: active ? 'visible' : 'hidden' }}>
      {active && !touring && meta && (
        <div className="markers3d">
          {meta.line1Stops.map(([, , name], i) => (
            <div key={name} ref={(el) => (l1Els.current[i] = el)} className="marker3d">
              <span className={SUB[name] ? 'l1-label l1-key' : 'l1-label'}>{name}{SUB[name] && <small>{SUB[name]}</small>}
                {SUB[name] && onTerminal && (
                  <button type="button" className="l1-enter" onClick={() => onTerminal(name)} aria-label={`Ver la estación ${name} en 360°`}>Ver 360°</button>
                )}
              </span>
            </div>
          ))}
          {meta.roads.flatMap((rd) => rd.at.map((a) => rd)).map((rd, i) => (
            <span key={i} ref={(el) => (roadEls.current[i] = el)} className={`road-label road-${rd.rank}`} style={{ display: 'none' }}>{rd.name}</span>
          ))}
          {stations.map((s, i) => (
            <div key={s.short} ref={(el) => (stEls.current[i] = el)} className="marker3d">{renderStation(s, i)}</div>
          ))}
        </div>
      )}
      {touring && (
        <div className="captions" aria-live="polite">
          {cap[0] && <span key={cap[0]} className="gcap1 fadein">{cap[0]}</span>}
          {cap[1] && <span key={cap[1]} className="gcap2 fadein">{cap[1]}</span>}
        </div>
      )}
      {credit && active && <small className="relief-credit">{credit}</small>}
    </div>
  );
}
