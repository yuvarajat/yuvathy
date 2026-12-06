const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.mobile-menu');
const desktop = document.querySelector('.desktop-nav');
const mobileBreakpoint = window.matchMedia('(min-width: 768px)');
const root = document.documentElement;
const reducedMenuMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
Array.from(menu.children).forEach((item, index) => item.style.setProperty('--menu-order', index));
root.dataset.input = 'pointer';

function setInput(type) {
  if (root.dataset.input !== type) root.dataset.input = type;
}
document.addEventListener('pointerdown', () => setInput('pointer'), true);
document.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) setInput('pointer');
}, { passive: true });
document.addEventListener('keydown', () => setInput('keyboard'), true);

function setMenu(open, restoreFocus = false) {
  const bounds = toggle.getBoundingClientRect();
  menu.style.setProperty('--menu-x', (bounds.left + bounds.width / 2) + 'px');
  menu.style.setProperty('--menu-y', (bounds.top + bounds.height / 2) + 'px');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menu.classList.toggle('is-open', open);
  menu.inert = !open;
  document.body.classList.toggle('menu-open', open);
  document.querySelector('main').inert = open;
  document.querySelector('footer').inert = open;
  if (open && (root.dataset.input === 'keyboard' || reducedMenuMotion.matches)) {
    menu.querySelector('a').focus({ preventScroll: true });
  }
  if (restoreFocus) toggle.focus({ preventScroll: true });
}

toggle.addEventListener('click', event => {
  if (event.detail === 0) root.dataset.input = 'keyboard';
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  setMenu(open, !open);
});
menu.addEventListener('transitionend', event => {
  if (event.target === menu && event.propertyName === 'clip-path' &&
      toggle.getAttribute('aria-expanded') === 'true' && document.activeElement === toggle) {
    menu.querySelector('a').focus({ preventScroll: true });
  }
});
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (toggle.getAttribute('aria-expanded') !== 'true') return;
  if (event.key === 'Escape') setMenu(false, true);
  if (event.key === 'Tab') {
    const controls = [toggle, ...menu.querySelectorAll('a')];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }
});
mobileBreakpoint.addEventListener('change', event => {
  if (event.matches) {
    const wasOpen = toggle.getAttribute('aria-expanded') === 'true';
    setMenu(false);
    if (wasOpen) desktop.querySelector('a').focus({ preventScroll: true });
  }
});

// Native details keep their immediate layout and keyboard behavior; only pointer-opened answers fade.
document.querySelectorAll('.contact-next-step, .faq-list details').forEach(details => {
  let fadeOnOpen = false;
  let answerAnimations = [];
  details.addEventListener('keydown', () => {
    fadeOnOpen = false;
    answerAnimations.forEach(animation => animation.cancel());
  });
  details.querySelector('summary').addEventListener('click', event => {
    fadeOnOpen = event.detail > 0 && !details.open;
  });
  details.addEventListener('toggle', () => {
    answerAnimations.forEach(animation => animation.cancel());
    answerAnimations = [];
    if (details.open && fadeOnOpen) {
      const styles = getComputedStyle(root);
      details.querySelectorAll(':scope > p').forEach(answer => {
        answerAnimations.push(answer.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: parseFloat(styles.getPropertyValue('--motion-fade')),
          easing: styles.getPropertyValue('--curve').trim()
        }));
      });
    }
    fadeOnOpen = false;
  });
});

// Determine the current section from the viewport, including sections with no navigation link.
// Read all geometry before writing attributes, and schedule work only when the page changes.
const navigationGroups = [
  { links: [...desktop.querySelectorAll('a')], sections: [...document.querySelectorAll('main > section[id]')] },
  { links: [...document.querySelectorAll('.article-toc a')], sections: [...document.querySelectorAll('.article-content section[id]')] },
  { links: [...document.querySelectorAll('.legal-nav a')], sections: [...document.querySelectorAll('.legal-document section')] }
].map(group => ({
  ...group,
  links: group.links.filter(link => link.hash && link.pathname === location.pathname),
  current: undefined
})).filter(group => group.links.length && group.sections.length);

