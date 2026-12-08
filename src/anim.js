import { useLayoutEffect } from 'react';
import { animate, createScope, onScroll, stagger, svg, utils } from 'animejs';

// Animaciones de toda la plataforma con anime.js. Un solo lugar define qué se anima en cada página.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Elementos que entran (suben + aparecen) al cargar la página o al llegar con el scroll.
const REVEAL = [
  '.problema-title > *', '.stat', '.timeline h2', '.timeline li', '.problema-cta',
  '.section-head > *', '.seg', '.viewer', '.zone-card',
  '.ben-hero-content > *', '.ben-card', '.ben-source', '.ben-quote', '.ben-about > *', '.ben-footer',
  '.hero > *', '.search', '.legend',
].join(',');

// Corre fn dentro de un scope de anime.js sobre root; al desmontar o cambiar deps se revierte todo.
export function useAnime(root, fn, deps) {
  useLayoutEffect(() => {
    if (!root.current || reduced()) return;
    const el = root.current;
    const scope = createScope({ root: el }).add(() => fn(el));
    return () => scope.revert();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

// Entrada en cascada: lo visible al cargar entra seguido; lo de abajo, al aparecer con el scroll.
export function reveal(root) {
  const els = [...root.querySelectorAll(REVEAL)];
  if (!els.length) return;
  utils.set(els, { opacity: 0, y: 28 });
  const fold = innerHeight;
  const above = els.filter((el) => el.getBoundingClientRect().top < fold);
  animate(above, { opacity: 1, y: 0, duration: 800, delay: stagger(70, { start: 120 }), ease: 'outExpo' });
  els.filter((el) => !above.includes(el)).forEach((el) =>
    animate(el, { opacity: 1, y: 0, duration: 800, ease: 'outExpo', autoplay: onScroll({ target: el }) }));
}

// Detalles por página: menú, contadores en las cifras e íconos que se dibujan.
export function flourishes(root) {
  const links = root.querySelectorAll('.nav-links a, .nav-cta, .nav-logo, .nav-brand');
  if (links.length) animate(links, { opacity: [0, 1], y: [-12, 0], duration: 600, delay: stagger(50), ease: 'outQuad' });

  root.querySelectorAll('.stat-value > span').forEach((el) => {
    const m = el.textContent.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!m || +m[2] === 0) return;
    const [, pre, num, post] = m, dec = (num.split('.')[1] ?? '').length, n = { v: 0 };
    animate(n, {
      v: +num, duration: 1600, ease: 'outExpo', autoplay: onScroll({ target: el }),
      onUpdate: () => { el.textContent = pre + n.v.toFixed(dec) + post; },
      onComplete: () => { el.textContent = pre + num + post; },
    });
  });

  const icons = root.querySelectorAll('.ben-card svg :is(path, circle)');
  if (icons.length) animate(svg.createDrawable(icons), { draw: ['0 0', '0 1'], duration: 1400, delay: stagger(40, { start: 300 }), ease: 'inOutQuad' });
}
