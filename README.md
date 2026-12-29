<p align="center">
  <img src="./assets/MDStudio-github-banner.png" alt="MDStudio - GitHub README Studio" width="100%" />
</p>

<p align="center">
  <strong>Visual GitHub Shield Studio &amp; Seamless Rich-Text README Writer</strong>
</p>

<p align="center">
  <a href="https://mdstudiox.vercel.app/" target="_blank" rel="noreferrer"><img src="https://img.shields.io/badge/Live_Website-mdstudiox.vercel.app-059669?style=for-the-badge&logo=vercel&logoColor=white&labelColor=0f172a" alt="Live Website" /></a>
  <a href="https://github.com/shaikhnafiz/MDStudio/stargazers" target="_blank" rel="noreferrer"><img src="https://img.shields.io/github/stars/shaikhnafiz/MDStudio?style=for-the-badge&logo=github&color=65a30d&labelColor=0f172a" alt="GitHub Stars" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/shaikhnafiz/MDStudio?style=for-the-badge&color=059669&labelColor=0f172a" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://mdstudiox.vercel.app/">Try Live Studio</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/shaikhnafiz">Developer Profile</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/shaikhnafiz/MDStudio/issues">Report Bug</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/shaikhnafiz/MDStudio/issues">Request Feature</a>
</p>

**MDStudio** is a modern, all-in-one workspace crafted for developers who want their GitHub repositories to look sharp without wrestling with raw Markdown and HTML syntax. Design custom and dynamic Shields.io badges, write rich-text documentation effortlessly, organize screenshot grids and video demos, connect public or private GitHub repositories, and push polished `README.md` updates in seconds.

## Workspace Showcase

<p align="center">
  <img src="./assets/Initial%20page-1.png" alt="MDStudio Custom Shield Builder and Distraction-Free README Canvas" width="100%" />
  <br />
  <sub><strong>Custom Shield Builder &amp; Rich-Text Canvas:</strong> Craft pixel-crisp badges on the left while writing naturally on a distraction-free README canvas on the right.</sub>
</p>

<br />

<p align="center">
  <img src="./assets/Initial%20page-2.png" alt="MDStudio Tech Stack Presets and Full Workspace" width="100%" />
  <br />
  <sub><strong>Instant Tech Stack Presets:</strong> Browse curated stack badges across Frontend, Backend, Languages, Databases, DevOps, and Social categories with one-click insertion.</sub>
</p>

## Custom Shields with 4,500+ Searchable Icons

Build badges that match your brand down to the hex code. Pick styles (`For The Badge`, `Flat Square`, `Flat`, `Plastic`, `Social`), customize badge and icon colors, and search thousands of icons right inside the studio without leaving your workflow.

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <img src="./assets/3000+brand-icon.png" alt="3,000+ Brand Icons Picker" width="88%" />
      <br /><br />
      <strong>3,000+ Brand Icons</strong>
      <br />
      <sub>Search thousands of official technology, framework, cloud, and developer brand slugs with instant live badge previews.</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <img src="./assets/1500+custome%20icon.png" alt="1,500+ Custom UI Icons Picker" width="88%" />
      <br /><br />
      <strong>1,500+ Custom UI Icons</strong>
      <br />
      <sub>Switch seamlessly to crisp vector UI icons for status tags, actions, licenses, alerts, documentation links, and custom callouts.</sub>
    </td>
  </tr>
</table>

## What Makes MDStudio Powerful

### Seamless GitHub Repository Integration
- **Direct Public & Private Repo Sync:** Connect your GitHub account via OAuth and switch effortlessly between public and private repositories and branches.
- **Automatic README Mounting:** Automatically detects and loads the existing `README.md` from your connected repository so you can refine it right away.
- **Dynamic Repository Image Browser & Preview:** Indexes all images inside your repository dynamically, previews existing repository assets (including private repo images) inside the editor, and lets you upload new screenshots directly into any repo folder.
- **One-Click Commit & Push:** Push your finalized `README.md` directly back to GitHub with a custom commit message without touching a terminal.

### Full README Writer & Beautifier
- **Distraction-Free Rich-Text Canvas:** Write headings, lists, blockquotes, links, dividers, and code blocks naturally using `/` slash commands or the formatting strip, with a live heading outline for instant navigation.
- **Write, Code & GitHub Preview Modes:** Switch fluidly between rich-text `Write`, editable Markdown/HTML `Code`, and an accurate GitHub `Light` / `Dark` `Preview`.
- **Flexible Image Organization:** Arrange `1 Image`, `2-Col`, `3-Col`, or `2x2` showcase grids with drag-and-drop previews, optional captions, and a precision `1%` to `100%` width slider.
- **Effortless Video & Demo Embeds:** Embed clean YouTube cover cards with customizable watch shields, autoplay GIF/WebP loops, or native GitHub video URLs.
- **Drag-and-Drop Shield Organization:** Reorder shields freely by dragging, split rows with row breaks, adjust left, center, right, or vertical stack alignment, or move entire badge blocks anywhere in your document.
- **Import, Copy & Export Anywhere:** Upload an existing `.md` file from your computer (or drop it right onto the canvas), copy clean Markdown or HTML in one click, or download a ready-to-ship `README.md`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Editor Engine:** Tiptap (StarterKit, Table, Link, TextAlign, Custom NodeViews)
- **Markdown & Sanitization:** Marked, DOMPurify
- **Auth & Deployment:** GitHub OAuth Serverless Functions, Vite 6, Vercel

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
2. `vercel.json` is preconfigured for Vite (`npm run build` outputting to `dist`) and serverless GitHub OAuth routes under `/api/github/*`.
3. Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in Vercel Environment Variables to enable live GitHub OAuth repo sync, then click **Deploy**.

## Author & License

Developed by **Nafiz Barakah** ([GitHub](https://github.com/shaikhnafiz) &middot; [Facebook](https://www.facebook.com/nafizbarakah))

Distributed under the **MIT License**. See [LICENSE](./LICENSE) for details.
