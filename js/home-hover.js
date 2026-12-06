const pointerMotion = window.matchMedia(
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
);

let surface;
let pointerX;
let pointerY;
let frame;

function paintPointer() {
  frame = undefined;
  if (!surface) return;

  const { left, top, width, height } = surface.getBoundingClientRect();
  if (!width || !height) return;

  const x = Math.min(1, Math.max(0, (pointerX - left) / width));
  const y = Math.min(1, Math.max(0, (pointerY - top) / height));
  surface.style.setProperty('--hover-x', `${Math.round(x * 100)}%`);
  surface.style.setProperty('--hover-y', `${Math.round(y * 100)}%`);

  if (surface.classList.contains('work-card-link')) {
    const panX = (x * 2 - 1) * Math.min(12, width * .024);
    const panY = (y * 2 - 1) * Math.min(8, width * .015);
    surface.style.setProperty('--hover-pan-x', `${panX.toFixed(1)}px`);
    surface.style.setProperty('--hover-pan-y', `${panY.toFixed(1)}px`);
  }
}

function schedulePaint() {
  if (surface && frame === undefined) frame = requestAnimationFrame(paintPointer);
}

function trackPointer(event) {
  if (!pointerMotion.matches || event.pointerType === 'touch') return;

  surface = event.currentTarget;
  pointerX = event.clientX;
  pointerY = event.clientY;
  schedulePaint();
}

function stopTracking(event) {
  if (event?.currentTarget && event.currentTarget !== surface) return;

  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
  surface = undefined;
}

document.querySelectorAll(
  '.home-page .work-card-link, .home-page .home-services .service-core, .home-page .button, .home-page .contact-link'
).forEach(element => {
  element.addEventListener('pointerenter', trackPointer);
  element.addEventListener('pointermove', trackPointer, { passive: true });
  element.addEventListener('pointerleave', stopTracking);
  element.addEventListener('pointercancel', stopTracking);
});

window.addEventListener('scroll', schedulePaint, { passive: true });
window.addEventListener('resize', schedulePaint);
pointerMotion.addEventListener('change', () => stopTracking());
