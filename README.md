![VeilNote Banner](docs/veilnote-banner.svg)

# ◐ VeilNote — Personal & Public Incognito Blog

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/API-Vercel_Serverless-000000?style=flat-square&logo=vercel)
![MongoDB](https://img.shields.io/badge/Database-MongoDB_Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/Hosted-GitHub_Pages-181717?style=flat-square&logo=github)

**Live App:** https://sambinary2000.github.io/veilnote/

**VeilNote** is a privacy-first personal and public blogging web app built for incognito writing. Authentication tokens and encryption keys live **strictly in browser RAM** (`0` cookies, `0` `localStorage`, `0` `sessionStorage`), while private posts are encrypted client-side before reaching MongoDB Atlas.

---

## Key Features

- **Mandatory Registration & RAM-Only Sessions:** Register with a unique `username`, `email`, and `password` (`scrypt` salted password hashes + HMAC-SHA256 JWT kept only in React memory). Refreshing or closing the tab wipes the session.
- **Private (AES-256-GCM) vs. Public Posts:**
  - **🔒 Private:** Title, body, and tags are encrypted in-browser using `PBKDF2` (`120,000` SHA-256 iterations) + `AES-256-GCM` before upload — MongoDB stores only ciphertext.
  - **🌐 Public:** Published to the shared **Public Feed** with `@username` attribution.
- **Self-Destructing & Soft-Burn Archival:** Optional `10m`, `1h`, or `24h` expiry timers (or the sidebar trash icon) hide posts from the UI while preserving them as `burned: true` in MongoDB.
- **Unsaved RAM Scratchpad:** New entries stay strictly in browser RAM until you click **Save & Publish**.
- **Live Privacy HUD & Auto-Lock:** Monitors `document.cookie`, `localStorage`, `sessionStorage`, and API calls in real time, and wipes RAM secrets after configurable inactivity (`1m`, `5m`, `15m`, or `Off`).
- **Ivory & Ink Theme Toggle:** Switch cleanly between **Espresso Dark** (`🌙`) and **Ivory Light** (`☀️`) in RAM.
- **🎭 Meme Boss-Key (`Esc × 2`):** Instantly disguises the screen as a random SFW meme viewer (`Daily Memes — Feed`).

---

## Architecture

```mermaid
flowchart LR
  U[Browser React App<br/>GitHub Pages] -->|RAM-only JWT + AES-256-GCM| A[Vercel Serverless API<br/>/api/*]
  A -->|scrypt Auth + Encrypted/Public Posts| M[(MongoDB Atlas M0)]
  U -.->|Boss-Key Esc×2| B[Meme Viewer Overlay]
```

---

## Project Structure & API

- `client/` — React 18 + Vite + TypeScript + Tailwind CSS frontend (`npm run build`)
- `api/` — Vercel Serverless Node.js TypeScript endpoints:
  - `GET /api/health` — Database ping check
  - `POST /api/auth/register` & `POST /api/auth/login` — User auth
  - `GET /api/posts` & `POST /api/posts` — Fetch visible posts / create entry
  - `PATCH /api/posts/[id]` & `DELETE /api/posts/[id]` — Update or soft-burn entry
- `.github/workflows/deploy-pages.yml` — Automated GitHub Pages deployment

---

## Self-Hosting Setup

1. **MongoDB Atlas (Free M0):** Create a cluster, add a database user, and whitelist `0.0.0.0/0` under **Network Access**.
2. **Vercel API:** Import the repo at `vercel.com/new` and set `MONGODB_URI`, `MONGODB_DB=veilnote`, `JWT_SECRET`, and `ALLOWED_ORIGIN=https://<username>.github.io`.
3. **GitHub Pages:** Set repository Actions variable `VITE_API_BASE_URL` to your Vercel URL and enable **Settings -> Pages -> Source: GitHub Actions**.
