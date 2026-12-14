const motion = matchMedia('(prefers-reduced-motion: no-preference)');

const workGrid = document.querySelector('.work-grid');
const workImages = [...workGrid.querySelectorAll('.work-image')];
const header = document.querySelector('.site-header');
let workFrame = 0;

function paintWork() {
  workFrame = 0;
  const root = document.documentElement;
  if (!motion.matches) {
    root.removeAttribute('data-work-scroll');
    return;
  }

  const headerEdge = header.getBoundingClientRect().bottom;
  const readingHeight = Math.max(1, window.innerHeight - headerEdge);
  const bounds = workImages.map(image => image.getBoundingClientRect());
  let positionInRow = 0;

  // Follow each photo through the visible reading area below the fixed navigation.
  // Restart the stagger for each row so stacked prints follow their own position.
  bounds.forEach((box, index) => {
    const previous = bounds[index - 1];
    positionInRow = previous && Math.abs(box.top - previous.top) < 1 ? positionInRow + 1 : 0;
    const center = (box.top + box.height / 2 - headerEdge) / readingHeight;
    const start = .69 - positionInRow * .05;
    const progress = Math.max(0, Math.min(1, (start - center) / .39));
    workImages[index].style.setProperty('--work-open', progress.toFixed(4));
  });
  root.toggleAttribute('data-work-scroll', true);
}

function queueWork() {
  if (motion.matches && !workFrame) workFrame = requestAnimationFrame(paintWork);
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) window.addEventListener('scroll', queueWork, { passive: true });
    else window.removeEventListener('scroll', queueWork);
    queueWork();
  }, { rootMargin: '160px 0px' }).observe(workGrid);
} else {
  window.addEventListener('scroll', queueWork, { passive: true });
}
if ('ResizeObserver' in window) {
  const sizes = new ResizeObserver(queueWork);
  sizes.observe(workGrid);
  sizes.observe(header);
}
window.addEventListener('resize', queueWork);
window.addEventListener('pageshow', queueWork);
document.fonts.ready.then(queueWork);
motion.addEventListener('change', paintWork);
paintWork();

function easeProgress(progress) {
  const t = Math.max(0, Math.min(progress, 1));
  return t * t * (3 - 2 * t);
}

const exhibit = document.querySelector('.service-exhibit');
const lift = exhibit.querySelector('.service-lift');
const stories = [...exhibit.querySelectorAll('.service-story')];
const prints = stories.map(story => story.querySelector('.lift-art'));
const liftLayout = matchMedia('(min-width: 22rem) and (min-height: 35rem) and (prefers-reduced-motion: no-preference)');

let exhibitFrame = 0;
let exhibitVisible = true;

function paintExhibit() {
  exhibitFrame = 0;
  if (!exhibitVisible || !motion.matches) return;

  const bounds = stories.map(story => story.getBoundingClientRect());
  if (liftLayout.matches) {
    const stage = lift.getBoundingClientRect();
    const center = stage.top + stage.height / 2;
    const stops = bounds.map(box => box.top + box.height / 2);
    let floor = 0;
    for (let index = 1; index < stops.length; index++) {
      floor += easeProgress((center - stops[index - 1]) / (stops[index] - stops[index - 1]));
    }
    [...lift.children].forEach((panel, index) => {
      const offset = index - floor;
      panel.style.visibility = Math.abs(offset) >= 1 ? 'hidden' : 'visible';
      panel.style.transform = `translateY(${(offset * 100).toFixed(2)}%) rotateX(${(-offset * 24).toFixed(2)}deg) scale(${1 - Math.min(1, Math.abs(offset)) * .08})`;
    });
  } else {
    bounds.forEach((box, index) => {
      if (box.bottom < 0 || box.top > innerHeight) return;
      const entry = 1 - easeProgress((innerHeight - box.top) / Math.min(innerHeight * .48, box.height * 1.4));
      prints[index].style.setProperty('--lift-rise', `${(entry * 35).toFixed(2)}%`);
      prints[index].style.setProperty('--lift-pitch', `${(-entry * 22).toFixed(2)}deg`);
    });
  }
}

function queueExhibit() {
  if (motion.matches && exhibitVisible && !exhibitFrame) exhibitFrame = requestAnimationFrame(paintExhibit);
}

function setLiftLayout() {
  const staged = liftLayout.matches;
  if (staged && !lift.childElementCount) {
    lift.replaceChildren(...prints.map(print => {
      const copy = print.cloneNode(true);
      copy.removeAttribute('style');
      return copy;
    }));
  }
  lift.hidden = !staged;
  exhibit.classList.toggle('has-lift', staged);
  queueExhibit();
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    exhibitVisible = entry.isIntersecting;
    queueExhibit();
  }, { rootMargin: '160px 0px' }).observe(exhibit);
}
window.addEventListener('scroll', queueExhibit, { passive: true });
window.addEventListener('resize', queueExhibit);
window.addEventListener('pageshow', queueExhibit);
document.fonts.ready.then(queueExhibit);
liftLayout.addEventListener('change', setLiftLayout);
motion.addEventListener('change', setLiftLayout);
setLiftLayout();
