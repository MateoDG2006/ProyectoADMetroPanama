import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useJson } from './assets.js';

// Maqueta 3D de una estación (public/model/<tipo>.glb, exportado con Web/scripts/modelo3d.py).
// public/model/<tipo>.json trae:
//   areas:  puntos de cada área (coordenadas glTF)
//   layers: grupos de piezas que se pueden ocultar (techo, muros, niveles de arriba, trenes)
//   levels: botones "Ver hasta el nivel" con la altura de corte de cada uno
const V3 = THREE.Vector3;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const san = (n) => THREE.PropertyBinding.sanitizeNodeName(n);

// .json viejos (un solo botón "Ocultar techo") -> capas
const layersOf = (meta) => meta?.layers
  ?? (meta?.hide?.nodes?.length ? [{ id: 'hide', label: meta.hide.label, nodes: meta.hide.nodes, hidden: !!meta.hide.hidden }] : []);

export default function Modelo3D({ src, name }) {
  const meta = useJson(src);
  const host = useRef();
  const api = useRef(null);
  const spotEls = useRef([]);
  const [state, setState] = useState('loading'); // loading | ready | error | nogl
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(null);
  const [off, setOff] = useState({}); // id de capa -> oculta
  const [cut, setCut] = useState(null); // altura de corte (y glTF) o null = sin corte
  const [range, setRange] = useState(null); // [min, max] de la altura del modelo
  const [panel, setPanel] = useState(false); // panel de capas abierto (móvil)
  const [hint, setHint] = useState(true);

  const layers = layersOf(meta);
  const levels = meta?.levels ?? [];

  useEffect(() => {
    if (meta) setOff(Object.fromEntries(layersOf(meta).map((l) => [l.id, !!l.hidden])));
  }, [meta]);

  useEffect(() => {
    if (meta === false) { setState('error'); return undefined; }
    if (!meta) return undefined;
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setState('nogl');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    el.prepend(renderer.domElement);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a1830');
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.9;
    scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x2a3a54, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(0.6, 1, 0.8);
    scene.add(sun);

    const cam = new THREE.PerspectiveCamera(45, 1, 0.5, 5000);
    const controls = new OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 1.2;
    controls.panSpeed = 1;
    controls.zoomToCursor = true; // la rueda acerca hacia donde apunta el mouse
    controls.screenSpacePanning = true;
    controls.listenToKeyEvents(window); // flechas: mover
    controls.keyPanSpeed = 20;
    const stopHint = () => setHint(false);
    controls.addEventListener('start', stopHint);

    // corte por altura: se dibuja solo lo que está por debajo de y = cut
    const clip = new THREE.Plane(new V3(0, -1, 0), 1e6);
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const isShown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

    let w = 1, h = 1, raf = 0, R = 100, tw = null, home = null, box = null, coreBox = null, model = null;
    const layerNodes = {}; // id -> [Object3D]
    const resize = () => {
      w = el.clientWidth || 1; h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const draco = new DRACOLoader().setDecoderPath('/draco/');
    const loader = new GLTFLoader().setDRACOLoader(draco);
    let alive = true;
    loader.load(meta.model, (gltf) => {
      if (!alive) return;
      model = gltf.scene;
      scene.add(model);
      const byName = {};
      model.traverse((o) => {
        byName[o.name] = o;
        [].concat(o.material ?? []).forEach((m) => {
          // vidrios: transparencia simple en vez de transmisión (que obliga a dibujar la escena dos veces)
          if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.35); m.depthWrite = false; }
          m.clippingPlanes = [clip];
          // texturas nítidas en pisos y muros vistos de lado
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach((k) => { if (m[k]) m[k].anisotropy = maxAniso; });
        });
      });
      layersOf(meta).forEach((l) => {
        layerNodes[l.id] = l.nodes.map((n) => byName[san(n)] ?? byName[n]).filter(Boolean);
      });
      api.current.applyLayers();

      box = new THREE.Box3().setFromObject(model);
      // la vista inicial encuadra la estación (los puntos de las áreas), no los trenes ni los túneles,
      // que se salen mucho de los andenes
      const core = new THREE.Box3();
      (meta.areas ?? []).forEach((a) => core.expandByPoint(new V3(a.pos[0], a.pos[1], a.pos[2])));
      if (core.isEmpty()) core.copy(box);
      else {
        const ext = core.getSize(new V3());
        const m = Math.max(ext.x, ext.z) * 0.18 + 4;
        core.min.set(core.min.x - m, Math.max(box.min.y, core.min.y - 6), core.min.z - m);
        core.max.set(core.max.x + m, Math.min(box.max.y, core.max.y + 4), core.max.z + m);
      }
      coreBox = core;
      const ctr = core.getCenter(new V3());
      R = core.getSize(new V3()).length() / 2;
      home = { target: ctr.clone(), pos: ctr.clone().add(new V3(0.5, 0.75, 0.85).normalize().multiplyScalar(R * 1.35)) };

      if (meta.ground) {
        // suelo de la calle, para no ver la estación flotando
        const g = new THREE.Mesh(
          new THREE.CircleGeometry(R * 3, 64).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: '#33414f', roughness: 1, metalness: 0 }),
        );
        g.position.set(ctr.x, box.min.y - 0.05, ctr.z);
        g.material.clippingPlanes = [];
        scene.add(g);
        const grid = new THREE.GridHelper(R * 4, 80, 0x4a5a6c, 0x3b4a5a);
        grid.position.set(ctr.x, box.min.y - 0.02, ctr.z);
        scene.add(grid);
        controls.maxPolarAngle = Math.PI * 0.495; // no pasar por debajo del suelo
      } else {
        controls.maxPolarAngle = Math.PI * 0.97; // estación subterránea: se puede mirar desde abajo
      }
      controls.minDistance = R * 0.01;
      controls.maxDistance = box.getSize(new V3()).length() * 1.6;
      cam.near = R / 2000; cam.far = R * 30;
      cam.updateProjectionMatrix();
      cam.position.copy(home.pos);
      controls.target.copy(home.target);
      setRange([+box.min.y.toFixed(2), +box.max.y.toFixed(2)]);
      setState('ready');
    }, (e) => { if (e.total) setProgress(e.loaded / e.total); }, () => { if (alive) setState('error'); });

    const v = new V3();
    const lim = new V3();
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (tw) {
        const k = ease(Math.min(1, (now - tw.t0) / tw.ms));
        cam.position.lerpVectors(tw.fromP, tw.toP, k);
        controls.target.lerpVectors(tw.fromT, tw.toT, k);
        if (k >= 1) tw = null;
      }
      controls.update();
      // que el centro de giro no se escape lejos de la estación
      if (box && !tw) {
        lim.copy(controls.target).clamp(box.min, box.max);
        if (!lim.equals(controls.target)) {
          const d = lim.sub(controls.target);
          controls.target.add(d);
          cam.position.add(d);
        }
      }
      renderer.render(scene, cam);
      (meta.areas ?? []).forEach((a, i) => {
        const n = spotEls.current[i];
        if (!n) return;
        v.set(a.pos[0], a.pos[1], a.pos[2]);
        const cutOff = api.current && v.y - 1.6 > api.current.cutY;
        v.project(cam);
        const on = !cutOff && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
        n.style.visibility = on ? 'visible' : 'hidden';
        if (on) n.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
      });
    };
    raf = requestAnimationFrame(frame);

    const fly = (toP, toT, ms = 900) => { tw = { fromP: cam.position.clone(), fromT: controls.target.clone(), toP, toT, t0: performance.now(), ms }; };

    // doble clic: acercarse y girar alrededor de ese punto
    const onDbl = (e) => {
      if (!model) return;
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObject(model, true).find((x) => x.object.visible && clip.distanceToPoint(x.point) >= 0 && isShown(x.object));
      if (!hit) return;
      setHint(false);
      const dir = cam.position.clone().sub(controls.target).normalize();
      const dist = Math.min(cam.position.distanceTo(hit.point), R * 0.25);
      fly(hit.point.clone().add(dir.multiplyScalar(Math.max(dist * 0.6, R * 0.03))), hit.point.clone(), 700);
    };
    renderer.domElement.addEventListener('dblclick', onDbl);

    api.current = {
      cutY: Infinity,
      off: {},
      applyLayers() {
        Object.entries(layerNodes).forEach(([id, nodes]) => nodes.forEach((o) => { o.visible = !this.off[id]; }));
      },
      setLayers(o) { this.off = o; this.applyLayers(); },
      setCut(y) { this.cutY = y ?? Infinity; clip.constant = y ?? 1e6; },
      focus(a) {
        const t = new V3(a.pos[0], a.pos[1], a.pos[2]);
        const dir = cam.position.clone().sub(controls.target);
        dir.y = Math.max(dir.y, dir.length() * 0.45);
        fly(t.clone().add(dir.normalize().multiplyScalar(R * 0.3)), t);
      },
      home() { if (home) fly(home.pos.clone(), home.target.clone()); },
      view(kind) {
        if (!coreBox) return;
        const c = coreBox.getCenter(new V3());
        if (kind === 'top') fly(c.clone().add(new V3(0, R * 1.5, R * 0.02)), c);
        if (kind === 'side') fly(c.clone().add(new V3(0, R * 0.12, R * 1.25)), c);
        if (kind === 'below') fly(c.clone().add(new V3(R * 0.35, -R * 0.7, R * 0.6)), c);
      },
    };

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('dblclick', onDbl);
      controls.removeEventListener('start', stopHint);
      controls.stopListenToKeyEvents();
      controls.dispose();
      draco.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => { Object.values(m).forEach((x) => x?.isTexture && x.dispose()); m.dispose(); });
      });
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [meta]);

  useEffect(() => { api.current?.setLayers(off); }, [off, state]);
  useEffect(() => { api.current?.setCut(cut); }, [cut, state]);

  const areas = meta?.areas ?? [];
  const cur = areas.find((a) => a.id === active);
  const pick = (a) => { setActive(a.id); setHint(false); api.current?.focus(a); };
  // botones de nivel: cortan justo debajo del piso siguiente, para ver ese nivel desde arriba
  const cutLevel = levels.findIndex((lv) => (lv.cut ?? null) === cut);
  const underground = meta && !meta.ground;
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  return (
    <div ref={host} className="model3d" aria-label={`Maqueta 3D de la ${meta?.label?.toLowerCase() ?? 'estación'}${name ? `: ${name}` : ''}`}>
      {state === 'ready' && areas.map((a, i) => (
        <button key={a.id} ref={(n) => (spotEls.current[i] = n)} type="button" style={{ visibility: 'hidden' }}
          className={`m3d-spot${a.id === active ? ' on' : ''}`} onClick={() => pick(a)} aria-label={a.label}>
          <span className="m3d-num">{i + 1}</span>
          <span className="m3d-label">{a.label}</span>
        </button>
      ))}

      {state === 'ready' && (
        <>
          <ol className="m3d-list" aria-label="Áreas de la estación">
            {areas.map((a, i) => (
              <li key={a.id}>
                <button type="button" aria-pressed={a.id === active} onClick={() => pick(a)}>
                  <span className="m3d-num">{i + 1}</span>{a.label}
                </button>
              </li>
            ))}
          </ol>

          <div className={`m3d-layers${panel ? ' open' : ''}`} role="group" aria-label="Partes visibles">
            {layers.length > 0 && (
              <>
                <span className="eyebrow">MOSTRAR</span>
                {layers.map((l) => (
                  <label key={l.id} className="m3d-check">
                    <input type="checkbox" checked={!off[l.id]} onChange={(e) => setOff((o) => ({ ...o, [l.id]: !e.target.checked }))} />
                    <span className="m3d-box" aria-hidden="true" />{l.label}
                  </label>
                ))}
              </>
            )}
            {range && (
              <>
                <span className="eyebrow">VER HASTA EL NIVEL</span>
                {levels.length > 1 && (
                  <div className="m3d-levels">
                    {levels.map((lv, i) => (
                      <button key={lv.label} type="button" className="pill" aria-pressed={cutLevel === i} onClick={() => setCut(lv.cut ?? null)}>{lv.label}</button>
                    ))}
                  </div>
                )}
                <label className="m3d-range">
                  <span>Altura de corte</span>
                  <input type="range" min={range[0]} max={range[1] + 0.5} step="0.1" value={cut ?? range[1] + 0.5}
                    onChange={(e) => { const y = +e.target.value; setCut(y >= range[1] + 0.5 ? null : y); }}
                    aria-valuetext={cut == null ? 'Sin corte' : `${(cut - range[0]).toFixed(1)} sobre el punto más bajo`} />
                </label>
              </>
            )}
          </div>

          <div className="m3d-tools">
            <button type="button" className="pill" onClick={() => { setActive(null); api.current?.home(); }}>Vista general</button>
            <button type="button" className="pill" onClick={() => api.current?.view('top')}>Planta</button>
            <button type="button" className="pill" onClick={() => api.current?.view('side')}>Lateral</button>
            {underground && <button type="button" className="pill" onClick={() => api.current?.view('below')}>Desde abajo</button>}
            <button type="button" className="pill m3d-layers-btn" aria-expanded={panel} onClick={() => { setPanel((x) => !x); setHint(false); }}>Capas</button>
          </div>
          {cur && (
            <div className="m3d-card fadein" key={cur.id} role="status">
              <strong>{cur.label}</strong>
              <p>{cur.desc}</p>
            </div>
          )}
          {hint && (
            <span className="pano-msg pano-hint m3d-hint">
              {touch
                ? 'Arrastra para girar · dos dedos para mover y acercar'
                : 'Arrastra para girar · clic derecho para mover · rueda para acercar hacia el cursor · doble clic para centrar ahí'}
            </span>
          )}
        </>
      )}
      {state === 'loading' && <span className="pano-msg">Cargando maqueta 3D… {progress > 0 ? `${Math.round(progress * 100)} %` : ''}</span>}
      {state === 'error' && <span className="pano-msg">La maqueta 3D de esta estación todavía no está disponible.</span>}
      {state === 'nogl' && <span className="pano-msg">Tu navegador no puede mostrar la maqueta 3D.</span>}
    </div>
  );
}
