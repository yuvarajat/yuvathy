const showcase = document.querySelector('.product-showcase');
const track = showcase.querySelector('.product-track');
const stage = showcase.querySelector('.showcase-stage');
const controls = showcase.querySelector('.product-controls');
const buttons = Array.from(controls.querySelectorAll('button'));
const panels = buttons.map(button => document.getElementById(button.getAttribute('aria-controls')));
const screens = showcase.querySelectorAll('.product-screen');
const caption = showcase.querySelector('figcaption');
const liveCaption = caption.textContent;
const header = document.querySelector('.site-header');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

let active = -1;
let scrollIndex = -1;
let frame = 0;
let visible = true;
let pinTop = 0;
let runway = 0;

function show(index) {
  if (index === active) return;
  active = index;
  buttons.forEach((button, i) => {
    const selected = i === index;
    button.setAttribute('aria-pressed', String(selected));
    panels[i].inert = !selected;
    panels[i].classList.toggle('is-current', selected);
    screens[i].classList.toggle('is-current', selected);
  });
  caption.textContent = index === 0 ? liveCaption : buttons[index].textContent + ' · Interface concept';
}

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function render() {
  frame = 0;
  if (!motion.matches || !visible) return;
  const top = track.getBoundingClientRect().top;
  const entry = window.innerHeight * .92;
  const open = clamp((entry - top) / Math.max(1, entry - pinTop));
  const eased = open * open * (3 - 2 * open);
  stage.style.setProperty('--lid-angle', ((1 - eased) * -72).toFixed(2) + 'deg');

  // Continue the backdrop's movement through the whole pinned sequence.
  const progress = runway ? clamp((pinTop - top) / runway) : 0;
  const sceneProgress = runway ? open * .2 + progress * .8 : clamp((entry - top) / (entry + window.innerHeight * .25));
  stage.style.setProperty('--scene-progress', sceneProgress.toFixed(4));

  // A manual selection stays put until the visitor scrolls to the next product.
  if (runway) {
    const index = Math.min(buttons.length - 1, Math.floor(progress * buttons.length));
    if (scrollIndex !== index && !panels[active].contains(document.activeElement)) {
      scrollIndex = index;
      show(index);
    }
  }
}

function queueRender() {
  if (visible && motion.matches && !frame) frame = requestAnimationFrame(render);
}

function measure() {
  const viewport = window.innerHeight;
  const height = stage.offsetHeight;
  const headerBottom = Math.ceil(header.getBoundingClientRect().bottom);
  const available = viewport - headerBottom;
  pinTop = headerBottom + Math.max(18, Math.round((available - height) / 2));
  runway = motion.matches && height + 40 <= available ? Math.round(viewport * .96) : 0;
  showcase.toggleAttribute('data-pinned', runway > 0);
  track.style.setProperty('--product-pin', pinTop + 'px');
  track.style.setProperty('--product-runway', runway + 'px');
  queueRender();
}

controls.hidden = false;
showcase.setAttribute('data-interactive', '');
show(0);
buttons.forEach((button, index) => button.addEventListener('click', () => show(index)));
window.addEventListener('scroll', queueRender, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('pageshow', measure);
motion.addEventListener('change', measure);
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  observer.observe(header);
}
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    queueRender();
  }, { rootMargin: '20% 0px' }).observe(track);
}
measure();
