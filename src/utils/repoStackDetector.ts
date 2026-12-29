import { ShieldItem, ShieldStyle } from '../types/studio';
import { createUid, parseGitHubRepo } from './shieldUrl';

export interface DetectedRepoStack {
  repoFullName: string;
  branch: string;
  scannedFiles: string[];
  dynamicBadges: ShieldItem[];
  techBadges: ShieldItem[];
}

interface TechRule {
  id: string;
  title: string;
  label: string;
  defaultMessage: string;
  color: string;
  logo: string;
  logoColor?: string;
  npmKeys?: string[];
  pyKeys?: string[];
  rustKeys?: string[];
  goKeys?: string[];
  phpKeys?: string[];
  rubyKeys?: string[];
  filePatterns?: RegExp[];
  languages?: string[];
}

const TECH_RULES: TechRule[] = [
  // Frontend
  {
    id: 'react',
    title: 'React',
    label: 'React',
    defaultMessage: 'UI',
    color: '20232a',
    logo: 'react',
    logoColor: '61DAFB',
    npmKeys: ['react', 'react-dom'],
  },
  {
    id: 'nextjs',
    title: 'Next.js',
    label: 'Next.js',
    defaultMessage: 'Framework',
    color: '000000',
    logo: 'nextdotjs',
    logoColor: 'white',
    npmKeys: ['next'],
  },
  {
    id: 'vite',
    title: 'Vite',
    label: 'Vite',
    defaultMessage: 'Bundler',
    color: '646CFF',
    logo: 'vite',
    logoColor: 'white',
    npmKeys: ['vite'],
    filePatterns: [/^vite\.config\./i],
  },
  {
    id: 'tailwind',
    title: 'Tailwind CSS',
    label: 'Tailwind_CSS',
    defaultMessage: 'Styling',
    color: '06B6D4',
    logo: 'tailwindcss',
    logoColor: 'white',
    npmKeys: ['tailwindcss', '@tailwindcss/vite'],
    filePatterns: [/^tailwind\.config\./i],
  },
  {
    id: 'vue',
    title: 'Vue.js',
    label: 'Vue.js',
    defaultMessage: '3',
    color: '4FC08D',
    logo: 'vuedotjs',
    logoColor: 'white',
    npmKeys: ['vue'],
  },
  {
    id: 'svelte',
    title: 'Svelte',
    label: 'Svelte',
    defaultMessage: 'UI',
    color: 'FF3E00',
    logo: 'svelte',
    logoColor: 'white',
    npmKeys: ['svelte'],
  },
  {
    id: 'angular',
    title: 'Angular',
    label: 'Angular',
    defaultMessage: 'Framework',
    color: 'DD0031',
    logo: 'angular',
    logoColor: 'white',
    npmKeys: ['@angular/core'],
  },
  {
    id: 'astro',
    title: 'Astro',
    label: 'Astro',
    defaultMessage: 'Web',
    color: 'BC52EE',
    logo: 'astro',
    logoColor: 'white',
    npmKeys: ['astro'],
  },

  // Languages
  {
    id: 'typescript',
    title: 'TypeScript',
    label: 'TypeScript',
    defaultMessage: 'Typed',
    color: '3178C6',
    logo: 'typescript',
    logoColor: 'white',
    npmKeys: ['typescript'],
    filePatterns: [/^tsconfig\.json$/i],
    languages: ['TypeScript'],
  },
  {
    id: 'javascript',
    title: 'JavaScript',
    label: 'JavaScript',
    defaultMessage: 'ES2024',
    color: 'F7DF1E',
    logo: 'javascript',
    logoColor: 'black',
    languages: ['JavaScript'],
  },
  {
    id: 'python',
    title: 'Python',
    label: 'Python',
    defaultMessage: '3.x',
    color: '3776AB',
    logo: 'python',
    logoColor: 'white',
    filePatterns: [/^requirements\.txt$/i, /^pyproject\.toml$/i],
    languages: ['Python'],
  },
  {
    id: 'rust',
    title: 'Rust',
    label: 'Rust',
    defaultMessage: 'Edition',
    color: '000000',
    logo: 'rust',
    logoColor: 'white',
    filePatterns: [/^Cargo\.toml$/i],
    languages: ['Rust'],
  },
  {
    id: 'go',
    title: 'Go',
    label: 'Go',
    defaultMessage: 'Lang',
    color: '00ADD8',
    logo: 'go',
    logoColor: 'white',
    filePatterns: [/^go\.mod$/i],
    languages: ['Go'],
  },
  {
    id: 'java',
    title: 'Java',
    label: 'Java',
    defaultMessage: 'JVM',
    color: '007396',
    logo: 'openjdk',
    logoColor: 'white',
    filePatterns: [/^pom\.xml$/i, /^build\.gradle(\.kts)?$/i],
    languages: ['Java'],
  },
  {
    id: 'php',
    title: 'PHP',
    label: 'PHP',
    defaultMessage: 'Backend',
    color: '777BB4',
    logo: 'php',
    logoColor: 'white',
    filePatterns: [/^composer\.json$/i],
    languages: ['PHP'],
  },
  {
    id: 'flutter',
    title: 'Flutter',
    label: 'Flutter',
    defaultMessage: 'Cross-Platform',
    color: '02569B',
    logo: 'flutter',
    logoColor: 'white',
    filePatterns: [/^pubspec\.yaml$/i],
    languages: ['Dart'],
  },

  // Backend & Frameworks
  {
    id: 'nodejs',
    title: 'Node.js',
    label: 'Node.js',
    defaultMessage: 'Runtime',
    color: '339933',
    logo: 'nodedotjs',
    logoColor: 'white',
    npmKeys: ['@types/node'],
  },
  {
    id: 'express',
    title: 'Express',
    label: 'Express.js',
    defaultMessage: 'API',
    color: '000000',
    logo: 'express',
    logoColor: 'white',
    npmKeys: ['express'],
  },
  {
    id: 'nestjs',
    title: 'NestJS',
    label: 'NestJS',
    defaultMessage: 'API',
    color: 'E0234E',
    logo: 'nestjs',
    logoColor: 'white',
    npmKeys: ['@nestjs/core'],
  },
  {
    id: 'fastapi',
    title: 'FastAPI',
    label: 'FastAPI',
    defaultMessage: 'Python',
    color: '009688',
    logo: 'fastapi',
    logoColor: 'white',
    pyKeys: ['fastapi'],
  },
  {
    id: 'django',
    title: 'Django',
    label: 'Django',
    defaultMessage: 'Python',
    color: '092E20',
    logo: 'django',
    logoColor: 'white',
    pyKeys: ['django'],
  },
  {
    id: 'flask',
    title: 'Flask',
    label: 'Flask',
    defaultMessage: 'Python',
    color: '000000',
    logo: 'flask',
    logoColor: 'white',
    pyKeys: ['flask'],
  },
  {
    id: 'laravel',
    title: 'Laravel',
    label: 'Laravel',
    defaultMessage: 'PHP',
    color: 'FF2D20',
    logo: 'laravel',
    logoColor: 'white',
    phpKeys: ['laravel/framework'],
  },
  {
    id: 'rails',
    title: 'Ruby on Rails',
    label: 'Rails',
    defaultMessage: 'Ruby',
    color: 'CC0000',
    logo: 'rubyonrails',
    logoColor: 'white',
    rubyKeys: ['rails'],
  },
  {
    id: 'graphql',
    title: 'GraphQL',
    label: 'GraphQL',
    defaultMessage: 'API',
    color: 'E10098',
    logo: 'graphql',
    logoColor: 'white',
    npmKeys: ['graphql', '@apollo/server', '@apollo/client'],
  },
  {
    id: 'prisma',
    title: 'Prisma',
    label: 'Prisma',
    defaultMessage: 'ORM',
    color: '2D3748',
    logo: 'prisma',
    logoColor: 'white',
    npmKeys: ['prisma', '@prisma/client'],
  },
  {
    id: 'drizzle',
    title: 'Drizzle ORM',
    label: 'Drizzle',
    defaultMessage: 'ORM',
    color: 'C5F74F',
    logo: 'drizzle',
    logoColor: 'black',
    npmKeys: ['drizzle-orm'],
  },

  // Databases
  {
    id: 'postgres',
    title: 'PostgreSQL',
    label: 'PostgreSQL',
    defaultMessage: 'DB',
    color: '4169E1',
    logo: 'postgresql',
    logoColor: 'white',
    npmKeys: ['pg', 'postgres'],
    pyKeys: ['psycopg2', 'psycopg2-binary', 'psycopg', 'asyncpg'],
    goKeys: ['github.com/lib/pq', 'github.com/jackc/pgx'],
    rustKeys: ['sqlx', 'tokio-postgres', 'diesel'],
  },
  {
    id: 'mongodb',
    title: 'MongoDB',
    label: 'MongoDB',
    defaultMessage: 'NoSQL',
    color: '47A248',
    logo: 'mongodb',
    logoColor: 'white',
    npmKeys: ['mongoose', 'mongodb'],
    pyKeys: ['pymongo', 'motor'],
  },
  {
    id: 'redis',
    title: 'Redis',
    label: 'Redis',
    defaultMessage: 'Cache',
    color: 'DC382D',
    logo: 'redis',
    logoColor: 'white',
    npmKeys: ['redis', 'ioredis'],
    pyKeys: ['redis'],
  },
  {
    id: 'supabase',
    title: 'Supabase',
    label: 'Supabase',
    defaultMessage: 'BaaS',
    color: '3ECF8E',
    logo: 'supabase',
    logoColor: 'white',
    npmKeys: ['@supabase/supabase-js'],
    pyKeys: ['supabase'],
  },
  {
    id: 'firebase',
    title: 'Firebase',
    label: 'Firebase',
    defaultMessage: 'Cloud',
    color: 'FFCA28',
    logo: 'firebase',
    logoColor: 'black',
    npmKeys: ['firebase', 'firebase-admin'],
  },
  {
    id: 'sqlite',
    title: 'SQLite',
    label: 'SQLite',
    defaultMessage: 'DB',
    color: '003B57',
    logo: 'sqlite',
    logoColor: 'white',
    npmKeys: ['better-sqlite3', 'sqlite3'],
  },

  // Testing & Tools
  {
    id: 'vitest',
    title: 'Vitest',
    label: 'Vitest',
    defaultMessage: 'Tested',
    color: '6E9F18',
    logo: 'vitest',
    logoColor: 'white',
    npmKeys: ['vitest'],
  },
  {
    id: 'jest',
    title: 'Jest',
    label: 'Jest',
    defaultMessage: 'Tested',
    color: 'C21325',
    logo: 'jest',
    logoColor: 'white',
    npmKeys: ['jest'],
  },
  {
    id: 'playwright',
    title: 'Playwright',
    label: 'Playwright',
    defaultMessage: 'E2E',
    color: '2EAD33',
    logo: 'playwright',
    logoColor: 'white',
    npmKeys: ['playwright', '@playwright/test'],
  },

  // DevOps & Hosting
  {
    id: 'docker',
    title: 'Docker',
    label: 'Docker',
    defaultMessage: 'Ready',
    color: '2496ED',
    logo: 'docker',
    logoColor: 'white',
    filePatterns: [/^Dockerfile$/i, /^docker-compose\.ya?ml$/i],
  },
  {
    id: 'vercel',
    title: 'Vercel',
    label: 'Deployed_on',
    defaultMessage: 'Vercel',
    color: '000000',
    logo: 'vercel',
    logoColor: 'white',
    filePatterns: [/^vercel\.json$/i],
  },
  {
    id: 'netlify',
    title: 'Netlify',
    label: 'Deployed_on',
    defaultMessage: 'Netlify',
    color: '00C7B7',
    logo: 'netlify',
    logoColor: 'white',
    filePatterns: [/^netlify\.toml$/i],
  },
  {
    id: 'cloudflare',
    title: 'Cloudflare',
    label: 'Cloudflare',
    defaultMessage: 'Edge',
    color: 'F38020',
    logo: 'cloudflare',
    logoColor: 'white',
    filePatterns: [/^wrangler\.(toml|jsonc?)$/i],
  },
];

