/* =========================================================
   theme.js – dark / light theme, remembered between visits.
   Loaded in <head> so the saved theme is applied before the
   page is painted (no flash of the wrong colours).
   Any element with the attribute  data-theme-toggle  becomes a toggle button.
   ========================================================= */
const Theme = (() => {
  function current() {
    return Store.get(Store.keys.theme, 'dark'); // dark is the default
  }

  function apply(theme) {
    document.documentElement.dataset.theme = theme;
  }

  // Update the icon + label on every toggle button
  function refreshButtons() {
    const isDark = current() === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.innerHTML = UI.icon(isDark ? 'sun' : 'moon');
      const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
      button.setAttribute('aria-label', label);
      button.title = label;
    });
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    Store.set(Store.keys.theme, next);
    apply(next);
    refreshButtons();
  }

  apply(current()); // run immediately

  // The buttons exist only after the page is parsed (and ui.js has loaded)
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.addEventListener('click', toggle);
    });
    refreshButtons();
  });

  return { current, toggle };
})();