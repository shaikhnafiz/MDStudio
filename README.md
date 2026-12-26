# MDStudio | GitHub Shield, Image Grid & README Studio

A fast, zero-backend, Vercel-deployable web studio to generate **static & dynamic GitHub shields**, arrange and center badge rows, create **side-by-side 2-column / 3-column image grids**, and write, upload, edit, and export `README.md` files.

## Features

- **Dynamic GitHub Shields:** Stars, Forks, Watchers, Open/Closed Issues & PRs, License, Last Commit, Commit Activity, Contributors, Latest Release/Tag, Downloads, Repo/Code Size, Top Language, GitHub Actions Workflow Status, Followers, and Profile Views.
- **Package & Custom Endpoints:** npm, PyPI, Docker Pulls, plus full custom Shields.io builder with hex colors, Brand Icons & More Icons, styles (`for-the-badge`, `flat-square`, `flat`, `plastic`, `social`), and clickable links.
- **Tech Stack Presets:** One-click badges for React, Next.js, TypeScript, Python, Node.js, Docker, PostgreSQL, Supabase, Vercel, and more.
- **Seamless Rich-Text README Writer:** MarkText-style visual editor with `/` slash commands, inline tables, multi-column image grids, drag-and-drop shield rows, Markdown/HTML Code view, and GitHub Light/Dark preview.
- **Upload & Export:** Upload an existing `README.md`, edit visually, and download the updated `README.md`.

## Local Development

```bash
npm install
npm run dev
```

## Deploy to Vercel

1. Push this repository to GitHub (or run `npx vercel` directly in this folder).
2. Import the repository in [Vercel](https://vercel.com/new). `vercel.json` is preconfigured for Vite (`npm run build` -> `dist`).
3. Click **Deploy** (no environment variables required).
