// Apply the saved palette before the body paints. The stylesheet's media query
// also gives visitors their device theme when JavaScript is unavailable.
(() => {
  const key = 'yuvathy-theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const palette = document.querySelector('#dark-palette');
  const chrome = document.querySelector('meta[name="theme-color"]');
  const choices = ['system', 'light', 'dark'];
  let preference = 'system';
  let select;

  function apply(value) {
    preference = choices.includes(value) ? value : 'system';
    const dark = preference === 'system' ? system.matches : preference === 'dark';
    palette.media = preference === 'system' ? system.media : (dark ? 'all' : 'not all');
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    chrome.media = 'all';
    chrome.content = dark ? '#111426' : '#ffffff';
    if (select) select.value = preference;
  }

  try {
    preference = localStorage.getItem(key);
  } catch {
    // The control still works for the current page when storage is unavailable.
  }
  apply(preference);

  system.addEventListener('change', () => {
    if (preference === 'system') apply('system');
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });

  document.addEventListener('DOMContentLoaded', () => {
    select = document.querySelector('.theme-picker select');
    select.value = preference;
    select.closest('label').hidden = false;
    select.addEventListener('change', () => {
      apply(select.value);
      try {
        localStorage.setItem(key, preference);
      } catch {
        // Browser storage is optional.
      }
    });
  });
})();
