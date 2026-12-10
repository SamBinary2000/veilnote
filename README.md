# VeilNote — Personal & Public Incognito Blog

React 18 + Vite + TypeScript + Tailwind CSS frontend (hosted on **GitHub Pages**) paired with Vercel Serverless Node.js APIs and **MongoDB Atlas (Free M0)**.

## Features

- **Mandatory Account Registration & Sign In:** Unique `username`, `email`, and `password` (`scrypt` salted hash + HMAC-SHA256 JWT).
- **Strict RAM-Only Browser Session:** `0` cookies, `0` `localStorage`, and `0` `sessionStorage` writes. Closing or refreshing the tab clears the token and encryption key immediately.
- **Public / Private Post Toggle:**
  - **Private:** Encrypted client-side with `PBKDF2` + `AES-256-GCM` before leaving the browser; MongoDB stores only ciphertext.
  - **Public:** Visible to signed-in users on the **Public Feed** with `@author` attribution.
- **Self-Destructing & Burner Posts (Soft-Burn):** Optional `10m`, `1h`, or `24h` expiry or manual **Burn / Hide** marks entries `burned: true` (`burnedAt`) so they remain archived in MongoDB while completely hidden from the UI.
- **Auto-Lock Inactivity Timer:** Configurable `1m` / `5m` / `15m` / `Off` timer that wipes RAM secrets on timeout.
- **Privacy HUD:** Live inspection of `document.cookie`, `localStorage`, `sessionStorage`, API origin, and request count.
- **Stealth Boss-Key Mode:** Press `Esc` twice quickly to mask the screen behind a neutral HTTP reference page.

---

## Deployment Guide (100% Cloud — GitHub + Vercel + MongoDB Atlas)

### 1. Create a Free MongoDB Atlas M0 Cluster
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` for Vercel serverless functions).
3. Copy your `MONGODB_URI` connection string.

### 2. Push This Repository to GitHub
```powershell
git init
git add .
git commit -m "Initial VeilNote React + Vercel + MongoDB app"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 3. Deploy the API to Vercel (Free Tier)
1. Import your GitHub repository in [Vercel](https://vercel.com/new).
2. Add these **Environment Variables** in Vercel:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `MONGODB_DB` = `veilnote`
   - `JWT_SECRET` = any random string (at least 16+ characters)
   - `ALLOWED_ORIGIN` = `https://<your-github-username>.github.io`
3. Deploy and copy your Vercel URL (e.g. `https://veilnote-api.vercel.app`).

### 4. Enable GitHub Pages
1. In your GitHub repo, go to **Settings -> Secrets and variables -> Actions -> Variables** and add:
   - `VITE_API_BASE_URL` = `https://<your-vercel-app>.vercel.app`
2. Go to **Settings -> Pages**, set **Source** to **GitHub Actions**.
3. Re-run or push to `main` to deploy your React app to `https://<your-github-username>.github.io/<your-repo>/`.
