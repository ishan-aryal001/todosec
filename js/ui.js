/* =========================================================
   ui.js – small helpers shared by every page:
   icons, a DOM builder, toasts, confirm dialogs, form errors.
   ========================================================= */
const UI = (() => {
  /* ---------- Icons (inline SVG, drawn with currentColor) ---------- */
  const ICONS = {
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
    list: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    done: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
    logout: '<path d="M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4M16 17l5-5-5-5M21 12H9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  };

  // Returns an <svg> string for an icon name
  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
           'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
           (ICONS[name] || '') + '</svg>';
  }

  // Fills every <span data-icon="name"></span> in the HTML
  function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
  }

  /* ---------- Tiny DOM builder: el('div', {class:'x', text:'Hi'}, child1, child2) ---------- */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === false || value == null) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;       // textContent = safe, no HTML injection
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children);
    return node;
  }

  /* ---------- Toasts ---------- */
  function toast(message, type = 'info') {
    let box = document.getElementById('toast-box');
    if (!box) {
      box = el('div', { id: 'toast-box', class: 'toast-box', role: 'status', 'aria-live': 'polite' });
      document.body.append(box);
    }
    const item = el('div', { class: `toast toast-${type}`, text: message });
    box.append(item);
    setTimeout(() => item.classList.add('hide'), 3000);
    setTimeout(() => item.remove(), 3400);
  }

  // Show a toast on the NEXT page (e.g. "You have been logged out")
  function toastNext(message, type = 'info') {
    sessionStorage.setItem('doable.toast', JSON.stringify({ message, type }));
  }
  function showPendingToast() {
    const raw = sessionStorage.getItem('doable.toast');
    if (!raw) return;
    sessionStorage.removeItem('doable.toast');
    try { const { message, type } = JSON.parse(raw); toast(message, type); } catch (error) { /* ignore */ }
  }

  /* ---------- Confirm dialog (returns a Promise<boolean>) ---------- */
  // Uses the native <dialog> element: focus is trapped and Esc closes it for free.
  function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Delete', danger = true } = {}) {
    return new Promise((resolve) => {
      let answer = false;
      const cancel = el('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancel' });
      const ok = el('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', text: confirmText });
      const dialog = el('dialog', { class: 'dialog', 'aria-labelledby': 'confirm-title' },
        el('div', { class: 'dialog-body' },
          el('h2', { id: 'confirm-title', text: title }),
          el('p', { class: 'muted', text: message }),
          el('div', { class: 'dialog-actions' }, cancel, ok)));

      cancel.addEventListener('click', () => dialog.close());
      ok.addEventListener('click', () => { answer = true; dialog.close(); });
      dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }); // backdrop click
      dialog.addEventListener('close', () => { dialog.remove(); resolve(answer); });

      document.body.append(dialog);
      dialog.showModal();
      cancel.focus(); // safest default for a destructive action
    });
  }

  /* ---------- Form error helpers ---------- */
  // Shows a message under one input and marks it invalid for screen readers
  function setError(input, message) {
    const errorId = `${input.id}-error`;
    const output = document.getElementById(errorId);
    if (output) output.textContent = message;
    input.setAttribute('aria-invalid', 'true');
    const ids = new Set((input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
    ids.add(errorId);
    input.setAttribute('aria-describedby', [...ids].join(' '));
  }

  function clearErrors(form) {
    form.querySelectorAll('.field-error').forEach((p) => { p.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
    formError(form, '');
  }

  // The red box at the top of a form (pass '' to hide it)
  function formError(form, message) {
    const box = form.querySelector('.form-error');
    if (!box) return;
    box.textContent = message;
    box.hidden = !message;
  }

  // Run once on every page that loads this file
  hydrateIcons();
  showPendingToast();

  return { icon, hydrateIcons, el, toast, toastNext, confirm: confirmDialog, setError, clearErrors, formError };
})();