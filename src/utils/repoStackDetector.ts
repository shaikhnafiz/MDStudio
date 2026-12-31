import { ShieldItem, ShieldStyle } from '../types/studio';
import { createUid, parseGitHubRepo } from './shieldUrl';

export type TechCategory =
  | 'Language'
  | 'Frontend'
  | 'Backend'
  | 'Database'
  | 'Testing'
  | 'DevOps & Cloud'
  | 'AI & Services';

export const TECH_CATEGORY_ORDER: TechCategory[] = [
  'Language',
  'Frontend',
  'Backend',
  'Database',
  'Testing',
  'DevOps & Cloud',
  'AI & Services',
];

export interface LanguageStat {
  name: string;
  bytes: number;
  percent: number;
  color: string;
}

export interface TechGroup {
  category: TechCategory;
  badges: ShieldItem[];
}

export interface DetectedRepoStack {
  repoFullName: string;
  branch: string;
  scannedFiles: string[];
  languageBreakdown: LanguageStat[];
  badgePercentMap: Record<string, string>;
  dynamicBadges: ShieldItem[];
  optionalDynamicBadges: ShieldItem[];
  techBadges: ShieldItem[];
  techGroups: TechGroup[];
  warnings: string[];
}

interface ParsedManifests {
  npmDeps: Record<string, string>;
  nodeEngine?: string;
  packageManager?: string;
  pyText: string;
  pyVersion?: string;
  rustText: string;
  rustEdition?: string;
  goText: string;
  goVersion?: string;
  phpDeps: Record<string, string>;
  rubyText: string;
  javaText: string;
  dartText: string;
  nvmVersion?: string;
}

interface TechRule {
  id: string;
  category: TechCategory;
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
  javaKeys?: string[];
  dartKeys?: string[];
  filePatterns?: RegExp[];
  languages?: string[];
  customMatch?: (ctx: {
    manifests: ParsedManifests;
    filePaths: string[];
    repoLanguages: string[];
  }) => { matched: boolean; versionMsg?: string | null };
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#F7DF1E',
  Python: '#3776AB',
  Rust: '#DEA584',
  Go: '#00ADD8',
  Java: '#B07219',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  'C#': '#178600',
  'C++': '#F34B7D',
  C: '#555555',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Dart: '#00B4AB',
  HTML: '#E34C26',
  CSS: '#563D7C',
  SCSS: '#C6538C',
  Shell: '#89E051',
  Vue: '#41B883',
  Svelte: '#FF3E00',
  Astro: '#FF5A03',
  Dockerfile: '#384D54',
};