function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function cleanSemverMajor(raw?: string): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const major = m[1].split('.')[0];
  return major ? `v${major}` : null;
}

async function fetchRepoFileText(
  repoFullName: string,
  filePath: string,
  branch: string,
  headers: Record<string, string>
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repoFullName}/contents/${encodeURI(filePath)}?ref=${encodeURIComponent(branch)}`,
      { headers }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { content?: string };
    return json.content ? decodeBase64Utf8(json.content) : null;
  } catch {
    return null;
  }
}

export async function detectRepoStack(
  rawRepoInput: string,
  preferredBranch?: string,
  token?: string | null,
  style: ShieldStyle = 'for-the-badge'
): Promise<DetectedRepoStack> {
  const repoFullName = parseGitHubRepo(rawRepoInput.trim());
  if (!repoFullName || !repoFullName.includes('/')) {
    throw new Error('Enter a valid GitHub repo (e.g. owner/repo).');
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const repoRes = await fetch(`https://api.github.com/repos/${repoFullName}`, {
    headers,
  });
  if (!repoRes.ok) {
    throw new Error(
      repoRes.status === 404
        ? `Repository "${repoFullName}" not found (or private without login).`
        : `GitHub API error (${repoRes.status}).`
    );
  }

  const repoMeta = (await repoRes.json()) as {
    default_branch?: string;
    license?: { spdx_id?: string; name?: string } | null;
    language?: string | null;
  };
  const branch = preferredBranch || repoMeta.default_branch || 'main';

  const [treeRes, langRes] = await Promise.all([
    fetch(
      `https://api.github.com/repos/${repoFullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers }
    ),
    fetch(`https://api.github.com/repos/${repoFullName}/languages`, { headers }),
  ]);

  const treeJson = treeRes.ok
    ? ((await treeRes.json()) as { tree?: { path: string; type: string }[] })
    : { tree: [] };
  const filePaths = (treeJson.tree || [])
    .filter((t) => t.type === 'blob')
    .map((t) => t.path);

  const langJson = langRes.ok
    ? ((await langRes.json()) as Record<string, number>)
    : {};
  const repoLanguages = Object.keys(langJson);

  const scannedFiles: string[] = [];
  const npmDeps: Record<string, string> = {};
  let pyText = '';
  let rustText = '';
  let goText = '';
  let phpText = '';
  let rubyText = '';

  // Identify key manifest files (root + shallow nested packages)
  const pkgPaths = filePaths
    .filter((p) => /(?:^|\/)package\.json$/i.test(p) && !p.includes('node_modules'))
    .sort((a, b) => a.length - b.length)
    .slice(0, 3);
  const pyPaths = filePaths
    .filter((p) => /(?:^|\/)(requirements\.txt|pyproject\.toml)$/i.test(p))
    .slice(0, 2);
  const cargoPath = filePaths.find((p) => /(?:^|\/)Cargo\.toml$/i.test(p));
  const goPath = filePaths.find((p) => /(?:^|\/)go\.mod$/i.test(p));
  const phpPath = filePaths.find((p) => /(?:^|\/)composer\.json$/i.test(p));
  const rubyPath = filePaths.find((p) => /(?:^|\/)Gemfile$/i.test(p));

  const fetchTasks: Promise<void>[] = [];

  for (const p of pkgPaths) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, p, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(p);
        try {
          const parsed = JSON.parse(txt) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
            peerDependencies?: Record<string, string>;
          };
          Object.assign(
            npmDeps,
            parsed.peerDependencies || {},
            parsed.devDependencies || {},
            parsed.dependencies || {}
          );
        } catch {
          // ignore invalid json
        }
      })
    );
  }

  for (const p of pyPaths) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, p, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(p);
        pyText += `\n${txt.toLowerCase()}`;
      })
    );
  }

  if (cargoPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, cargoPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(cargoPath);
        rustText = txt.toLowerCase();
      })
    );
  }

  if (goPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, goPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(goPath);
        goText = txt.toLowerCase();
      })
    );
  }

  if (phpPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, phpPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(phpPath);
        phpText = txt.toLowerCase();
      })
    );
  }

  if (rubyPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, rubyPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(rubyPath);
        rubyText = txt.toLowerCase();
      })
    );
  }

  await Promise.all(fetchTasks);

  // Detect Dynamic GitHub Badges
  const dynamicBadges: ShieldItem[] = [
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `GitHub Stars (${repoFullName})`,
      label: 'GitHub Stars',
      message: repoFullName,
      color: 'eab308',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/stars',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/stargazers`,
      alt: 'GitHub Stars',
    },
  ];

  const hasLicenseFile = filePaths.some((p) => /^LICENSE(?:\.md|\.txt)?$/i.test(p));
  if (hasLicenseFile || (repoMeta.license?.spdx_id && repoMeta.license.spdx_id !== 'NOASSERTION')) {
    if (hasLicenseFile) scannedFiles.push('LICENSE');
    dynamicBadges.push({
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `License (${repoFullName})`,
      label: 'License',
      message: repoFullName,
      color: '22c55e',
      style,
      logo: 'opensourceinitiative',
      logoColor: 'white',
      dynamicEndpoint: 'github/license',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/blob/${branch}/LICENSE`,
      alt: 'License',
    });
  }

  if (repoMeta.language) {
    dynamicBadges.push({
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Top Language (${repoFullName})`,
      label: 'Top Language',
      message: repoFullName,
      color: '3178c6',
      style,
      logo: 'codefactor',
      logoColor: 'white',
      dynamicEndpoint: 'github/languages/top',
      dynamicTarget: repoFullName,
      alt: 'Top Language',
    });
  }

  const workflowPath = filePaths.find((p) =>
    /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(p)
  );
  if (workflowPath) {
    scannedFiles.push(workflowPath);
    const wfName = workflowPath.split('/').pop() || 'ci.yml';
    dynamicBadges.push({
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `CI Status (${wfName})`,
      label: 'Actions',
      message: repoFullName,
      color: '22c55e',
      style,
      logo: 'githubactions',
      logoColor: 'white',
      dynamicEndpoint: 'github/actions/workflow/status',
      dynamicTarget: repoFullName,
      dynamicExtra: wfName,
      linkUrl: `https://github.com/${repoFullName}/actions`,
      alt: 'GitHub Actions Status',
    });
  }

  dynamicBadges.push({
    id: createUid('sh'),
    kind: 'dynamic-github',
    title: `Last Commit (${repoFullName})`,
    label: 'Last Commit',
    message: repoFullName,
    color: '8b5cf6',
    style,
    logo: 'git',
    logoColor: 'white',
    dynamicEndpoint: 'github/last-commit',
    dynamicTarget: repoFullName,
    linkUrl: `https://github.com/${repoFullName}/commits`,
    alt: 'Last Commit',
  });

  // Match Tech Stack Rules
  const techBadges: ShieldItem[] = [];
  const matchedIds = new Set<string>();

  for (const rule of TECH_RULES) {
    let matched = false;
    let versionMsg: string | null = null;

    if (rule.npmKeys) {
      for (const k of rule.npmKeys) {
        if (npmDeps[k]) {
          matched = true;
          versionMsg = cleanSemverMajor(npmDeps[k]);
          break;
        }
      }
    }

    if (!matched && rule.pyKeys && pyText) {
      for (const k of rule.pyKeys) {
        if (new RegExp(`(^|[^a-z0-9_-])${k}([^a-z0-9_-]|$)`, 'i').test(pyText)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.rustKeys && rustText) {
      for (const k of rule.rustKeys) {
        if (rustText.includes(k.toLowerCase())) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.goKeys && goText) {
      for (const k of rule.goKeys) {
        if (goText.includes(k.toLowerCase())) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.phpKeys && phpText) {
      for (const k of rule.phpKeys) {
        if (phpText.includes(k.toLowerCase())) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.rubyKeys && rubyText) {
      for (const k of rule.rubyKeys) {
        if (rubyText.includes(k.toLowerCase())) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.filePatterns) {
      for (const fp of filePaths) {
        const fileName = fp.split('/').pop() || fp;
        if (rule.filePatterns.some((rx) => rx.test(fileName) || rx.test(fp))) {
          matched = true;
          if (!scannedFiles.includes(fp) && scannedFiles.length < 10) {
            scannedFiles.push(fp);
          }
          break;
        }
      }
    }

    if (!matched && rule.languages) {
      if (rule.languages.some((l) => repoLanguages.includes(l))) {
        matched = true;
      }
    }

    if (matched && !matchedIds.has(rule.id)) {
      matchedIds.add(rule.id);
      techBadges.push({
        id: createUid('sh'),
        kind: 'static',
        title: rule.title,
        label: rule.label,
        message: versionMsg || rule.defaultMessage,
        color: rule.color,
        style,
        logo: rule.logo,
        logoColor: rule.logoColor || 'white',
        alt: rule.title,
      });
    }
  }

  return {
    repoFullName,
    branch,
    scannedFiles: Array.from(new Set(scannedFiles)),
    dynamicBadges,
    techBadges,
  };
}
