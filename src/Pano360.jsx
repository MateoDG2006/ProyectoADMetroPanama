import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useMediaHold } from './MediaSwap.jsx';

// Visor 360 de imágenes equirectangulares (renders de Cycles en public/pano/).
// Convención de los manifests: yaw 0 = centro de la imagen, positivo hacia la derecha (-180..180);
// pitch 0 = horizonte, positivo hacia arriba. yaw0 = hacia dónde mira la vista al entrar.
//
// Transiciones: al tocar un salto la cámara gira y se acerca hacia ese punto (como dar unos pasos),
// y la nueva panorámica aparece encima con un fundido, ya girada para que su yaw0 quede donde se está mirando.
// Al cambiar de punto desde la barra (sin salto) hay un acercamiento corto y el mismo fundido.
// La primera panorámica entra con un fundido desde oscuro y un leve alejamiento.
const R = 500;
const FOV = 75, FOV_MIN = 35, FOV_MAX = 95;
const T = { approach: 700, push: 320, fade: 800, first: 1100, settle: 400, slowMsg: 900 }; // ms
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const lerp = (a, b, k) => a + (b - a) * k;
const outCubic = (k) => 1 - (1 - k) ** 3;
const inOutCubic = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Dirección de la cámara para un yaw/pitch. Con la esfera invertida en X, el centro de la imagen queda en -X
// y la parte derecha de la imagen en -Z, que es la derecha de quien mira hacia -X.
// Girar la esfera rot grados en Y hace que el yaw y de la imagen quede en el yaw y - rot de la cámara.
const dir = (yaw, pitch, out = new THREE.Vector3()) => {
  const y = THREE.MathUtils.degToRad(yaw), p = THREE.MathUtils.degToRad(pitch);
  return out.set(-Math.cos(y) * Math.cos(p), Math.sin(p), -Math.sin(y) * Math.cos(p));
};

const Arrow = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
);

