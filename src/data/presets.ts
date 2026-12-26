import { DynamicGitHubPreset, TechPreset } from '../types/studio';

export const DYNAMIC_GITHUB_PRESETS: DynamicGitHubPreset[] = [
  {
    id: 'gh-stars',
    name: 'GitHub Stars',
    category: 'Popularity',
    description: 'Live repository star count',
    endpoint: 'github/stars',
    needsRepo: true,
    defaultColor: 'eab308',
    defaultLogo: 'github',
    defaultLinkSuffix: '/stargazers',
  },
  {
    id: 'gh-forks',
    name: 'GitHub Forks',
    category: 'Popularity',
    description: 'Live fork count',
    endpoint: 'github/forks',
    needsRepo: true,
    defaultColor: '3b82f6',
    defaultLogo: 'github',
    defaultLinkSuffix: '/network/members',
  },
  {
    id: 'gh-watchers',
    name: 'Watchers',
    category: 'Popularity',
    description: 'Users watching this repo',
    endpoint: 'github/watchers',
    needsRepo: true,
    defaultColor: '06b6d4',
    defaultLogo: 'github',
    defaultLinkSuffix: '/watchers',
  },
  {
    id: 'gh-license',
    name: 'License',
    category: 'Code & Releases',
    description: 'Auto-detected repository license',
    endpoint: 'github/license',
    needsRepo: true,
    defaultColor: '22c55e',
    defaultLogo: 'opensourceinitiative',
    defaultLinkSuffix: '/blob/main/LICENSE',
  },
  {
    id: 'gh-last-commit',
    name: 'Last Commit',
    category: 'Activity',
    description: 'Date of most recent commit',
    endpoint: 'github/last-commit',
    needsRepo: true,
    defaultColor: '8b5cf6',
    defaultLogo: 'git',
    defaultLinkSuffix: '/commits',
  },
  {
    id: 'gh-commit-activity',
    name: 'Commit Activity (Monthly)',
    category: 'Activity',
    description: 'Commits per month',
    endpoint: 'github/commit-activity/m',
    needsRepo: true,
    defaultColor: '6366f1',
    defaultLogo: 'github',
    defaultLinkSuffix: '/pulse',
  },
  {
    id: 'gh-contributors',
    name: 'Contributors',
    category: 'Activity',
    description: 'Total contributor count',
    endpoint: 'github/contributors',
    needsRepo: true,
    defaultColor: 'f97316',
    defaultLogo: 'github',
    defaultLinkSuffix: '/graphs/contributors',
  },
  {
    id: 'gh-issues',
    name: 'Open Issues',
    category: 'Issues & PRs',
    description: 'Active open issues count',
    endpoint: 'github/issues',
    needsRepo: true,
    defaultColor: 'ef4444',
    defaultLogo: 'github',
    defaultLinkSuffix: '/issues',
  },
  {
    id: 'gh-issues-closed',
    name: 'Closed Issues',
    category: 'Issues & PRs',
    description: 'Resolved issues count',
    endpoint: 'github/issues-closed',
    needsRepo: true,
    defaultColor: '10b981',
    defaultLogo: 'github',
    defaultLinkSuffix: '/issues?q=is%3Aissue+is%3Aclosed',
  },
  {
    id: 'gh-prs',
    name: 'Open Pull Requests',
    category: 'Issues & PRs',
    description: 'Active open PRs',
    endpoint: 'github/issues-pr',
    needsRepo: true,
    defaultColor: '14b8a6',
    defaultLogo: 'github',
    defaultLinkSuffix: '/pulls',
  },
  {
    id: 'gh-prs-closed',
    name: 'Closed Pull Requests',
    category: 'Issues & PRs',
    description: 'Merged/closed PRs',
    endpoint: 'github/issues-pr-closed',
    needsRepo: true,
    defaultColor: '8b5cf6',
    defaultLogo: 'github',
    defaultLinkSuffix: '/pulls?q=is%3Apr+is%3Aclosed',
  },
  {
    id: 'gh-release',
    name: 'Latest Release',
    category: 'Code & Releases',
    description: 'Latest GitHub release version',
    endpoint: 'github/v/release',
    needsRepo: true,
    defaultColor: '0ea5e9',
    defaultLogo: 'github',
    defaultLinkSuffix: '/releases',
  },
  {
    id: 'gh-tag',
    name: 'Latest Tag',
    category: 'Code & Releases',
    description: 'Latest Git tag',
    endpoint: 'github/v/tag',
    needsRepo: true,
    defaultColor: '64748b',
    defaultLogo: 'git',
    defaultLinkSuffix: '/tags',
  },
  {
    id: 'gh-downloads',
    name: 'Downloads (All Releases)',
    category: 'Code & Releases',
    description: 'Total downloads across all GitHub releases',
    endpoint: 'github/downloads',
    needsRepo: true,
    defaultColor: 'ec4899',
    defaultLogo: 'github',
    defaultExtra: 'total',
    defaultLinkSuffix: '/releases',
  },
  {
    id: 'gh-top-lang',
    name: 'Top Language',
    category: 'Code & Releases',
    description: 'Primary language of repository',
    endpoint: 'github/languages/top',
    needsRepo: true,
    defaultColor: '3178c6',
    defaultLogo: 'codefactor',
  },
  {
    id: 'gh-repo-size',
    name: 'Repo Size',
    category: 'Code & Releases',
    description: 'Total repository size',
    endpoint: 'github/repo-size',
    needsRepo: true,
    defaultColor: '475569',
    defaultLogo: 'files',
  },
  {
    id: 'gh-code-size',
    name: 'Code Size',
    category: 'Code & Releases',
    description: 'Total code size in bytes',
    endpoint: 'github/code-size',
    needsRepo: true,
    defaultColor: '64748b',
    defaultLogo: 'github',
  },
  {
    id: 'gh-workflow',
    name: 'GitHub Actions Status',
    category: 'Activity',
    description: 'CI/CD build status for workflow file',
    endpoint: 'github/actions/workflow/status',
    needsRepo: true,
    needsWorkflow: true,
    defaultColor: '22c55e',
    defaultLogo: 'githubactions',
    defaultLinkSuffix: '/actions',
  },
  {
    id: 'gh-followers',
    name: 'GitHub Followers',
    category: 'Profile & Traffic',
    description: 'Live follower count for a GitHub user',
    endpoint: 'github/followers',
    needsRepo: false,
    needsUser: true,
    defaultColor: '0ea5e9',
    defaultLogo: 'github',
  },
  {
    id: 'gh-profile-views',
    name: 'Profile Views Counter',
    category: 'Profile & Traffic',
    description: 'Dynamic visitor counter for your GitHub profile',
    endpoint: 'komarev',
    needsRepo: false,
    needsUser: true,
    defaultColor: '6366f1',
    directUrlTemplate: (username, color, style) => {
      const cleanColor = color.replace(/^#/, '') || '6366f1';
      const mappedStyle =
        style === 'for-the-badge' ? 'for-the-badge' : style === 'flat-square' ? 'flat-square' : 'flat';
      return `https://komarev.com/ghpvc/?username=${encodeURIComponent(username)}&color=${cleanColor}&style=${mappedStyle}&label=PROFILE+VIEWS`;
    },
  },
];

export const TECH_STACK_PRESETS: TechPreset[] = [
  // Frontend
  { name: 'React', category: 'Frontend', label: 'React', message: '19', color: '20232a', logo: 'react', logoColor: '61DAFB' },
  { name: 'Next.js', category: 'Frontend', label: 'Next.js', message: '15', color: '000000', logo: 'nextdotjs', logoColor: 'white' },
  { name: 'Vite', category: 'Frontend', label: 'Vite', message: '6', color: '646CFF', logo: 'vite', logoColor: 'white' },
  { name: 'Tailwind CSS', category: 'Frontend', label: 'Tailwind_CSS', message: 'v4', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white' },
  { name: 'Vue.js', category: 'Frontend', label: 'Vue.js', message: '3', color: '4FC08D', logo: 'vuedotjs', logoColor: 'white' },
  { name: 'Svelte', category: 'Frontend', label: 'Svelte', message: '5', color: 'FF3E00', logo: 'svelte', logoColor: 'white' },
  { name: 'Angular', category: 'Frontend', label: 'Angular', message: '19', color: 'DD0031', logo: 'angular', logoColor: 'white' },
  { name: 'HTML5', category: 'Frontend', label: 'HTML5', message: 'Markup', color: 'E34F26', logo: 'html5', logoColor: 'white' },

  // Languages
  { name: 'TypeScript', category: 'Language', label: 'TypeScript', message: '5.x', color: '3178C6', logo: 'typescript', logoColor: 'white' },
  { name: 'JavaScript', category: 'Language', label: 'JavaScript', message: 'ES2024', color: 'F7DF1E', logo: 'javascript', logoColor: 'black' },
  { name: 'Python', category: 'Language', label: 'Python', message: '3.12', color: '3776AB', logo: 'python', logoColor: 'white' },
  { name: 'Rust', category: 'Language', label: 'Rust', message: 'Edition_2024', color: '000000', logo: 'rust', logoColor: 'white' },
  { name: 'Go', category: 'Language', label: 'Go', message: '1.24', color: '00ADD8', logo: 'go', logoColor: 'white' },
  { name: 'C++', category: 'Language', label: 'C++', message: '20', color: '00599C', logo: 'cplusplus', logoColor: 'white' },

  // Backend
  { name: 'Node.js', category: 'Backend', label: 'Node.js', message: '22_LTS', color: '339933', logo: 'nodedotjs', logoColor: 'white' },
  { name: 'Express', category: 'Backend', label: 'Express.js', message: 'API', color: '000000', logo: 'express', logoColor: 'white' },
  { name: 'FastAPI', category: 'Backend', label: 'FastAPI', message: 'Python', color: '009688', logo: 'fastapi', logoColor: 'white' },
  { name: 'Django', category: 'Backend', label: 'Django', message: '5.x', color: '092E20', logo: 'django', logoColor: 'white' },
  { name: 'GraphQL', category: 'Backend', label: 'GraphQL', message: 'API', color: 'E10098', logo: 'graphql', logoColor: 'white' },
  { name: 'Prisma', category: 'Backend', label: 'Prisma', message: 'ORM', color: '2D3748', logo: 'prisma', logoColor: 'white' },

  // Database
  { name: 'PostgreSQL', category: 'Database', label: 'PostgreSQL', message: '16', color: '4169E1', logo: 'postgresql', logoColor: 'white' },
  { name: 'MongoDB', category: 'Database', label: 'MongoDB', message: 'NoSQL', color: '47A248', logo: 'mongodb', logoColor: 'white' },
  { name: 'Redis', category: 'Database', label: 'Redis', message: 'Cache', color: 'DC382D', logo: 'redis', logoColor: 'white' },
  { name: 'Supabase', category: 'Database', label: 'Supabase', message: 'BaaS', color: '3ECF8E', logo: 'supabase', logoColor: 'white' },
  { name: 'Firebase', category: 'Database', label: 'Firebase', message: 'Cloud', color: 'FFCA28', logo: 'firebase', logoColor: 'black' },
  { name: 'SQLite', category: 'Database', label: 'SQLite', message: 'Local', color: '003B57', logo: 'sqlite', logoColor: 'white' },

  // DevOps & Cloud
  { name: 'Vercel', category: 'DevOps & Cloud', label: 'Deployed_on', message: 'Vercel', color: '000000', logo: 'vercel', logoColor: 'white' },
  { name: 'Docker', category: 'DevOps & Cloud', label: 'Docker', message: 'Ready', color: '2496ED', logo: 'docker', logoColor: 'white' },
  { name: 'GitHub Actions', category: 'DevOps & Cloud', label: 'CI/CD', message: 'GitHub_Actions', color: '2088FF', logo: 'githubactions', logoColor: 'white' },
  { name: 'Cloudflare', category: 'DevOps & Cloud', label: 'Cloudflare', message: 'Edge', color: 'F38020', logo: 'cloudflare', logoColor: 'white' },
  { name: 'Linux', category: 'DevOps & Cloud', label: 'Linux', message: 'Compatible', color: 'FCC624', logo: 'linux', logoColor: 'black' },

  // Status & Social
  { name: 'PRs Welcome', category: 'Status & Social', label: 'PRs', message: 'Welcome', color: '22c55e', logo: 'github', logoColor: 'white' },
  { name: 'MIT License', category: 'Status & Social', label: 'License', message: 'MIT', color: '3b82f6', logo: 'opensourceinitiative', logoColor: 'white' },
  { name: 'Maintained', category: 'Status & Social', label: 'Maintained', message: 'Yes', color: '10b981', logo: 'checkmarx', logoColor: 'white' },
  { name: 'LinkedIn', category: 'Status & Social', label: 'LinkedIn', message: 'Connect', color: '0A66C2', logo: 'linkedin', logoColor: 'white' },
  { name: 'Discord', category: 'Status & Social', label: 'Discord', message: 'Join_Server', color: '5865F2', logo: 'discord', logoColor: 'white' },
  { name: 'YouTube', category: 'Status & Social', label: 'YouTube', message: 'Watch_Demo', color: 'FF0000', logo: 'youtube', logoColor: 'white' },
];

export interface SimpleIconEntry {
  slug: string;
  label: string;
}

export const SIMPLE_ICON_CATALOG: SimpleIconEntry[] = [
  { slug: 'github', label: 'GitHub' },
  { slug: 'react', label: 'React' },
  { slug: 'nextdotjs', label: 'Next.js' },
  { slug: 'typescript', label: 'TypeScript' },
  { slug: 'javascript', label: 'JavaScript' },
  { slug: 'python', label: 'Python' },
  { slug: 'nodedotjs', label: 'Node.js' },
  { slug: 'tailwindcss', label: 'Tailwind CSS' },
  { slug: 'vite', label: 'Vite' },
  { slug: 'vercel', label: 'Vercel' },
  { slug: 'docker', label: 'Docker' },
  { slug: 'postgresql', label: 'PostgreSQL' },
  { slug: 'mongodb', label: 'MongoDB' },
  { slug: 'supabase', label: 'Supabase' },
  { slug: 'firebase', label: 'Firebase' },
  { slug: 'rust', label: 'Rust' },
  { slug: 'go', label: 'Go' },
  { slug: 'linux', label: 'Linux' },
  { slug: 'git', label: 'Git' },
  { slug: 'githubactions', label: 'GitHub Actions' },
  { slug: 'cloudflare', label: 'Cloudflare' },
  { slug: 'graphql', label: 'GraphQL' },
  { slug: 'figma', label: 'Figma' },
  { slug: 'discord', label: 'Discord' },
  { slug: 'youtube', label: 'YouTube' },
  { slug: 'linkedin', label: 'LinkedIn' },
  { slug: 'x', label: 'X / Twitter' },
  { slug: 'opensourceinitiative', label: 'Open Source' },
  { slug: 'npm', label: 'npm' },
  { slug: 'pypi', label: 'PyPI' },
  { slug: 'vuedotjs', label: 'Vue.js' },
  { slug: 'svelte', label: 'Svelte' },
  { slug: 'angular', label: 'Angular' },
  { slug: 'astro', label: 'Astro' },
  { slug: 'remix', label: 'Remix' },
  { slug: 'nuxt', label: 'Nuxt' },
  { slug: 'html5', label: 'HTML5' },
  { slug: 'css3', label: 'CSS3' },
  { slug: 'sass', label: 'Sass' },
  { slug: 'cplusplus', label: 'C++' },
  { slug: 'c', label: 'C' },
  { slug: 'csharp', label: 'C#' },
  { slug: 'dotnet', label: '.NET' },
  { slug: 'openjdk', label: 'Java' },
  { slug: 'kotlin', label: 'Kotlin' },
  { slug: 'swift', label: 'Swift' },
  { slug: 'dart', label: 'Dart' },
  { slug: 'flutter', label: 'Flutter' },
  { slug: 'php', label: 'PHP' },
  { slug: 'laravel', label: 'Laravel' },
  { slug: 'ruby', label: 'Ruby' },
  { slug: 'rubyonrails', label: 'Rails' },
  { slug: 'express', label: 'Express' },
  { slug: 'nestjs', label: 'NestJS' },
  { slug: 'fastapi', label: 'FastAPI' },
  { slug: 'django', label: 'Django' },
  { slug: 'flask', label: 'Flask' },
  { slug: 'spring', label: 'Spring' },
  { slug: 'prisma', label: 'Prisma' },
  { slug: 'drizzle', label: 'Drizzle' },
  { slug: 'redis', label: 'Redis' },
  { slug: 'mysql', label: 'MySQL' },
  { slug: 'sqlite', label: 'SQLite' },
  { slug: 'kubernetes', label: 'Kubernetes' },
  { slug: 'terraform', label: 'Terraform' },
  { slug: 'nginx', label: 'Nginx' },
  { slug: 'netlify', label: 'Netlify' },
  { slug: 'railway', label: 'Railway' },
  { slug: 'render', label: 'Render' },
  { slug: 'heroku', label: 'Heroku' },
  { slug: 'ubuntu', label: 'Ubuntu' },
  { slug: 'apple', label: 'Apple' },
  { slug: 'android', label: 'Android' },
  { slug: 'openai', label: 'OpenAI' },
  { slug: 'anthropic', label: 'Anthropic' },
  { slug: 'googlegemini', label: 'Gemini' },
  { slug: 'huggingface', label: 'Hugging Face' },
  { slug: 'stripe', label: 'Stripe' },
  { slug: 'notion', label: 'Notion' },
  { slug: 'slack', label: 'Slack' },
  { slug: 'telegram', label: 'Telegram' },
  { slug: 'twitch', label: 'Twitch' },
  { slug: 'instagram', label: 'Instagram' },
  { slug: 'gmail', label: 'Gmail' },
  { slug: 'postman', label: 'Postman' },
  { slug: 'jest', label: 'Jest' },
  { slug: 'vitest', label: 'Vitest' },
  { slug: 'cypress', label: 'Cypress' },
  { slug: 'playwright', label: 'Playwright' },
  { slug: 'redux', label: 'Redux' },
  { slug: 'threedotjs', label: 'Three.js' },
  { slug: 'bun', label: 'Bun' },
  { slug: 'deno', label: 'Deno' },
  { slug: 'pnpm', label: 'pnpm' },
  { slug: 'yarn', label: 'Yarn' },
];

export const POPULAR_SIMPLE_ICONS = SIMPLE_ICON_CATALOG.map((i) => i.slug);

export const COLOR_SWATCHES = [
  { name: 'Indigo', hex: '4f46e5' },
  { name: 'Blue', hex: '2563eb' },
  { name: 'Cyan', hex: '06b6d4' },
  { name: 'Emerald', hex: '10b981' },
  { name: 'Amber', hex: 'f59e0b' },
  { name: 'Rose', hex: 'e11d48' },
  { name: 'Violet', hex: '7c3aed' },
  { name: 'Slate', hex: '334155' },
  { name: 'Black', hex: '000000' },
];

export const README_TEMPLATES: { id: string; name: string; description: string; content: string }[] = [
  {
    id: 'modern',
    name: 'Modern Project README',
    description: 'Centered hero badges, features, side-by-side screenshots & setup guide',
    content: `<div align="center">

# Project Name

**A clean, fast, and modern project description goes right here.**

<!-- Paste or insert your centered Shield Row here -->

[Live Demo](#) · [Report Bug](#) · [Request Feature](#)

</div>

---

## ✨ Features

- 🚀 Fast & lightweight architecture
- 🎨 Clean UI with responsive layout
- 🔒 Secure and production-ready

---

## 📸 Screenshots

<!-- Use the Image Grid Builder tab to generate a 2-column side-by-side screenshot block and insert it here! -->

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://placehold.co/640x380/0f172a/94a3b8?text=Desktop+View" alt="Desktop View" width="100%" /><br />
      <sub><b>Desktop Dashboard</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="https://placehold.co/640x380/0f172a/94a3b8?text=Mobile+View" alt="Mobile View" width="100%" /><br />
      <sub><b>Mobile Experience</b></sub>
    </td>
  </tr>
</table>

---

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Tailwind CSS
- **Deployment:** Vercel

---

## 🚀 Getting Started

\`\`\`bash
git clone https://github.com/username/repo.git
cd repo
npm install
npm run dev
\`\`\`

---

## 📄 License

Distributed under the MIT License. See \`LICENSE\` for more information.
`,
  },
  {
    id: 'minimal',
    name: 'Minimal Open Source',
    description: 'Short & crisp README for libraries or CLI tools',
    content: `# Package / CLI Name

Brief one-line summary of what this tool does.

## Installation

\`\`\`bash
npm install your-package
\`\`\`

## Usage

\`\`\`ts
import { example } from 'your-package';
example();
\`\`\`

## License

MIT
`,
  },
  {
    id: 'profile',
    name: 'GitHub Profile README',
    description: 'Personal developer profile with bio, tech stack & social shields',
    content: `<div align="center">

# Hi there, I'm Developer Name 👋

**Full-Stack Developer · Open Source Enthusiast**

</div>

---

### 🔧 Tech Stack

<!-- Insert your arranged Tech Stack shields here -->

---

### 📸 Featured Projects

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://placehold.co/640x360/1e293b/cbd5e1?text=Project+One" alt="Project One" width="100%" /><br />
      <sub><b>Project One</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="https://placehold.co/640x360/1e293b/cbd5e1?text=Project+Two" alt="Project Two" width="100%" /><br />
      <sub><b>Project Two</b></sub>
    </td>
  </tr>
</table>
`,
  },
  {
    id: 'blank',
    name: 'Blank Canvas',
    description: 'Start fresh from scratch',
    content: `# My Project\n\nWrite your README here, or upload an existing \`README.md\` file above.\n`,
  },
];
