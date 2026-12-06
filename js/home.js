const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');

if (motion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      reveal.unobserve(entry.target);
      if (!motion.matches || document.documentElement.dataset.input === 'keyboard') return;

      const animation = entry.target.animate(
        [{ opacity: .5, transform: 'translateY(18px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 680, easing: 'cubic-bezier(.21,.75,.25,1)' }
      );
      entry.target.addEventListener('focusin', () => animation.cancel(), { once: true });
    });
  }, { threshold: .12 });
  document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element));
}

const soundToggle = document.querySelector('.sound-toggle');
const BrowserAudioContext = window.AudioContext || window.webkitAudioContext;
let soundContext;

function playTone(notes) {
  if (soundToggle.getAttribute('aria-pressed') !== 'true' || soundContext?.state !== 'running') return;

  notes.forEach((frequency, index) => {
    const start = soundContext.currentTime + index * .034;
    const end = start + .15;
    const tone = soundContext.createOscillator();
    const gain = soundContext.createGain();
    tone.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(.035, start + .02);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    tone.connect(gain);
    gain.connect(soundContext.destination);
    tone.start(start);
    tone.stop(end);
    tone.addEventListener('ended', () => { tone.disconnect(); gain.disconnect(); }, { once: true });
  });
}

if (BrowserAudioContext) {
  soundToggle.hidden = false;
  soundToggle.addEventListener('click', async () => {
    const enable = soundToggle.getAttribute('aria-pressed') !== 'true';
    soundToggle.setAttribute('aria-pressed', String(enable));
    if (!enable) return;

    try {
      soundContext ??= new BrowserAudioContext();
      await soundContext.resume();
      playTone([523.25, 659.25]);
    } catch {
      soundToggle.setAttribute('aria-pressed', 'false');
    }
  });
}

const conceptLibrary = document.querySelector('.concept-library');
const filterBar = conceptLibrary.querySelector('.concept-filters');
const groups = [...conceptLibrary.querySelectorAll('.concept-group')];
const status = conceptLibrary.querySelector('[data-concept-status]');

function filterConcepts(selected, activeButton) {
  let count = 0;
  groups.forEach(group => {
    group.hidden = selected !== null && group !== selected;
    if (!group.hidden) count += group.querySelectorAll('li').length;
  });
  filterBar.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button === activeButton));
  });
  status.textContent = count === 1 ? '1 website concept shown' : `${count} website concepts shown`;
  playTone([440]);
}

[null, ...groups].forEach(group => {
  const filter = document.createElement('button');
  filter.type = 'button';
  filter.textContent = group ? group.querySelector('h3').textContent : 'All categories';
  filter.setAttribute('aria-pressed', String(group === null));
  filter.addEventListener('click', () => filterConcepts(group, filter));
  filterBar.append(filter);
});
filterBar.hidden = false;

conceptLibrary.addEventListener('toggle', () => {
  if (conceptLibrary.open) playTone([392, 523.25]);
});
