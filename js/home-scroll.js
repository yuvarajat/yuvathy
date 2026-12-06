const scene = document.querySelector('.work-scene');
const grid = scene.querySelector('.work-grid');
const header = document.querySelector('.site-header');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const wide = matchMedia('(min-width: 60rem) and (pointer: fine)');

let frame = 0;
let pinTop = 0;
let runway = 0;

function easeProgress(progress) {
  const t = Math.max(0, Math.min(progress, 1));
  return t * t * (3 - 2 * t);
}

function render() {
  frame = 0;
  if (!motion.matches) return;

  const viewport = window.innerHeight;
  const entry = viewport * .92;
  const { top } = scene.getBoundingClientRect();

  // The panel recedes as it arrives, then expands during its short sticky interval.
  const progress = runway
    ? easeProgress((entry - top) / (entry - pinTop)) - easeProgress((pinTop - top) / runway)
    : 1 - easeProgress((entry - top) / (viewport * .46));

  scene.style.setProperty('--work-scale', (1 - progress * (runway ? .15 : .065)).toFixed(4));
  scene.style.setProperty('--work-shift', `${(progress * (runway ? 24 : 14)).toFixed(2)}px`);
}

function schedule() {
  if (motion.matches && !frame) frame = requestAnimationFrame(render);
}

function measure() {
  const viewport = window.innerHeight;
  pinTop = Math.max(112, Math.ceil(header.getBoundingClientRect().bottom) + 22);
  runway = motion.matches && wide.matches && grid.offsetHeight + pinTop + 32 <= viewport
    ? Math.round(Math.min(184, Math.max(112, viewport * .2)))
    : 0;

  scene.toggleAttribute('data-work-pinned', Boolean(runway));
  scene.style.setProperty('--work-pin-top', `${pinTop}px`);
  scene.style.setProperty('--work-runway', `${runway}px`);
  schedule();
}

window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('pageshow', measure);
motion.addEventListener('change', measure);
wide.addEventListener('change', measure);
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(grid);
measure();
