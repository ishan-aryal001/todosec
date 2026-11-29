/* =========================================================
   auth.js – demo accounts, sessions and the auth/profile pages.

   !! DEMO ONLY !!  Everything lives in the visitor's browser, so
   this can NOT be real security. Hashing + salting is done to show
   good habits, but anyone can open DevTools and read localStorage.
   ========================================================= */
const Auth = (() => {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const $ = (id) => document.getElementById(id);

  /* ---------- Password hashing (Web Crypto API, SHA-256) ---------- */
  function toHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // A random "salt" makes two identical passwords hash differently
  function makeSalt() {
    return toHex(crypto.getRandomValues(new Uint8Array(16)));
  }

  async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(salt + password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return toHex(new Uint8Array(digest));
  }

  // crypto.subtle only exists on https:// pages and on localhost
  const hashingAvailable = () => Boolean(window.crypto && crypto.subtle);
  const HASH_ERROR = 'Secure hashing is unavailable. Open this site via https:// or http://localhost.';

  /* ---------- Validation ---------- */
  function validatePassword(password) {
    if (password.length < 8) return 'Use at least 8 characters.';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one number.';
    return '';
  }

  /* ---------- Users ---------- */
  const normalizeEmail = (email) => email.trim().toLowerCase();
  const findByEmail = (email) => Store.getUsers().find((u) => u.email === normalizeEmail(email));

  function updateUser(id, changes) {
    Store.saveUsers(Store.getUsers().map((u) => (u.id === id ? { ...u, ...changes } : u)));
  }

  async function signUp({ name, email, password }) {
    if (!hashingAvailable()) return { ok: false, error: HASH_ERROR };
    if (findByEmail(email)) return { ok: false, field: 'email', error: 'An account with this email already exists.' };

    const salt = makeSalt();
    const user = {
      id: Store.newId(),
      name: name.trim(),
      email: normalizeEmail(email),
      salt,
      passwordHash: await hashPassword(password, salt),
      createdAt: Date.now(),
    };
    Store.saveUsers([...Store.getUsers(), user]);
    startSession(user.id, true);
    return { ok: true, user };
  }

  async function logIn({ email, password, remember }) {
    if (!hashingAvailable()) return { ok: false, error: HASH_ERROR };
    const user = findByEmail(email);
    const hash = user ? await hashPassword(password, user.salt) : null;
    // Same message for "no such user" and "wrong password" (do not reveal which)
    if (!user || hash !== user.passwordHash) return { ok: false, error: 'Incorrect email or password.' };
    startSession(user.id, remember);
    return { ok: true, user };
  }

  async function changePassword(currentPassword, newPassword) {
    if (!hashingAvailable()) return { ok: false, error: HASH_ERROR };
    const user = currentUser();
    if (await hashPassword(currentPassword, user.salt) !== user.passwordHash) {
      return { ok: false, field: 'current-password', error: 'Current password is incorrect.' };
    }
    const problem = validatePassword(newPassword);
    if (problem) return { ok: false, field: 'new-password', error: problem };

    const salt = makeSalt();
    updateUser(user.id, { salt, passwordHash: await hashPassword(newPassword, salt) });
    return { ok: true };
  }

  function deleteAccount() {
    const user = currentUser();
    Store.saveUsers(Store.getUsers().filter((u) => u.id !== user.id));
    Store.remove(Store.keys.tasks(user.id)); // their tasks go too
    endSession();
  }

  /* ---------- Session ----------
     "Remember me" ON  -> saved in localStorage   (survives closing the browser)
     "Remember me" OFF -> saved in sessionStorage (ends when the tab closes)  */
  function startSession(userId, remember) {
    endSession();
    (remember ? localStorage : sessionStorage).setItem(Store.keys.session, userId);
  }

  function endSession() {
    localStorage.removeItem(Store.keys.session);
    sessionStorage.removeItem(Store.keys.session);
  }

  function currentUser() {
    const id = sessionStorage.getItem(Store.keys.session) || localStorage.getItem(Store.keys.session);
    return id ? Store.getUsers().find((u) => u.id === id) || null : null;
  }

  /* ---------- Redirect guards ---------- */
  // Call at the top of protected pages. Returns the user, or sends you to login.
  function requireAuth() {
    const user = currentUser();
    if (!user) {
      endSession();
      location.replace('login.html');
      return null;
    }
    document.body.hidden = false; // reveal the page
    return user;
  }

  // Login/signup pages are pointless when already logged in
  function redirectIfLoggedIn() {
    if (currentUser()) location.replace('app.html');
  }

  /* =========================================================
     Page controllers – each runs only on its own page
     ========================================================= */
  function initLanding() {
    if (currentUser()) {
      $('cta-guest').hidden = true;
      $('cta-user').hidden = false;
    }
  }

  function initSignupPage() {
    redirectIfLoggedIn();
    const form = $('signup-form');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      UI.clearErrors(form);

      const name = $('name'), email = $('email'), password = $('password'), confirmInput = $('confirm');
      const problems = []; // list of [input, message]

      if (name.value.trim().length < 2) problems.push([name, 'Please enter your name (at least 2 characters).']);
      if (!EMAIL_PATTERN.test(email.value.trim())) problems.push([email, 'Please enter a valid email address.']);
      const passwordProblem = validatePassword(password.value);
      if (passwordProblem) problems.push([password, passwordProblem]);
      if (confirmInput.value !== password.value) problems.push([confirmInput, 'Passwords do not match.']);

      if (problems.length) {
        problems.forEach(([input, message]) => UI.setError(input, message));
        problems[0][0].focus();
        return;
      }

      const result = await signUp({ name: name.value, email: email.value, password: password.value });
      if (!result.ok) {
        if (result.field) { UI.setError($(result.field), result.error); $(result.field).focus(); }
        else UI.formError(form, result.error);
        return;
      }
      UI.toastNext(`Welcome, ${result.user.name.split(' ')[0]}! Your account is ready.`, 'success');
      location.href = 'app.html';
    });
  }

  function initLoginPage() {
    redirectIfLoggedIn();
    const form = $('login-form');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      UI.clearErrors(form);

      const email = $('email'), password = $('password');
      const problems = [];
      if (!EMAIL_PATTERN.test(email.value.trim())) problems.push([email, 'Please enter a valid email address.']);
      if (!password.value) problems.push([password, 'Please enter your password.']);
      if (problems.length) {
        problems.forEach(([input, message]) => UI.setError(input, message));
        problems[0][0].focus();
        return;
      }

      const result = await logIn({ email: email.value, password: password.value, remember: $('remember').checked });
      if (!result.ok) { UI.formError(form, result.error); return; }
      location.href = 'app.html';
    });
  }

  function initProfilePage() {
    const user = requireAuth();
    if (!user) return;

    $('appbar-email').textContent = user.email;
    $('profile-email').value = user.email;
    $('profile-name').value = user.name;

    // --- Edit name ---
    const nameForm = $('name-form');
    nameForm.addEventListener('submit', (event) => {
      event.preventDefault();
      UI.clearErrors(nameForm);
      const input = $('profile-name');
      if (input.value.trim().length < 2) {
        UI.setError(input, 'Please enter your name (at least 2 characters).');
        input.focus();
        return;
      }
      updateUser(user.id, { name: input.value.trim() });
      UI.toast('Name updated.', 'success');
    });

    // --- Change password ---
    const passwordForm = $('password-form');
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      UI.clearErrors(passwordForm);
      const current = $('current-password'), next = $('new-password'), confirmInput = $('confirm-password');

      if (!current.value) { UI.setError(current, 'Enter your current password.'); current.focus(); return; }
      const problem = validatePassword(next.value);
      if (problem) { UI.setError(next, problem); next.focus(); return; }
      if (confirmInput.value !== next.value) { UI.setError(confirmInput, 'Passwords do not match.'); confirmInput.focus(); return; }

      const result = await changePassword(current.value, next.value);
      if (!result.ok) {
        if (result.field) { UI.setError($(result.field), result.error); $(result.field).focus(); }
        else UI.formError(passwordForm, result.error);
        return;
      }
      passwordForm.reset();
      UI.toast('Password updated.', 'success');
    });

    // --- Log out ---
    $('logout-btn').addEventListener('click', () => {
      endSession();
      UI.toastNext('You have been logged out.');
      location.href = 'login.html';
    });

    // --- Delete account ---
    $('delete-btn').addEventListener('click', async () => {
      const confirmed = await UI.confirm({
        title: 'Delete your account?',
        message: 'This permanently removes your account and all of your tasks from this browser.',
        confirmText: 'Delete account',
      });
      if (!confirmed) return;
      deleteAccount();
      UI.toastNext('Your account was deleted.');
      location.href = 'index.html';
    });
  }

  /* ---------- Start the right controller for this page ---------- */
  const pages = { landing: initLanding, signup: initSignupPage, login: initLoginPage, profile: initProfilePage };
  const start = pages[document.body.dataset.page];
  if (start) start();

  return { currentUser, requireAuth };
})();