export default function Pano360({ src, yaw0 = 0, hotspots = [], onJump, label }) {
  const host = useRef();
  const api = useRef(null);
  const spotEls = useRef([]);
  const spots = useRef(hotspots);
  spots.current = hotspots;
  const [state, setState] = useState('loading'); // loading | moving | ready | error | nogl
  const [hint, setHint] = useState(true);
  const hold = useMediaHold();

  // Renderer, escena y controles: se crean una vez y se reusan al cambiar de panorama.
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setState('nogl');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0); // transparente: mientras carga se ve la vista anterior
    el.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(FOV, 1, 1, R * 2.2);
    const geo = new THREE.SphereGeometry(R, 96, 48);
    geo.scale(-1, 1, 1);
    // Dos esferas: la del frente es la panorámica actual; la otra recibe la siguiente y entra con un fundido.
    const layers = [0, 1].map(() => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x0b1424, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);
      return { mesh, mat, rot: 0 };
    });
    layers[1].mesh.visible = false;
    let front = 0;

    const view = { yaw: 0, pitch: 0, fov: FOV };
    let w = 1, h = 1, raf = 0, dirty = true;
    const touch = () => { dirty = true; };
    const resize = () => {
      w = el.clientWidth || 1; h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      touch();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // Animaciones por canal ('view' = mirada y zoom, 'fade' = fundido). Empezar una nueva en el mismo canal
    // termina la anterior de golpe, así un clic rápido nunca deja la vista a medias.
    const tweens = new Map();
    const finish = (ch) => {
      const tw = tweens.get(ch);
      if (!tw) return;
      tweens.delete(ch);
      tw.fn(1);
      tw.done();
      touch();
    };
    const tween = (ch, dur, fn) => new Promise((done) => {
      finish(ch);
      if (dur <= 0 || reduced()) { fn(1); done(); touch(); return; }
      tweens.set(ch, { t0: performance.now(), dur, fn, done });
      touch();
    });

    const t = new THREE.Vector3(), v = new THREE.Vector3();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (tweens.size) {
        const now = performance.now();
        for (const [ch, tw] of tweens) {
          const k = Math.min(1, (now - tw.t0) / tw.dur);
          tw.fn(k);
          if (k >= 1) { tweens.delete(ch); tw.done(); }
        }
        dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      view.pitch = clamp(view.pitch, -85, 85);
      view.yaw = wrap(view.yaw);
      cam.fov = view.fov;
      cam.updateProjectionMatrix();
      cam.lookAt(dir(view.yaw, view.pitch, t));
      renderer.render(scene, cam);
      const rot = layers[front].rot;
      spots.current.forEach((s, i) => {
        const node = spotEls.current[i];
        if (!node) return;
        dir(s.yaw - rot, s.pitch, v).multiplyScalar(R * 0.9).project(cam);
        const on = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
        node.style.visibility = on ? 'visible' : 'hidden';
        if (on) node.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
      });
    };
    raf = requestAnimationFrame(frame);

    // Arrastrar para mirar (se "agarra" la imagen), rueda o pellizco para acercar, flechas con el teclado.
    const ptrs = new Map();
    let pinch = 0;
    const down = (e) => {
      if (e.target.closest('button')) return;
      el.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      setHint(false);
    };
    const move = (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        p.x = e.clientX; p.y = e.clientY;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) view.fov = clamp(view.fov * (pinch / d), FOV_MIN, FOV_MAX);
        pinch = d;
        touch();
        return;
      }
      const k = view.fov / h;
      view.yaw -= (e.clientX - p.x) * k;
      view.pitch += (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY;
      touch();
    };
    const up = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
    const wheel = (e) => {
      e.preventDefault();
      view.fov = clamp(view.fov + Math.sign(e.deltaY) * 4, FOV_MIN, FOV_MAX);
      touch();
    };
    const key = (e) => {
      const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key];
      if (step) { e.preventDefault(); view.yaw += step[0]; view.pitch += step[1]; setHint(false); touch(); }
      if (e.key === '+' || e.key === '=') { view.fov = clamp(view.fov - 5, FOV_MIN, FOV_MAX); touch(); }
      if (e.key === '-') { view.fov = clamp(view.fov + 5, FOV_MIN, FOV_MAX); touch(); }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', key);

    let aim = null; // hacia dónde caminar en la próxima transición (yaw/pitch de cámara)
    api.current = {
      hasImage: () => !!layers[front].mat.map,
      // Se llama al tocar un salto, antes de cambiar de panorama.
      aim(yaw, pitch) { aim = { yaw: wrap(yaw - layers[front].rot), pitch }; },
      // Primer tramo: girar y acercarse hacia el salto mientras carga la siguiente imagen.
      approach() {
        finish('fade');
        const a = aim;
        aim = null;
        const y0 = view.yaw, p0 = view.pitch, f0 = view.fov;
        if (a) {
          const dy = wrap(a.yaw - y0), p1 = clamp(a.pitch, -30, 15), f1 = Math.max(FOV_MIN, f0 * 0.55);
          return tween('view', T.approach, (k) => {
            const e = inOutCubic(k);
            view.yaw = y0 + dy * e; view.pitch = lerp(p0, p1, e); view.fov = lerp(f0, f1, e);
          });
        }
        const f1 = Math.max(FOV_MIN, f0 - 12);
        return tween('view', T.push, (k) => { view.fov = lerp(f0, f1, outCubic(k)); });
      },
      // Si la siguiente imagen no carga, volver al zoom normal.
      settle() {
        const p0 = view.pitch, f0 = view.fov;
        return tween('view', T.settle, (k) => { const e = outCubic(k); view.fov = lerp(f0, FOV, e); view.pitch = lerp(p0, 0, e); });
      },
      // Segundo tramo: la nueva panorámica entra encima con un fundido y el zoom vuelve a la normalidad.
      reveal(tex, yaw) {
        finish('fade');
        finish('view');
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const A = layers[front];
        if (!A.mat.map) {
          A.mat.map = tex; A.mat.color.set(0xffffff); A.mat.opacity = 0; A.mat.needsUpdate = true;
          A.rot = 0; A.mesh.rotation.y = 0;
          view.yaw = yaw; view.pitch = 0;
          const f0 = Math.min(FOV_MAX, FOV + 18);
          return tween('fade', T.first, (k) => { const e = outCubic(k); A.mat.opacity = e; view.fov = lerp(f0, FOV, e); });
        }
        const B = layers[1 - front];
        B.mat.map?.dispose();
        B.mat.map = tex; B.mat.color.set(0xffffff); B.mat.opacity = 0; B.mat.needsUpdate = true;
        B.rot = wrap(yaw - view.yaw);
        B.mesh.rotation.y = THREE.MathUtils.degToRad(B.rot);
        B.mesh.renderOrder = 1; A.mesh.renderOrder = 0; B.mesh.visible = true;
        const p0 = view.pitch, f0 = view.fov;
        return tween('fade', T.fade, (k) => {
          const e = outCubic(k);
          B.mat.opacity = e;
          view.pitch = lerp(p0, 0, e);
          view.fov = lerp(f0, FOV, e);
          if (k >= 1 && layers[front] === A) {
            A.mesh.visible = false;
            A.mat.map?.dispose(); A.mat.map = null; A.mat.needsUpdate = true;
            front = 1 - front;
          }
        });
      },
      touch,
    };

    return () => {
      cancelAnimationFrame(raf);
      tweens.clear();
      ro.disconnect();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('keydown', key);
      layers.forEach((l) => { l.mat.map?.dispose(); l.mat.dispose(); });
      geo.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      api.current = null;
    };
  }, []);

  // Cargar el panorama pedido, con la transición desde el anterior si ya había uno.
  useEffect(() => {
    const a = api.current;
    if (!a) return undefined;
    if (!src) { setState('error'); return undefined; }
    let alive = true;
    const moving = a.hasImage();
    const release = moving ? null : hold?.(); // la vista anterior (otra capa) sigue visible hasta que entre esta
    setState(moving ? 'moving' : 'loading');
    const slow = moving ? setTimeout(() => { if (alive) setState('loading'); }, T.slowMsg) : 0;
    const walk = moving ? a.approach() : Promise.resolve();
    const tex = new Promise((res, rej) => new THREE.TextureLoader().load(src, res, undefined, rej));
    Promise.all([tex, walk]).then(([tx]) => {
      clearTimeout(slow);
      if (!alive || !api.current) { tx.dispose(); return undefined; }
      setState('moving');
      const shown = api.current.reveal(tx, yaw0);
      release?.();
      return shown.then(() => { if (alive) setState('ready'); });
    }, () => {
      clearTimeout(slow);
      release?.();
      if (!alive) return;
      api.current?.settle();
      setState('error');
    });
    return () => { alive = false; clearTimeout(slow); release?.(); };
  }, [src, yaw0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { api.current?.touch(); }, [hotspots, state]); // ubicar los saltos cuando ya están en pantalla

  const jump = (s) => { api.current?.aim(s.yaw, s.pitch ?? 0); onJump?.(s.to); };

  return (
    <div ref={host} className="pano" tabIndex={0} role="application" aria-busy={state === 'moving' || state === 'loading'} aria-label={`Vista 360°${label ? `: ${label}` : ''}. Arrastra o usa las flechas para mirar.`}>
      {state === 'ready' && hotspots.map((s, i) => (
        <button key={`${src}-${s.to}`} ref={(n) => (spotEls.current[i] = n)} type="button" className="pano-spot" style={{ visibility: 'hidden', '--i': i }} onClick={() => jump(s)}>
          <span className="pano-spot-orb"><Arrow /></span>
          <span>{s.label}</span>
        </button>
      ))}
      {state === 'loading' && <span className="pano-msg">Cargando vista 360°…</span>}
      {state === 'error' && <span className="pano-msg">Esta vista 360° todavía no está disponible.</span>}
      {state === 'nogl' && <span className="pano-msg">Tu navegador no puede mostrar la vista 360°.</span>}
      {state === 'ready' && hint && <span className="pano-msg pano-hint">Arrastra para mirar alrededor</span>}
    </div>
  );
}
