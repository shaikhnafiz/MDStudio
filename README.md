<p align="center">
  <!-- 👇 IMAGE 1: Replace src="..." below with your image URL or ./assets/file.png -->
  <img src="./assets/MD_studio_svg.webp" alt="Image 1" width="100%" />
</p>

**Visual GitHub Shield Builder & Seamless README Studio**

<p align="center">
  <a href="https://mdstudiox.vercel.app/" target="_blank" rel="noreferrer"><img src="https://img.shields.io/badge/Live_Site-mdstudiox.vercel.app-d98a0f?style=flat-square&logo=vercel&logoColor=white" alt="Live Site" /></a>
  <img src="https://img.shields.io/badge/LICENCE-MIT-65a30d?style=for-the-badge&labelColor=1c1917" alt="LICENCE MIT" />
</p>

[Try Live App](https://mdstudiox.vercel.app/) · [Report Bug](https://github.com/shaikhnafiz/MDStudio/issues) · [Request Feature](https://github.com/shaikhnafiz/MDStudio/issues)

**MDStudio** is a fast, client-side, Vercel-ready workspace for building custom and dynamic GitHub shields, arranging multi-column image grids, embedding demo videos, and composing `README.md` files in a distraction-free rich-text editor.

Live Website: **[https://mdstudiox.vercel.app/](https://mdstudiox.vercel.app/)**

## Product Preview

### 1. Shield Builder & Seamless Write Mode

<p align="center">
  <!-- 👇 IMAGE 1: Replace src="..." below with your image URL or ./assets/file.png -->
  <img src="./assets/studio-write.png" alt="MDStudio Write Mode" width="100%" />
</p>

### 2. Preset Shields & Live GitHub Preview

<p align="center">
  <!-- 👇 IMAGE 1: Replace src="..." below with your image URL or ./assets/file.png -->
  <img src="./assets/studio-preview.png" alt="MDStudio Live GitHub Preview" width="100%" />
</p>

## Key Features

- **Custom, Dynamic & Preset Shields:** Build custom Shields.io badges with live color pickers, choose from 3,000+ brand icons and 1,500+ UI icons, or add dynamic GitHub stats (stars, forks, issues, PRs, releases, downloads, license, workflow status) and package badges (npm, PyPI, Docker).
- **Direct README Insertion & Arrangement:** Added shields insert straight into your README at the cursor. Reorder badges by dragging, split into multiple rows with row breaks, or switch between left, center, right, and vertical list alignment.
- **Seamless Rich-Text Editor (**`/`** Slash Menu):** Write headings, paragraphs, lists, quotes, tables, and code blocks naturally on a warm editorial canvas without raw syntax clutter, or switch to the line-numbered Markdown/HTML **Code** view anytime.
- **Multi-Column Image Grids:** Create 1-column, 2-column, 3-column, or 2x2 screenshot grids with drag-and-drop local previews, smart URL extraction, captions, and `HTML` or `MD Drop` modes.
- **Video & Demo Embeds:** Embed autoplay GIF/WebP loops, clean YouTube cover cards with a customizable Watch Shield badge, or native GitHub video attachment links.
- **Upload & Export:** Import an existing `.md` file via button or drag-and-drop, preview in GitHub Light or Dark mode, copy Markdown/HTML, or download `README.md`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Editor Engine:** Tiptap (StarterKit, Table, Link, TextAlign, Custom NodeViews)
- **Markdown & Sanitization:** Marked, DOMPurify
- **Build & Hosting:** Vite 6, Vercel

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