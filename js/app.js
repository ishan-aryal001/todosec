/* =========================================================
   app.js – the to-do dashboard (app.html)
   Flow: state (tasks + view settings) -> render() -> DOM.
   Every change updates `tasks`, saves, then calls render().
   ========================================================= */
(function () {
  'use strict';

  // Guard: send visitors who are not logged in to the login page
  const user = Auth.requireAuth();
  if (!user) return;

  const { el } = UI;
  const $ = (id) => document.getElementById(id);

  /* ---------- Constants ---------- */
  const CATEGORIES = ['Default', 'Personal', 'Shopping', 'Wishlist', 'Work'];
  const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
  const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

  /* ---------- State ---------- */
  let tasks = Store.getTasks(user.id);
  // list: 'all' or a category name | status: all/active/completed | sort: due/priority/newest
  const view = { list: 'all', status: 'all', search: '', sort: 'due' };

  /* ---------- Elements ---------- */
  const els = {
    drawerUser: $('drawer-user'), nav: $('list-nav'), menuBtn: $('menu-btn'), scrim: $('scrim'),
    listName: $('list-name'), searchBtn: $('search-btn'), search: $('search'), sort: $('sort'),
    chips: document.querySelectorAll('[data-status]'), clearDone: $('clear-done'),
    progress: $('progress'), progressFill: $('progress-fill'), progressText: $('progress-text'), progressPct: $('progress-pct'),
    list: $('task-list'), empty: $('empty'), emptyTitle: $('empty-title'), emptyAdd: $('empty-add'), addBtn: $('add-btn'),
    dialog: $('task-dialog'), form: $('task-form'), dialogTitle: $('task-dialog-title'),
    id: $('task-id'), title: $('task-title'), due: $('task-due'), priority: $('task-priority'),
    category: $('task-category'), cancel: $('task-cancel'),
  };

  /* ---------- Small helpers ---------- */
  const save = () => Store.saveTasks(user.id, tasks);
  const findTask = (id) => tasks.find((t) => t.id === id);

  // Today as YYYY-MM-DD in the user's own time zone ("en-CA" prints dates in that format)
  const dateString = (date) => date.toLocaleDateString('en-CA');
  const todayString = () => dateString(new Date());

  function dueLabel(due) {
    if (due === todayString()) return 'Today';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (due === dateString(tomorrow)) return 'Tomorrow';
    return new Date(`${due}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }

  // After a re-render the old element is gone, so put keyboard focus on its replacement
  function refocus(taskId, selector) {
    const li = els.list.querySelector(`[data-id="${taskId}"]`);
    if (li) li.querySelector(selector).focus();
  }

  /* ---------- Filtering & sorting ---------- */
  function compareDue(a, b) {
    if (a.due === b.due) return 0;
    if (!a.due) return 1;           // tasks without a date go last
    if (!b.due) return -1;
    return a.due.localeCompare(b.due);
  }

  function compareTasks(a, b) {
    if (a.done !== b.done) return a.done ? 1 : -1; // finished tasks sink to the bottom
    let diff;
    if (view.sort === 'priority') diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || compareDue(a, b);
    else if (view.sort === 'newest') diff = b.createdAt - a.createdAt;
    else diff = compareDue(a, b);
    return diff || a.title.localeCompare(b.title); // tie-break alphabetically
  }

  function visibleTasks() {
    const query = view.search.trim().toLowerCase();
    return tasks
      .filter((t) => view.list === 'all' || t.category === view.list)
      .filter((t) => view.status === 'all' || (view.status === 'completed') === t.done)
      .filter((t) => !query || t.title.toLowerCase().includes(query) || t.category.toLowerCase().includes(query))
      .sort(compareTasks);
  }

  /* ---------- Rendering ---------- */
  function render() {
    renderNav();
    renderProgress();
    renderList();
    els.chips.forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.status === view.status)));
  }

  // Drawer: "All Lists", one per category, and "Finished"
  function isActive(key) {
    if (key === 'finished') return view.list === 'all' && view.status === 'completed';
    if (key === 'all') return view.list === 'all' && view.status !== 'completed';
    return view.list === key;
  }

  function countFor(key) {
    if (key === 'all') return tasks.filter((t) => !t.done).length;
    if (key === 'finished') return tasks.filter((t) => t.done).length;
    return tasks.filter((t) => t.category === key && !t.done).length;
  }

  function renderNav() {
    const items = [
      { key: 'all', label: 'All Lists', icon: 'home' },
      ...CATEGORIES.map((c) => ({ key: c, label: c, icon: 'list' })),
      { key: 'finished', label: 'Finished', icon: 'done' },
    ];
    els.nav.replaceChildren(...items.map((item) => {
      const button = el('button', {
        class: 'drawer-item', type: 'button', 'data-nav': item.key,
        'aria-current': isActive(item.key) ? 'page' : false,
      });
      button.innerHTML = UI.icon(item.icon);
      button.append(el('span', { text: item.label }), el('span', { class: 'count', text: String(countFor(item.key)) }));
      return el('li', {}, button);
    }));
    els.listName.textContent = isActive('finished') ? 'Finished' : view.list === 'all' ? 'All Lists' : view.list;
  }

  // Progress bar counts every task in the selected list (ignores search/status filters)
  function renderProgress() {
    const scope = tasks.filter((t) => view.list === 'all' || t.category === view.list);
    const done = scope.filter((t) => t.done).length;
    const percent = scope.length ? Math.round((done / scope.length) * 100) : 0;
    els.progressFill.style.width = `${percent}%`;
    els.progress.setAttribute('aria-valuenow', String(percent));
    els.progressPct.textContent = `${percent}%`;
    els.progressText.textContent = `${done} of ${scope.length} ${scope.length === 1 ? 'task' : 'tasks'} done`;
  }

  function renderList() {
    const shown = visibleTasks();
    els.list.replaceChildren(...shown.map(taskItem));

    const isEmpty = shown.length === 0;
    els.empty.hidden = !isEmpty;
    if (isEmpty) {
      const noFilters = view.status === 'all' && !view.search.trim();
      els.emptyTitle.textContent = noFilters ? 'No tasks' : 'No matching tasks';
      els.emptyAdd.hidden = !noFilters; // show "Add First Task" only when nothing is filtered out
    }
    els.clearDone.disabled = !tasks.some((t) => t.done);
  }

  // Builds one task card
  function taskItem(task) {
    const overdue = !task.done && task.due && task.due < todayString();

    const meta = el('div', { class: 'task-meta' }, el('span', { class: 'tag', text: task.category }));
    if (task.due) {
      const dueTag = el('span', { class: `tag${overdue ? ' overdue' : ''}` });
      dueTag.innerHTML = UI.icon('calendar');
      dueTag.append(overdue ? `Overdue · ${dueLabel(task.due)}` : dueLabel(task.due));
      meta.append(dueTag);
    }
    meta.append(el('span', { class: `tag prio-${task.priority}`, text: `${PRIORITY_LABEL[task.priority]} priority` }));

    const editButton = el('button', { class: 'icon-btn', type: 'button', 'data-action': 'edit', 'aria-label': `Edit task: ${task.title}` });
    editButton.innerHTML = UI.icon('edit');
    const deleteButton = el('button', { class: 'icon-btn', type: 'button', 'data-action': 'delete', 'aria-label': `Delete task: ${task.title}` });
    deleteButton.innerHTML = UI.icon('trash');

    return el('li', { class: `task card${task.done ? ' done' : ''}`, 'data-id': task.id },
      el('input', { type: 'checkbox', class: 'task-check', id: `chk-${task.id}`, checked: task.done }),
      el('div', { class: 'task-body' },
        el('label', { class: 'task-title', for: `chk-${task.id}`, text: task.title }),
        meta),
      el('div', { class: 'task-actions' }, editButton, deleteButton));
  }

  /* ---------- Task actions ---------- */
  function toggleTask(id, done) {
    findTask(id).done = done;
    save();
    render();
    refocus(id, '.task-check');
    if (done) UI.toast('Nice work! Task completed.', 'success');
  }

  async function deleteTask(id) {
    const task = findTask(id);
    const confirmed = await UI.confirm({
      title: 'Delete task?',
      message: `“${task.title}” will be removed permanently.`,
      confirmText: 'Delete',
    });
    if (!confirmed) return;
    tasks = tasks.filter((t) => t.id !== id);
    save();
    render();
    UI.toast('Task deleted.');
  }

  async function clearCompleted() {
    const count = tasks.filter((t) => t.done).length;
    if (!count) return;
    const confirmed = await UI.confirm({
      title: 'Clear completed tasks?',
      message: `${count} completed ${count === 1 ? 'task' : 'tasks'} will be removed permanently.`,
      confirmText: 'Clear',
    });
    if (!confirmed) return;
    tasks = tasks.filter((t) => !t.done);
    save();
    render();
    UI.toast('Completed tasks cleared.');
  }

  /* ---------- Add / edit dialog ---------- */
  function openTaskDialog(task) {
    UI.clearErrors(els.form);
    els.dialogTitle.textContent = task ? 'Edit task' : 'New task';
    els.id.value = task ? task.id : '';
    els.title.value = task ? task.title : '';
    els.due.value = task ? task.due : '';
    els.priority.value = task ? task.priority : 'medium';
    // New tasks start in the list you are looking at
    els.category.value = task ? task.category : (CATEGORIES.includes(view.list) ? view.list : 'Default');
    els.dialog.showModal();
    els.title.focus();
  }

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    UI.clearErrors(els.form);

    const title = els.title.value.trim();
    if (!title) {
      UI.setError(els.title, 'Please enter a task name.');
      els.title.focus();
      return;
    }

    const data = { title, due: els.due.value, priority: els.priority.value, category: els.category.value };
    const editingId = els.id.value;

    if (editingId) {
      Object.assign(findTask(editingId), data);
      UI.toast('Task updated.', 'success');
    } else {
      tasks.push({ id: Store.newId(), done: false, createdAt: Date.now(), ...data });
      if (view.status === 'completed') view.status = 'all'; // otherwise the new task would be hidden
      UI.toast('Task added.', 'success');
    }
    save();
    els.dialog.close();
    render();
    if (editingId) refocus(editingId, '[data-action="edit"]');
  });

  els.cancel.addEventListener('click', () => els.dialog.close());
  els.dialog.addEventListener('click', (event) => { if (event.target === els.dialog) els.dialog.close(); });

  /* ---------- Drawer (mobile) ---------- */
  function setDrawer(open) {
    document.body.classList.toggle('drawer-open', open);
    els.menuBtn.setAttribute('aria-expanded', String(open));
    if (open) els.nav.querySelector('[aria-current]')?.focus();
  }

  function selectNav(key) {
    if (key === 'finished') { view.list = 'all'; view.status = 'completed'; }
    else { view.list = key; view.status = 'all'; }
    render();
    setDrawer(false);
    els.nav.querySelector('[aria-current]')?.focus();
  }

  /* ---------- Events ---------- */
  els.menuBtn.addEventListener('click', () => setDrawer(!document.body.classList.contains('drawer-open')));
  els.scrim.addEventListener('click', () => setDrawer(false));
  els.nav.addEventListener('click', (event) => {
    const button = event.target.closest('[data-nav]');
    if (button) selectNav(button.dataset.nav);
  });

  els.chips.forEach((chip) => chip.addEventListener('click', () => { view.status = chip.dataset.status; render(); }));
  els.search.addEventListener('input', () => { view.search = els.search.value; render(); });
  els.sort.addEventListener('change', () => { view.sort = els.sort.value; render(); });
  els.searchBtn.addEventListener('click', () => { els.search.scrollIntoView({ block: 'center' }); els.search.focus(); });
  els.clearDone.addEventListener('click', clearCompleted);
  els.addBtn.addEventListener('click', () => openTaskDialog());
  els.emptyAdd.addEventListener('click', () => openTaskDialog());

  // One listener for the whole list ("event delegation") instead of one per task
  els.list.addEventListener('change', (event) => {
    if (event.target.classList.contains('task-check')) {
      toggleTask(event.target.closest('li').dataset.id, event.target.checked);
    }
  });
  els.list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = button.closest('li').dataset.id;
    if (button.dataset.action === 'edit') openTaskDialog(findTask(id));
    if (button.dataset.action === 'delete') deleteTask(id);
  });

  // Keyboard shortcuts: N = new task, / = search, Esc = close drawer
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('drawer-open')) {
      setDrawer(false);
      els.menuBtn.focus();
    }
    if (event.target.closest('input, select, textarea, dialog') || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'n') { event.preventDefault(); openTaskDialog(); }
    if (event.key === '/') { event.preventDefault(); els.search.focus(); }
  });

  /* ---------- Start ---------- */
  els.drawerUser.textContent = `Hi, ${user.name.split(' ')[0]}`;
  CATEGORIES.forEach((name) => els.category.append(el('option', { value: name, text: name })));
  render();
})();