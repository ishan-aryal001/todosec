# todosec # Doable – a to-do list in plain HTML, CSS & JavaScript

A multi-page to-do app with demo login, per-user task lists, and a dark/light theme.
No frameworks, no build step, no backend – it runs on **GitHub Pages**.

> ⚠️ **Demo only.** Accounts and tasks are stored in your browser's `localStorage`.
> Passwords are salted and hashed (SHA-256), but this is **not real security**. Never use a real password.

## Screenshots

| Landing | Tasks | Profile |
|---|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Tasks](docs/screenshots/tasks.png) | ![Profile](docs/screenshots/profile.png) |

*(Take your own screenshots and save them in `docs/screenshots/` using these names.)*

## Features

- Landing, sign up, log in, dashboard and profile pages sharing one `style.css`
- Demo auth: salted SHA-256 hashing (Web Crypto API), "remember me", redirect guards
- Separate task list for every account
- Add, edit, delete and complete tasks, with due date, priority and list (category)
- Filters (All / Active / Completed), search, sort by due date / priority / newest
- Progress bar, "Clear completed", empty states, toasts and confirm dialogs
- Dark theme with one accent colour, light theme toggle that is remembered
- Responsive (mobile first), keyboard friendly (`N` new task, `/` search), accessible labels and focus styles

## Project structure

```
index.html  signup.html  login.html  app.html  profile.html
assets/logo.svg
css/style.css
js/storage.js   – the only file that touches localStorage
js/theme.js     – dark/light theme
js/ui.js        – icons, toasts, confirm dialogs, form errors
js/auth.js      – accounts, sessions, login/signup/profile pages
js/app.js       – the dashboard
```

## Run locally (VS Code + Live Server)

1. Install [VS Code](https://code.visualstudio.com/) and the **Live Server** extension.
2. Open this folder in VS Code (**File → Open Folder**).
3. Right-click `index.html` → **Open with Live Server**.
4. Your browser opens at `http://127.0.0.1:5500`.

Use Live Server (or any `localhost` server) rather than double-clicking the file:
the Web Crypto API only works on `https://` pages and `localhost`.

## Publish on GitHub Pages

1. Create a new **public** repository on GitHub (for example `doable-todo`), with no README.
2. In the project folder, run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/doable-todo.git
   git push -u origin main
   ```
3. On GitHub open **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **Deploy from a branch**.
5. Choose branch **main** and folder **/ (root)**, then click **Save**.
6. Wait 1–2 minutes. Your site is at `https://YOUR-USERNAME.github.io/doable-todo/`.

## Troubleshooting

- **"Secure hashing is unavailable"** – open the site via `https://` or `http://localhost`, not `file://` or a LAN IP.
- **Changes don't show after pushing** – hard refresh (Ctrl/Cmd + Shift + R) and wait a minute.
- **404 on a page** – file names are case-sensitive on GitHub Pages; keep them lowercase.
How to test it
Open the folder in VS Code, right-click index.html and choose Open with Live Server.
Sign up with a short password and mismatched confirmation. You should see inline errors. Then sign up properly and you land on the dashboard with a "Welcome" toast.
Check the empty state. Add tasks with the + button or the N key, using different dates, priorities and lists. Edit one, tick one (the progress bar moves), then delete one (a confirm dialog appears).
Try the search (press /), the All/Active/Completed chips, the sort menu, and Clear completed. Open the drawer on a narrow window, or on a desktop it's always visible.
Toggle light/dark with the sun/moon button, then reload to confirm it's remembered.
On Profile, change your name and password, then log out. Log in with the old password to confirm it fails, and with the new one to confirm it works.
Sign up a second account and confirm its list is empty and separate.
While logged out, open app.html directly. You should be redirected to login. Finally, delete the test account.