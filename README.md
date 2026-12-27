<div align="center">

<img src="./src/assets/md_logo_mark.svg" alt="MDStudio Logo" width="84" />

<h1>MDStudio</h1>

<p><strong>Visual GitHub Shield Builder &amp; Seamless README Studio</strong></p>

<p>
  <a href="https://mdstudiox.vercel.app/" target="_blank">
    <img src="https://img.shields.io/badge/Live_Site-mdstudiox.vercel.app-d98a0f?style=plastic&logo=vercel&logoColor=white" alt="Live Site" />
  </a>
  <a href="https://mdstudiox.vercel.app/" target="_blank">
    <img src="https://img.shields.io/badge/Deployed_on-Vercel-000000?style=plastic&logo=vercel&logoColor=white" alt="Deployed on Vercel" />
  </a>
  <a href="https://github.com/shaikhnafiz/MDStudio/stargazers" target="_blank">
    <img src="https://img.shields.io/github/stars/shaikhnafiz/MDStudio?style=plastic&logo=github&color=eab308" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/shaikhnafiz/MDStudio/releases" target="_blank">
    <img src="https://img.shields.io/github/downloads/shaikhnafiz/MDStudio/total?style=plastic&logo=github&color=ec4899" alt="GitHub Downloads" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/shaikhnafiz/MDStudio?style=plastic&logo=opensourceinitiative&logoColor=white&color=22c55e" alt="MIT License" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-20232a?style=plastic&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=plastic&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=plastic&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=plastic&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
</p>

<p>
  <a href="https://mdstudiox.vercel.app/">Try Live App</a> ·
  <a href="https://github.com/shaikhnafiz/MDStudio/issues">Report Bug</a> ·
  <a href="https://github.com/shaikhnafiz/MDStudio/issues">Request Feature</a>
</p>

</div>

**MDStudio** is a fast, client-side, Vercel-ready workspace for building custom and dynamic GitHub shields, arranging multi-column image grids, embedding demo videos, and composing `README.md` files in a distraction-free rich-text editor.

Live Website: **[https://mdstudiox.vercel.app/](https://mdstudiox.vercel.app/)**

## Product Preview

### 1. Shield Builder &amp; Seamless Write Mode

<p align="center">
  <img src="./assets/studio-write.png" alt="MDStudio Write Mode" width="100%" />
</p>

### 2. Preset Shields &amp; Live GitHub Preview

<p align="center">
  <img src="./assets/studio-preview.png" alt="MDStudio Live GitHub Preview" width="100%" />
</p>

## Key Features

- **Custom, Dynamic &amp; Preset Shields:** Build custom Shields.io badges with live color pickers, choose from 3,000+ brand icons and 1,500+ UI icons, or add dynamic GitHub stats (stars, forks, issues, PRs, releases, downloads, license, workflow status) and package badges (npm, PyPI, Docker).
- **Direct README Insertion &amp; Arrangement:** Added shields insert straight into your README at the cursor. Reorder badges by dragging, split into multiple rows with row breaks, or switch between left, center, right, and vertical list alignment.
- **Seamless Rich-Text Editor (`/` Slash Menu):** Write headings, paragraphs, lists, quotes, tables, and code blocks naturally on a warm editorial canvas without raw syntax clutter, or switch to the line-numbered Markdown/HTML **Code** view anytime.
- **Multi-Column Image Grids:** Create 1-column, 2-column, 3-column, or 2x2 screenshot grids with drag-and-drop local previews, smart URL extraction, captions, and `HTML` or `MD Drop` modes.
- **Video &amp; Demo Embeds:** Embed autoplay GIF/WebP loops, clean YouTube cover cards with a customizable Watch Shield badge, or native GitHub video attachment links.
- **Upload &amp; Export:** Import an existing `.md` file via button or drag-and-drop, preview in GitHub Light or Dark mode, copy Markdown/HTML, or download `README.md`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Editor Engine:** Tiptap (StarterKit, Table, Link, TextAlign, Custom NodeViews)
- **Markdown &amp; Sanitization:** Marked, DOMPurify
- **Build &amp; Hosting:** Vite 6, Vercel

## Getting Started

```bash
git clone https://github.com/shaikhnafiz/MDStudio.git
cd MDStudio
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser.

## Build for Production

```bash
npm run build
```

## Deploy to Vercel

1. Import `https://github.com/shaikhnafiz/MDStudio` in [Vercel](https://vercel.com/new).
2. `vercel.json` is preconfigured for Vite (`npm run build` outputting to `dist`).
3. Click **Deploy** (no environment variables required).

## License

Distributed under the **MIT License**. See [LICENSE](./LICENSE) for details.