const TECH_RULES: TechRule[] = [
  // Languages
  {
    id: 'typescript',
    category: 'Language',
    title: 'TypeScript',
    label: 'TypeScript',
    defaultMessage: 'Typed',
    color: '3178C6',
    logo: 'typescript',
    logoColor: 'white',
    npmKeys: ['typescript'],
    filePatterns: [/^tsconfig(\..+)?\.json$/i],
    languages: ['TypeScript'],
  },
  {
    id: 'javascript',
    category: 'Language',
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
    category: 'Language',
    title: 'Python',
    label: 'Python',
    defaultMessage: '3.x',
    color: '3776AB',
    logo: 'python',
    logoColor: 'white',
    filePatterns: [/^requirements.*\.txt$/i, /^pyproject\.toml$/i, /^Pipfile$/i],
    languages: ['Python'],
    customMatch: ({ manifests, filePaths, repoLanguages }) => {
      const hasFile = filePaths.some((p) => {
        const name = p.split('/').pop() || p;
        return /^requirements.*\.txt$/i.test(name) || /^pyproject\.toml$/i.test(name) || /^Pipfile$/i.test(name);
      });
      if (!hasFile && !repoLanguages.includes('Python')) return { matched: false };
      return { matched: true, versionMsg: manifests.pyVersion || null };
    },
  },
  {
    id: 'rust',
    category: 'Language',
    title: 'Rust',
    label: 'Rust',
    defaultMessage: 'Edition',
    color: '000000',
    logo: 'rust',
    logoColor: 'white',
    filePatterns: [/^Cargo\.toml$/i],
    languages: ['Rust'],
    customMatch: ({ manifests, filePaths, repoLanguages }) => {
      const hasFile = filePaths.some((p) => /^Cargo\.toml$/i.test(p.split('/').pop() || p));
      if (!hasFile && !repoLanguages.includes('Rust')) return { matched: false };
      return {
        matched: true,
        versionMsg: manifests.rustEdition ? `Edition ${manifests.rustEdition}` : null,
      };
    },
  },
  {
    id: 'go',
    category: 'Language',
    title: 'Go',
    label: 'Go',
    defaultMessage: 'Lang',
    color: '00ADD8',
    logo: 'go',
    logoColor: 'white',
    filePatterns: [/^go\.mod$/i],
    languages: ['Go'],
    customMatch: ({ manifests, filePaths, repoLanguages }) => {
      const hasFile = filePaths.some((p) => /^go\.mod$/i.test(p.split('/').pop() || p));
      if (!hasFile && !repoLanguages.includes('Go')) return { matched: false };
      return { matched: true, versionMsg: manifests.goVersion || null };
    },
  },
  {
    id: 'java',
    category: 'Language',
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
    id: 'kotlin',
    category: 'Language',
    title: 'Kotlin',
    label: 'Kotlin',
    defaultMessage: 'JVM',
    color: '7F52FF',
    logo: 'kotlin',
    logoColor: 'white',
    languages: ['Kotlin'],
  },
  {
    id: 'swift',
    category: 'Language',
    title: 'Swift',
    label: 'Swift',
    defaultMessage: 'Apple',
    color: 'F05138',
    logo: 'swift',
    logoColor: 'white',
    filePatterns: [/^Package\.swift$/i],
    languages: ['Swift'],
  },
  {
    id: 'csharp',
    category: 'Language',
    title: 'C#',
    label: 'C#',
    defaultMessage: '.NET',
    color: '512BD4',
    logo: 'csharp',
    logoColor: 'white',
    filePatterns: [/\.csproj$/i, /\.sln$/i],
    languages: ['C#'],
  },
  {
    id: 'cpp',
    category: 'Language',
    title: 'C++',
    label: 'C++',
    defaultMessage: 'Native',
    color: '00599C',
    logo: 'cplusplus',
    logoColor: 'white',
    filePatterns: [/^CMakeLists\.txt$/i],
    languages: ['C++'],
  },
  {
    id: 'c',
    category: 'Language',
    title: 'C',
    label: 'C',
    defaultMessage: 'Systems',
    color: 'A8B9CC',
    logo: 'c',
    logoColor: 'black',
    languages: ['C'],
  },
  {
    id: 'php',
    category: 'Language',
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
    id: 'ruby',
    category: 'Language',
    title: 'Ruby',
    label: 'Ruby',
    defaultMessage: 'Lang',
    color: 'CC342D',
    logo: 'ruby',
    logoColor: 'white',
    filePatterns: [/^Gemfile$/i],
    languages: ['Ruby'],
  },
  {
    id: 'dart',
    category: 'Language',
    title: 'Dart',
    label: 'Dart',
    defaultMessage: 'SDK',
    color: '0175C2',
    logo: 'dart',
    logoColor: 'white',
    filePatterns: [/^pubspec\.yaml$/i],
    languages: ['Dart'],
  },
  {
    id: 'html5',
    category: 'Language',
    title: 'HTML5',
    label: 'HTML5',
    defaultMessage: 'Markup',
    color: 'E34F26',
    logo: 'html5',
    logoColor: 'white',
    languages: ['HTML'],
  },
  {
    id: 'css3',
    category: 'Language',
    title: 'CSS3',
    label: 'CSS3',
    defaultMessage: 'Styling',
    color: '1572B6',
    logo: 'css3',
    logoColor: 'white',
    languages: ['CSS'],
  },
  {
    id: 'sass',
    category: 'Language',
    title: 'Sass / SCSS',
    label: 'Sass',
    defaultMessage: 'Styles',
    color: 'CC6699',
    logo: 'sass',
    logoColor: 'white',
    npmKeys: ['sass', 'node-sass'],
    languages: ['SCSS', 'Sass'],
  },

  // Frontend
  {
    id: 'react',
    category: 'Frontend',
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
    category: 'Frontend',
    title: 'Next.js',
    label: 'Next.js',
    defaultMessage: 'Framework',
    color: '000000',
    logo: 'nextdotjs',
    logoColor: 'white',
    npmKeys: ['next'],
    filePatterns: [/^next\.config\.(js|mjs|ts|cjs)$/i],
  },
  {
    id: 'vite',
    category: 'Frontend',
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
    category: 'Frontend',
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
    category: 'Frontend',
    title: 'Vue.js',
    label: 'Vue.js',
    defaultMessage: '3',
    color: '4FC08D',
    logo: 'vuedotjs',
    logoColor: 'white',
    npmKeys: ['vue'],
    languages: ['Vue'],
  },
  {
    id: 'nuxt',
    category: 'Frontend',
    title: 'Nuxt',
    label: 'Nuxt',
    defaultMessage: 'Framework',
    color: '00DC82',
    logo: 'nuxt',
    logoColor: 'white',
    npmKeys: ['nuxt'],
    filePatterns: [/^nuxt\.config\./i],
  },
  {
    id: 'svelte',
    category: 'Frontend',
    title: 'Svelte',
    label: 'Svelte',
    defaultMessage: 'UI',
    color: 'FF3E00',
    logo: 'svelte',
    logoColor: 'white',
    npmKeys: ['svelte', '@sveltejs/kit'],
    languages: ['Svelte'],
  },
  {
    id: 'angular',
    category: 'Frontend',
    title: 'Angular',
    label: 'Angular',
    defaultMessage: 'Framework',
    color: 'DD0031',
    logo: 'angular',
    logoColor: 'white',
    npmKeys: ['@angular/core'],
    filePatterns: [/^angular\.json$/i],
  },
  {
    id: 'astro',
    category: 'Frontend',
    title: 'Astro',
    label: 'Astro',
    defaultMessage: 'Web',
    color: 'BC52EE',
    logo: 'astro',
    logoColor: 'white',
    npmKeys: ['astro'],
    filePatterns: [/^astro\.config\./i],
    languages: ['Astro'],
  },
  {
    id: 'remix',
    category: 'Frontend',
    title: 'Remix',
    label: 'Remix',
    defaultMessage: 'Fullstack',
    color: '121212',
    logo: 'remix',
    logoColor: 'white',
    npmKeys: ['@remix-run/react', '@remix-run/node'],
  },
  {
    id: 'flutter',
    category: 'Frontend',
    title: 'Flutter',
    label: 'Flutter',
    defaultMessage: 'Cross-Platform',
    color: '02569B',
    logo: 'flutter',
    logoColor: 'white',
    dartKeys: ['flutter', 'flutter_test'],
  },
  {
    id: 'redux',
    category: 'Frontend',
    title: 'Redux',
    label: 'Redux',
    defaultMessage: 'State',
    color: '764ABC',
    logo: 'redux',
    logoColor: 'white',
    npmKeys: ['@reduxjs/toolkit', 'redux'],
  },
  {
    id: 'threejs',
    category: 'Frontend',
    title: 'Three.js',
    label: 'Three.js',
    defaultMessage: '3D',
    color: '000000',
    logo: 'threedotjs',
    logoColor: 'white',
    npmKeys: ['three'],
  },

  // Backend & Frameworks
  {
    id: 'nodejs',
    category: 'Backend',
    title: 'Node.js',
    label: 'Node.js',
    defaultMessage: 'Runtime',
    color: '339933',
    logo: 'nodedotjs',
    logoColor: 'white',
    customMatch: ({ manifests }) => {
      const nodeRuntimeSignals = [
        '@types/node',
        'express',
        'fastify',
        'hono',
        '@nestjs/core',
        'koa',
        'nodemon',
        'ts-node',
        'tsx',
      ];
      const hasSignal =
        Boolean(manifests.nodeEngine) ||
        Boolean(manifests.nvmVersion) ||
        nodeRuntimeSignals.some((k) => Boolean(manifests.npmDeps[k]));
      if (!hasSignal) return { matched: false };

      const versionMsg =
        cleanSemverMajor(manifests.nvmVersion) ||
        cleanSemverMajor(manifests.nodeEngine) ||
        cleanSemverMajor(manifests.npmDeps['@types/node']);
      return { matched: true, versionMsg };
    },
  },
  {
    id: 'bun',
    category: 'Backend',
    title: 'Bun',
    label: 'Bun',
    defaultMessage: 'Runtime',
    color: '000000',
    logo: 'bun',
    logoColor: 'white',
    npmKeys: ['bun-types', '@types/bun'],
    filePatterns: [/^bun\.lockb?$/i, /^bunfig\.toml$/i],
    customMatch: ({ manifests }) => ({
      matched: Boolean(manifests.packageManager?.toLowerCase().startsWith('bun@')),
    }),
  },
  {
    id: 'deno',
    category: 'Backend',
    title: 'Deno',
    label: 'Deno',
    defaultMessage: 'Runtime',
    color: '000000',
    logo: 'deno',
    logoColor: 'white',
    filePatterns: [/^deno\.jsonc?$/i],
  },
  {
    id: 'express',
    category: 'Backend',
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
    category: 'Backend',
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
    category: 'Backend',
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
    category: 'Backend',
    title: 'Django',
    label: 'Django',
    defaultMessage: 'Python',
    color: '092E20',
    logo: 'django',
    logoColor: 'white',
    pyKeys: ['django'],
    filePatterns: [/^manage\.py$/i],
  },
  {
    id: 'flask',
    category: 'Backend',
    title: 'Flask',
    label: 'Flask',
    defaultMessage: 'Python',
    color: '000000',
    logo: 'flask',
    logoColor: 'white',
    pyKeys: ['flask'],
  },
  {
    id: 'spring',
    category: 'Backend',
    title: 'Spring Boot',
    label: 'Spring Boot',
    defaultMessage: 'Java',
    color: '6DB33F',
    logo: 'spring',
    logoColor: 'white',
    javaKeys: ['spring-boot', 'org.springframework.boot'],
  },
  {
    id: 'dotnet',
    category: 'Backend',
    title: '.NET',
    label: '.NET',
    defaultMessage: 'Framework',
    color: '512BD4',
    logo: 'dotnet',
    logoColor: 'white',
    filePatterns: [/\.csproj$/i, /\.sln$/i],
  },
  {
    id: 'laravel',
    category: 'Backend',
    title: 'Laravel',
    label: 'Laravel',
    defaultMessage: 'PHP',
    color: 'FF2D20',
    logo: 'laravel',
    logoColor: 'white',
    phpKeys: ['laravel/framework'],
    filePatterns: [/^artisan$/i],
  },
  {
    id: 'rails',
    category: 'Backend',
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
    category: 'Backend',
    title: 'GraphQL',
    label: 'GraphQL',
    defaultMessage: 'API',
    color: 'E10098',
    logo: 'graphql',
    logoColor: 'white',
    npmKeys: ['graphql', '@apollo/server', '@apollo/client'],
    pyKeys: ['strawberry-graphql', 'graphene'],
  },
  {
    id: 'prisma',
    category: 'Backend',
    title: 'Prisma',
    label: 'Prisma',
    defaultMessage: 'ORM',
    color: '2D3748',
    logo: 'prisma',
    logoColor: 'white',
    npmKeys: ['prisma', '@prisma/client'],
    filePatterns: [/^schema\.prisma$/i],
  },
  {
    id: 'drizzle',
    category: 'Backend',
    title: 'Drizzle ORM',
    label: 'Drizzle',
    defaultMessage: 'ORM',
    color: 'C5F74F',
    logo: 'drizzle',
    logoColor: 'black',
    npmKeys: ['drizzle-orm'],
    filePatterns: [/^drizzle\.config\./i],
  },

  // Databases
  {
    id: 'postgres',
    category: 'Database',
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
    javaKeys: ['postgresql'],
  },
  {
    id: 'mysql',
    category: 'Database',
    title: 'MySQL',
    label: 'MySQL',
    defaultMessage: 'DB',
    color: '4479A1',
    logo: 'mysql',
    logoColor: 'white',
    npmKeys: ['mysql', 'mysql2'],
    pyKeys: ['pymysql', 'mysqlclient', 'mysql-connector-python'],
    goKeys: ['github.com/go-sql-driver/mysql'],
    javaKeys: ['mysql-connector'],
  },
  {
    id: 'mongodb',
    category: 'Database',
    title: 'MongoDB',
    label: 'MongoDB',
    defaultMessage: 'NoSQL',
    color: '47A248',
    logo: 'mongodb',
    logoColor: 'white',
    npmKeys: ['mongoose', 'mongodb'],
    pyKeys: ['pymongo', 'motor'],
    goKeys: ['go.mongodb.org/mongo-driver'],
    rustKeys: ['mongodb'],
  },
  {
    id: 'redis',
    category: 'Database',
    title: 'Redis',
    label: 'Redis',
    defaultMessage: 'Cache',
    color: 'DC382D',
    logo: 'redis',
    logoColor: 'white',
    npmKeys: ['redis', 'ioredis', '@upstash/redis'],
    pyKeys: ['redis'],
    goKeys: ['github.com/redis/go-redis', 'github.com/go-redis/redis'],
    rustKeys: ['redis'],
  },
  {
    id: 'supabase',
    category: 'Database',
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
    category: 'Database',
    title: 'Firebase',
    label: 'Firebase',
    defaultMessage: 'Cloud',
    color: 'FFCA28',
    logo: 'firebase',
    logoColor: 'black',
    npmKeys: ['firebase', 'firebase-admin'],
    dartKeys: ['firebase_core'],
    filePatterns: [/^firebase\.json$/i],
  },
  {
    id: 'sqlite',
    category: 'Database',
    title: 'SQLite',
    label: 'SQLite',
    defaultMessage: 'DB',
    color: '003B57',
    logo: 'sqlite',
    logoColor: 'white',
    npmKeys: ['better-sqlite3', 'sqlite3', '@libsql/client'],
    rustKeys: ['rusqlite'],
    goKeys: ['github.com/mattn/go-sqlite3'],
  },

  // Testing & Tools
  {
    id: 'vitest',
    category: 'Testing',
    title: 'Vitest',
    label: 'Vitest',
    defaultMessage: 'Tested',
    color: '6E9F18',
    logo: 'vitest',
    logoColor: 'white',
    npmKeys: ['vitest'],
    filePatterns: [/^vitest\.config\./i],
  },
  {
    id: 'jest',
    category: 'Testing',
    title: 'Jest',
    label: 'Jest',
    defaultMessage: 'Tested',
    color: 'C21325',
    logo: 'jest',
    logoColor: 'white',
    npmKeys: ['jest'],
    filePatterns: [/^jest\.config\./i],
  },
  {
    id: 'playwright',
    category: 'Testing',
    title: 'Playwright',
    label: 'Playwright',
    defaultMessage: 'E2E',
    color: '2EAD33',
    logo: 'playwright',
    logoColor: 'white',
    npmKeys: ['playwright', '@playwright/test'],
    pyKeys: ['playwright'],
    filePatterns: [/^playwright\.config\./i],
  },
  {
    id: 'cypress',
    category: 'Testing',
    title: 'Cypress',
    label: 'Cypress',
    defaultMessage: 'E2E',
    color: '17202C',
    logo: 'cypress',
    logoColor: 'white',
    npmKeys: ['cypress'],
    filePatterns: [/^cypress\.config\./i],
  },

  // DevOps & Hosting
  {
    id: 'docker',
    category: 'DevOps & Cloud',
    title: 'Docker',
    label: 'Docker',
    defaultMessage: 'Ready',
    color: '2496ED',
    logo: 'docker',
    logoColor: 'white',
    filePatterns: [/^Dockerfile$/i, /^docker-compose\.ya?ml$/i, /^compose\.ya?ml$/i],
  },
  {
    id: 'kubernetes',
    category: 'DevOps & Cloud',
    title: 'Kubernetes',
    label: 'Kubernetes',
    defaultMessage: 'K8s',
    color: '326CE5',
    logo: 'kubernetes',
    logoColor: 'white',
    filePatterns: [/^(k8s|kubernetes)\//i, /^Chart\.yaml$/i, /^kustomization\.ya?ml$/i],
  },
  {
    id: 'terraform',
    category: 'DevOps & Cloud',
    title: 'Terraform',
    label: 'Terraform',
    defaultMessage: 'IaC',
    color: '844FBA',
    logo: 'terraform',
    logoColor: 'white',
    filePatterns: [/\.tf$/i],
  },
  {
    id: 'nginx',
    category: 'DevOps & Cloud',
    title: 'Nginx',
    label: 'Nginx',
    defaultMessage: 'Proxy',
    color: '009639',
    logo: 'nginx',
    logoColor: 'white',
    filePatterns: [/^nginx\.conf$/i],
  },
  {
    id: 'vercel',
    category: 'DevOps & Cloud',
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
    category: 'DevOps & Cloud',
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
    category: 'DevOps & Cloud',
    title: 'Cloudflare',
    label: 'Cloudflare',
    defaultMessage: 'Edge',
    color: 'F38020',
    logo: 'cloudflare',
    logoColor: 'white',
    filePatterns: [/^wrangler\.(toml|jsonc?)$/i],
  },
  {
    id: 'railway',
    category: 'DevOps & Cloud',
    title: 'Railway',
    label: 'Deployed_on',
    defaultMessage: 'Railway',
    color: '0B0D0E',
    logo: 'railway',
    logoColor: 'white',
    filePatterns: [/^railway\.(json|toml)$/i],
  },
  {
    id: 'render',
    category: 'DevOps & Cloud',
    title: 'Render',
    label: 'Deployed_on',
    defaultMessage: 'Render',
    color: '46E3B7',
    logo: 'render',
    logoColor: 'black',
    filePatterns: [/^render\.yaml$/i],
  },
  {
    id: 'pnpm',
    category: 'DevOps & Cloud',
    title: 'pnpm',
    label: 'pnpm',
    defaultMessage: 'Workspace',
    color: 'F69220',
    logo: 'pnpm',
    logoColor: 'white',
    filePatterns: [/^pnpm-lock\.yaml$/i, /^pnpm-workspace\.yaml$/i],
    customMatch: ({ manifests }) => ({
      matched: Boolean(manifests.packageManager?.toLowerCase().startsWith('pnpm@')),
    }),
  },

  // AI & Services
  {
    id: 'openai',
    category: 'AI & Services',
    title: 'OpenAI',
    label: 'OpenAI',
    defaultMessage: 'SDK',
    color: '412991',
    logo: 'openai',
    logoColor: 'white',
    npmKeys: ['openai', '@ai-sdk/openai'],
    pyKeys: ['openai'],
  },
  {
    id: 'anthropic',
    category: 'AI & Services',
    title: 'Anthropic Claude',
    label: 'Anthropic',
    defaultMessage: 'Claude',
    color: '191919',
    logo: 'anthropic',
    logoColor: 'white',
    npmKeys: ['@anthropic-ai/sdk', '@ai-sdk/anthropic'],
    pyKeys: ['anthropic'],
  },
  {
    id: 'gemini',
    category: 'AI & Services',
    title: 'Google Gemini',
    label: 'Gemini',
    defaultMessage: 'AI',
    color: '8E75B2',
    logo: 'googlegemini',
    logoColor: 'white',
    npmKeys: ['@google/genai', '@google/generative-ai', '@ai-sdk/google'],
    pyKeys: ['google-genai', 'google-generativeai'],
  },
  {
    id: 'huggingface',
    category: 'AI & Services',
    title: 'Hugging Face',
    label: 'Hugging Face',
    defaultMessage: 'Models',
    color: 'FFD21E',
    logo: 'huggingface',
    logoColor: 'black',
    npmKeys: ['@huggingface/inference', '@huggingface/transformers'],
    pyKeys: ['transformers', 'huggingface_hub', 'huggingface-hub'],
  },
  {
    id: 'stripe',
    category: 'AI & Services',
    title: 'Stripe',
    label: 'Stripe',
    defaultMessage: 'Payments',
    color: '635BFF',
    logo: 'stripe',
    logoColor: 'white',
    npmKeys: ['stripe', '@stripe/stripe-js'],
    pyKeys: ['stripe'],
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripComments(text: string, style: 'hash' | 'slash' | 'both'): string {
  return text
    .split(/\r?\n/)
    .map((line) => {
      if (style === 'hash' || style === 'both') {
        const hashIdx = line.indexOf('#');
        if (hashIdx !== -1) line = line.slice(0, hashIdx);
      }
      if (style === 'slash' || style === 'both') {
        const slashIdx = line.indexOf('//');
        if (slashIdx !== -1 && !line.slice(0, slashIdx).includes('http:')) {
          line = line.slice(0, slashIdx);
        }
      }
      return line;
    })
    .join('\n');
}

function hasPackageToken(text: string, pkgName: string): boolean {
  if (!text) return false;
  const rx = new RegExp(`(^|[^a-z0-9_./-])${escapeRegex(pkgName)}([^a-z0-9_./-]|$)`, 'i');
  return rx.test(text);
}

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
  const m = raw.match(/(\d+)(?:\.\d+)?/);
  if (!m) return null;
  return m[1] ? `v${m[1]}` : null;
}

function cleanMinorVersion(raw?: string): string | null {
  if (!raw) return null;
  const m = raw.match(/(\d+\.\d+)/);
  if (m) return m[1];
  const maj = raw.match(/(\d+)/);
  return maj ? maj[1] : null;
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
    const rateRemaining = repoRes.headers.get('x-ratelimit-remaining');
    if (repoRes.status === 403 && rateRemaining === '0') {
      throw new Error(
        token
          ? 'GitHub API rate limit exceeded. Please try again in a few minutes.'
          : 'GitHub public API rate limit exceeded (60 req/hr). Connect your GitHub account in the header for 5,000 req/hr.'
      );
    }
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
    has_issues?: boolean;
    forks_count?: number;
  };
  const branch = preferredBranch || repoMeta.default_branch || 'main';
  const warnings: string[] = [];

  const [treeRes, langRes] = await Promise.all([
    fetch(
      `https://api.github.com/repos/${repoFullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers }
    ),
    fetch(`https://api.github.com/repos/${repoFullName}/languages`, { headers }),
  ]);

  if (treeRes.status === 403 && treeRes.headers.get('x-ratelimit-remaining') === '0') {
    warnings.push('GitHub rate limit reached while reading repository file tree.');
  }

  const treeJson = treeRes.ok
    ? ((await treeRes.json()) as {
        tree?: { path: string; type: string }[];
        truncated?: boolean;
      })
    : { tree: [], truncated: false };

  if (treeJson.truncated) {
    warnings.push(
      'Large repository: GitHub file tree response was truncated, so deeply nested files may be omitted.'
    );
  }

  const filePaths = (treeJson.tree || [])
    .filter((t) => t.type === 'blob')
    .map((t) => t.path);

  const langJson = langRes.ok
    ? ((await langRes.json()) as Record<string, number>)
    : {};

  const totalLangBytes = Object.values(langJson).reduce((sum, n) => sum + n, 0);
  const languageBreakdown: LanguageStat[] = Object.entries(langJson)
    .sort((a, b) => b[1] - a[1])
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalLangBytes > 0 ? Math.round((bytes / totalLangBytes) * 1000) / 10 : 0,
      color: LANGUAGE_COLORS[name] || '#64748B',
    }));

  // Include all languages reported by GitHub /languages so Language badges match the breakdown
  const repoLanguages = languageBreakdown.map((l) => l.name);

  const scannedFiles: string[] = [];
  const manifests: ParsedManifests = {
    npmDeps: {},
    pyText: '',
    rustText: '',
    goText: '',
    phpDeps: {},
    rubyText: '',
    javaText: '',
    dartText: '',
  };

  // Identify key manifest files (root + shallow nested packages for monorepos)
  const pkgPaths = filePaths
    .filter((p) => /(?:^|\/)package\.json$/i.test(p) && !p.includes('node_modules'))
    .sort((a, b) => a.length - b.length)
    .slice(0, 6);
  const pyPaths = filePaths
    .filter((p) =>
      /(?:^|\/)(requirements.*\.txt|pyproject\.toml|Pipfile)$/i.test(p)
    )
    .sort((a, b) => a.length - b.length)
    .slice(0, 4);
  const cargoPath = filePaths.find((p) => /(?:^|\/)Cargo\.toml$/i.test(p));
  const goPath = filePaths.find((p) => /(?:^|\/)go\.mod$/i.test(p));
  const phpPath = filePaths.find((p) => /(?:^|\/)composer\.json$/i.test(p));
  const rubyPath = filePaths.find((p) => /(?:^|\/)Gemfile$/i.test(p));
  const dartPath = filePaths.find((p) => /(?:^|\/)pubspec\.yaml$/i.test(p));
  const nvmPath = filePaths.find((p) => /(?:^|\/)\.(nvmrc|node-version)$/i.test(p));
  const javaPaths = filePaths
    .filter((p) => /(?:^|\/)(pom\.xml|build\.gradle(?:\.kts)?)$/i.test(p))
    .sort((a, b) => a.length - b.length)
    .slice(0, 2);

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
            engines?: { node?: string };
            packageManager?: string;
          };
          Object.assign(
            manifests.npmDeps,
            parsed.peerDependencies || {},
            parsed.devDependencies || {},
            parsed.dependencies || {}
          );
          if (!manifests.nodeEngine && parsed.engines?.node) {
            manifests.nodeEngine = parsed.engines.node;
          }
          if (!manifests.packageManager && parsed.packageManager) {
            manifests.packageManager = parsed.packageManager;
          }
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
        const stripped = stripComments(txt, 'hash');
        manifests.pyText += `\n${stripped.toLowerCase()}`;
        if (!manifests.pyVersion && /pyproject\.toml$/i.test(p)) {
          const m = stripped.match(/requires-python\s*=\s*["']([^"']+)["']/i);
          if (m) {
            const ver = cleanMinorVersion(m[1]);
            if (ver) manifests.pyVersion = `${ver}+`;
          }
        }
      })
    );
  }

  if (cargoPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, cargoPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(cargoPath);
        const stripped = stripComments(txt, 'hash');
        manifests.rustText = stripped.toLowerCase();
        const edMatch = stripped.match(/edition\s*=\s*["'](\d{4})["']/i);
        if (edMatch) manifests.rustEdition = edMatch[1];
      })
    );
  }

  if (goPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, goPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(goPath);
        const stripped = stripComments(txt, 'slash');
        manifests.goText = stripped.toLowerCase();
        const goVerMatch = stripped.match(/^\s*go\s+(\d+\.\d+(?:\.\d+)?)/m);
        if (goVerMatch) {
          const ver = cleanMinorVersion(goVerMatch[1]);
          if (ver) manifests.goVersion = ver;
        }
      })
    );
  }

  if (phpPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, phpPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(phpPath);
        try {
          const parsed = JSON.parse(txt) as {
            require?: Record<string, string>;
            'require-dev'?: Record<string, string>;
          };
          Object.assign(
            manifests.phpDeps,
            parsed['require-dev'] || {},
            parsed.require || {}
          );
        } catch {
          // ignore invalid json
        }
      })
    );
  }

  if (rubyPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, rubyPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(rubyPath);
        manifests.rubyText = stripComments(txt, 'hash').toLowerCase();
      })
    );
  }

  if (dartPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, dartPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(dartPath);
        manifests.dartText = stripComments(txt, 'hash').toLowerCase();
      })
    );
  }

  if (nvmPath) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, nvmPath, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(nvmPath);
        manifests.nvmVersion = txt.trim();
      })
    );
  }

  for (const p of javaPaths) {
    fetchTasks.push(
      fetchRepoFileText(repoFullName, p, branch, headers).then((txt) => {
        if (!txt) return;
        scannedFiles.push(p);
        manifests.javaText += `\n${txt.toLowerCase()}`;
      })
    );
  }

  await Promise.all(fetchTasks);

  // Core Dynamic GitHub Badges (pre-selected)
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

  const extraWorkflowBadges: ShieldItem[] = [];
  const workflowPaths = filePaths
    .filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(p))
    .sort((a, b) => {
      const priority = (name: string) =>
        /(ci|build|test|main|deploy)/i.test(name) ? 0 : 1;
      return priority(a) - priority(b) || a.localeCompare(b);
    })
    .slice(0, 3);

  workflowPaths.forEach((wfPath, idx) => {
    scannedFiles.push(wfPath);
    const wfName = wfPath.split('/').pop() || 'ci.yml';
    const wfBadge: ShieldItem = {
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
      linkUrl: `https://github.com/${repoFullName}/actions/workflows/${encodeURIComponent(wfName)}`,
      alt: `GitHub Actions (${wfName})`,
    };
    if (idx === 0) {
      dynamicBadges.push(wfBadge);
    } else {
      extraWorkflowBadges.push(wfBadge);
    }
  });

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

  // Optional Dynamic Repo Stats (unselected by default)
  const optionalDynamicBadges: ShieldItem[] = [
    ...extraWorkflowBadges,
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Forks (${repoFullName})`,
      label: 'Forks',
      message: repoFullName,
      color: '3b82f6',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/forks',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/network/members`,
      alt: 'GitHub Forks',
    },
    ...(repoMeta.has_issues !== false
      ? [
          {
            id: createUid('sh'),
            kind: 'dynamic-github' as const,
            title: `Open Issues (${repoFullName})`,
            label: 'Issues',
            message: repoFullName,
            color: 'ef4444',
            style,
            logo: 'github',
            logoColor: 'white',
            dynamicEndpoint: 'github/issues',
            dynamicTarget: repoFullName,
            linkUrl: `https://github.com/${repoFullName}/issues`,
            alt: 'Open Issues',
          },
        ]
      : []),
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Open PRs (${repoFullName})`,
      label: 'Pull Requests',
      message: repoFullName,
      color: '14b8a6',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/issues-pr',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/pulls`,
      alt: 'Open Pull Requests',
    },
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Contributors (${repoFullName})`,
      label: 'Contributors',
      message: repoFullName,
      color: 'f97316',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/contributors',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/graphs/contributors`,
      alt: 'Contributors',
    },
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Latest Release (${repoFullName})`,
      label: 'Release',
      message: repoFullName,
      color: '0ea5e9',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/v/release',
      dynamicTarget: repoFullName,
      linkUrl: `https://github.com/${repoFullName}/releases`,
      alt: 'Latest Release',
    },
    {
      id: createUid('sh'),
      kind: 'dynamic-github',
      title: `Repo Size (${repoFullName})`,
      label: 'Repo Size',
      message: repoFullName,
      color: '475569',
      style,
      logo: 'github',
      logoColor: 'white',
      dynamicEndpoint: 'github/repo-size',
      dynamicTarget: repoFullName,
      alt: 'Repo Size',
    },
  ];

  // Match Tech Stack Rules
  const techBadges: ShieldItem[] = [];
  const badgePercentMap: Record<string, string> = {};
  const categoryMap = new Map<TechCategory, ShieldItem[]>();
  const matchedIds = new Set<string>();

  for (const rule of TECH_RULES) {
    let matched = false;
    let versionMsg: string | null = null;

    if (rule.customMatch) {
      const res = rule.customMatch({ manifests, filePaths, repoLanguages });
      if (res.matched) {
        matched = true;
        if (res.versionMsg) versionMsg = res.versionMsg;
      }
    }

    if (!matched && rule.npmKeys) {
      for (const k of rule.npmKeys) {
        if (manifests.npmDeps[k]) {
          matched = true;
          versionMsg = cleanSemverMajor(manifests.npmDeps[k]);
          break;
        }
      }
    }

    if (!matched && rule.pyKeys && manifests.pyText) {
      for (const k of rule.pyKeys) {
        if (hasPackageToken(manifests.pyText, k)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.rustKeys && manifests.rustText) {
      for (const k of rule.rustKeys) {
        if (hasPackageToken(manifests.rustText, k)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.goKeys && manifests.goText) {
      for (const k of rule.goKeys) {
        if (hasPackageToken(manifests.goText, k)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.phpKeys) {
      for (const k of rule.phpKeys) {
        if (manifests.phpDeps[k]) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.rubyKeys && manifests.rubyText) {
      for (const k of rule.rubyKeys) {
        if (hasPackageToken(manifests.rubyText, k)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.javaKeys && manifests.javaText) {
      for (const k of rule.javaKeys) {
        if (hasPackageToken(manifests.javaText, k)) {
          matched = true;
          break;
        }
      }
    }

    if (!matched && rule.dartKeys && manifests.dartText) {
      for (const k of rule.dartKeys) {
        if (hasPackageToken(manifests.dartText, k)) {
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
          if (!scannedFiles.includes(fp) && scannedFiles.length < 12) {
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
      const badge: ShieldItem = {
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
      };
      techBadges.push(badge);
      if (rule.category === 'Language' && rule.languages) {
        const langStat = languageBreakdown.find((l) =>
          rule.languages!.includes(l.name)
        );
        if (langStat) {
          badgePercentMap[badge.id] =
            langStat.percent > 0 ? `${langStat.percent}%` : '<0.1%';
        }
      }
      const groupList = categoryMap.get(rule.category) || [];
      groupList.push(badge);
      categoryMap.set(rule.category, groupList);
    }
  }

  const techGroups: TechGroup[] = TECH_CATEGORY_ORDER.filter((cat) =>
    categoryMap.has(cat)
  ).map((category) => ({
    category,
    badges: categoryMap.get(category)!,
  }));

  return {
    repoFullName,
    branch,
    scannedFiles: Array.from(new Set(scannedFiles)),
    languageBreakdown,
    badgePercentMap,
    dynamicBadges,
    optionalDynamicBadges,
    techBadges,
    techGroups,
    warnings,
  };
}
