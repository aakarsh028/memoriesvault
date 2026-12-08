# DriveVault

A sleek dark-mode glassmorphic web app to store and organize **Google Drive event photo links** (folders, albums, and shared Drive files) with instant **Guest Mode** and permanent account backup.

## Project Structure

- `client/` — React + Vite frontend (`src/App.jsx`, `src/components/`, `src/utils/`)
- `server/` — Express 5 + libSQL / SQLite backend (`src/app.js`, `src/db.js`, `src/auth.js`, `src/driveUtils.js`, `src/index.js`)
- `api/` — Vercel serverless entrypoints (`api/index.js`, `api/[...path].js`)
- `vercel.json` — Vercel build & SPA routing configuration

---

## Run Locally

Start the local server (uses local SQLite at `server/data/drivevault.db` automatically when `TURSO_DATABASE_URL` is not set):

```powershell
cd server
npm start
```

Open **http://localhost:3001** in your browser.

---

## Deploy Free on Vercel + Turso (Works on Any Device)

### 1. Create a Free Turso Database
1. Sign up at [turso.tech](https://turso.tech/) (free tier, no credit card needed).
2. Create a database (for example, `drivevault`).
3. Copy your **Database URL** (`libsql://...`) and generate an **Auth Token**.

### 2. Push This Folder to GitHub
Create a new GitHub repository and push the `drive-vault` folder to it.

### 3. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com/) → **Add New Project** → import your GitHub repository.
2. Vercel automatically reads `vercel.json` and root `package.json`.
3. Under **Environment Variables**, add:
   - `TURSO_DATABASE_URL` = your `libsql://...` URL
   - `TURSO_AUTH_TOKEN` = your Turso auth token
   - `JWT_SECRET` = any long random string (16+ characters, e.g. 32+ random characters)
   - *(Optional)* `GOOGLE_CLIENT_ID` = your Google OAuth Web Client ID if you enable Google Sign-In later
4. Click **Deploy**.

---

## Optional: Enable Google Sign-In

Email & password accounts work out of the box. To enable **Continue with Google**:
1. Create an OAuth 2.0 Web Client ID in Google Cloud Console and add your Vercel URL (`https://your-app.vercel.app`) and `http://localhost:3001` to **Authorized JavaScript origins**.
2. Set `GOOGLE_CLIENT_ID` in `server/.env` (for local) or Vercel Environment Variables (for production).