let navigationFrame = 0;
function updateNavigation() {
  navigationFrame = 0;
  const readingLine = Math.min(innerHeight * .3, 220);
  const atEnd = scrollY + innerHeight >= root.scrollHeight - 2;
  const selections = navigationGroups.map(group => {
    const sections = group.sections.map(section => ({ section, top: section.getBoundingClientRect().top }));
    const currentSection = atEnd ? sections.at(-1)?.section : sections.filter(item => item.top <= readingLine).at(-1)?.section;
    return group.links.find(link => link.hash === `#${currentSection?.id}`) || null;
  });
  navigationGroups.forEach((group, index) => {
    const current = selections[index];
    if (group.current === current) return;
    group.current = current;
    group.links.forEach(link => {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  });
}
function queueNavigation() {
  if (navigationGroups.length && !navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
}
window.addEventListener('scroll', queueNavigation, { passive: true });
window.addEventListener('resize', queueNavigation, { passive: true });
window.addEventListener('pageshow', queueNavigation);
document.addEventListener('toggle', queueNavigation, true);
document.fonts.ready.then(queueNavigation);
queueNavigation();

// Keep the source headings intact. Only split a title while its entrance is playing.
if ('IntersectionObserver' in window && 'animate' in Element.prototype) {
  const motionPreference = matchMedia('screen and (prefers-reduced-motion: no-preference)');
  const playing = new Set();

  function finishReveals() {
    for (const animation of playing) animation.cancel();
    playing.clear();
  }

  function play(target, frames, timing) {
    const animation = target.animate(frames, {
      easing: 'cubic-bezier(.18,.78,.23,1)',
      fill: 'backwards',
      ...timing
    });
    playing.add(animation);
    return animation.finished.catch(() => {}).finally(() => playing.delete(animation));
  }

  async function revealWords(heading) {
    const hasName = heading.hasAttribute('aria-label') || heading.hasAttribute('aria-labelledby');
    if (!hasName) heading.setAttribute('aria-label', heading.innerText.replace(/\s+/g, ' ').trim());
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
    }

    const words = [];
    const runs = nodes.map(node => {
      const run = document.createElement('span');
      for (const token of node.data.match(/\s+|\S+/gu)) {
        if (!token.trim()) {
          run.append(token);
          continue;
        }
        const word = document.createElement('span');
        word.className = 'title-word';
        word.textContent = token;
        words.push(word);
        run.append(word);
      }
      node.replaceWith(run);
      return { run, node };
    });

    // Long headings finish within the same short reading beat as a two-word title.
    const stagger = Math.min(72, 320 / Math.max(1, words.length - 1));
    try {
      await Promise.all(words.map((word, index) => play(word, [
        { opacity: .46, top: '.3em' },
        { opacity: 1, top: '0em' }
      ], { duration: 420, delay: index * stagger })));
    } finally {
      for (const { run, node } of runs) run.replaceWith(node);
      if (!hasName) heading.removeAttribute('aria-label');
    }
  }

  function canReveal(title) {
    return motionPreference.matches && root.dataset.input !== 'keyboard' && !title.matches(':focus-within');
  }
  const titleObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const title = entry.target;
      const { top, bottom, height } = entry.boundingClientRect;
      const oversized = height > (innerHeight - 88) * .75;
      // Arriving from below gets a stagger. A heading passed by an anchor jump or
      // entering again at the top is presented immediately in its final position.
      const skip = oversized || bottom < 0 || (entry.isIntersecting && top < 0);
      if (!skip && entry.intersectionRatio < .55) continue;
      titleObserver.unobserve(title);
      title.classList.remove('title-awaiting');
      if (!skip && canReveal(title)) revealWords(title);
    }
  }, { rootMargin: '0px 0px -88px 0px', threshold: [0, .55] });

  const titles = [...document.querySelectorAll('main h1, main h2, .work-copy h3, .story-copy h3')];
  const boxes = titles.map(title => title.getBoundingClientRect());
  for (const [index, title] of titles.entries()) {
    const { top, height } = boxes[index];
    if (height > (innerHeight - 88) * .75 || !height) continue;
    if (top + height * .55 >= innerHeight - 88) {
      title.classList.add('title-awaiting');
      titleObserver.observe(title);
    } else if (title.matches('h1') && top >= 0 && canReveal(title)) {
      revealWords(title);
    }
  }

  const supportingCopy = document.querySelectorAll([
    '.story-copy p', '.about-copy > p', '.contact-copy > p', '.section-heading > p',
    '.digital-section-intro p', '.delivery-card h3', '.compliance-service-card h3',
    '.career-benefits-title', '.career-benefits > li'
  ].join(','));
  const copyObserver = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      copyObserver.unobserve(target);
      if (!motionPreference.matches || root.dataset.input === 'keyboard' || target.matches(':focus-within')) continue;
      play(target, [
        { opacity: .36, transform: 'translateY(.65em)' },
        { opacity: 1, transform: 'none' }
      ], { duration: 530 });
    }
  }, { rootMargin: '0px 0px -3% 0px' });
  supportingCopy.forEach(target => copyObserver.observe(target));

  document.addEventListener('keydown', finishReveals, true);
  document.addEventListener('focusin', finishReveals);
  window.addEventListener('beforeprint', finishReveals);
  motionPreference.addEventListener('change', finishReveals);
}
