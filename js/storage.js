/* =========================================================
   storage.js – the ONLY file that talks to localStorage.
   Everything else uses Store.get / Store.set, so if you ever
   switch to a real backend you only change this file.
   ========================================================= */
const Store = {
  // All storage keys in one place (prefix avoids clashes with other apps)
  keys: {
    users: 'doable.users',
    theme: 'doable.theme',
    session: 'doable.session',
    tasks: (userId) => `doable.tasks.${userId}`, // one list per user
  },

  // Read JSON from localStorage (returns `fallback` if missing or broken)
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  },

  // Save any value as JSON
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  remove(key) {
    localStorage.removeItem(key);
  },

  // Small helpers so other files stay readable
  getUsers() { return this.get(this.keys.users, []); },
  saveUsers(users) { this.set(this.keys.users, users); },
  getTasks(userId) { return this.get(this.keys.tasks(userId), []); },
  saveTasks(userId, tasks) { this.set(this.keys.tasks(userId), tasks); },

  // Unique id for users and tasks
  newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  },
};