import type { BackendTech, FrontendTech, SplitMode, TechConfig } from "@/lib/types";

export const TECH_CONFIG_STORAGE_KEY = "repl-tech-config";

export const DEFAULT_TECH_CONFIG: TechConfig = {
  frontend: "react-vite",
  backend: "node-express",
  mobileEnabled: false,
  splitMode: "auto",
};

export type TechOption<T extends string> = {
  id: T;
  label: string;
  description: string;
};

export const FRONTEND_OPTIONS: TechOption<FrontendTech>[] = [
  {
    id: "react-vite",
    label: "React + Vite",
    description: "The most popular choice. Quick and works for almost anything.",
  },
  {
    id: "nextjs",
    label: "Next.js",
    description: "React for bigger sites, and pages that search engines should find.",
  },
  {
    id: "vue-vite",
    label: "Vue 3 + Vite",
    description: "Tidy, readable code that is easy to pick up.",
  },
  {
    id: "svelte-vite",
    label: "Svelte + Vite",
    description: "Small, fast pages with very little code.",
  },
  {
    id: "html-css-js",
    label: "HTML / CSS / JS",
    description: "No framework. Best for simple pages you can host anywhere.",
  },
];

export const BACKEND_OPTIONS: TechOption<BackendTech>[] = [
  {
    id: "node-express",
    label: "Node.js + Express",
    description: "JavaScript on the server. Simple and widely used.",
  },
  {
    id: "node-fastify",
    label: "Node.js + Fastify",
    description: "Like Express, but faster under heavy use.",
  },
  {
    id: "python-fastapi",
    label: "Python + FastAPI",
    description: "Python with built-in data checks and API docs.",
  },
  {
    id: "python-flask",
    label: "Python + Flask",
    description: "Small, classic Python server.",
  },
  {
    id: "none",
    label: "No backend",
    description: "Everything stays on the visitor's own device.",
  },
];

export const SPLIT_MODE_OPTIONS: TechOption<SplitMode>[] = [
  {
    id: "auto",
    label: "Automatic",
    description: "Repl splits the code into folders only when the app is large.",
  },
  {
    id: "single",
    label: "One folder",
    description: "Everything in one place, whatever the size.",
  },
  {
    id: "split",
    label: "Separate folders",
    description: "Always a frontend/ folder and a backend/ folder.",
  },
];

const VALID_FRONTEND = new Set<FrontendTech>(FRONTEND_OPTIONS.map((o) => o.id));
const VALID_BACKEND = new Set<BackendTech>(BACKEND_OPTIONS.map((o) => o.id));
const VALID_SPLIT = new Set<SplitMode>(SPLIT_MODE_OPTIONS.map((o) => o.id));

export function normalizeTechConfig(raw: unknown): TechConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_TECH_CONFIG };
  const candidate = raw as Partial<TechConfig>;
  return {
    frontend:
      candidate.frontend && VALID_FRONTEND.has(candidate.frontend)
        ? candidate.frontend
        : DEFAULT_TECH_CONFIG.frontend,
    backend:
      candidate.backend && VALID_BACKEND.has(candidate.backend)
        ? candidate.backend
        : DEFAULT_TECH_CONFIG.backend,
    mobileEnabled: Boolean(candidate.mobileEnabled),
    splitMode:
      candidate.splitMode && VALID_SPLIT.has(candidate.splitMode)
        ? candidate.splitMode
        : DEFAULT_TECH_CONFIG.splitMode,
  };
}

export function loadTechConfig(): TechConfig {
  if (typeof window === "undefined") return { ...DEFAULT_TECH_CONFIG };
  try {
    const raw = window.localStorage.getItem(TECH_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TECH_CONFIG };
    return normalizeTechConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TECH_CONFIG };
  }
}

export function saveTechConfig(config: TechConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TECH_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function formatTechSummary(config: TechConfig): string {
  const client = config.mobileEnabled
    ? "React Native"
    : FRONTEND_OPTIONS.find((o) => o.id === config.frontend)?.label ?? "React + Vite";
  const server =
    BACKEND_OPTIONS.find((o) => o.id === config.backend)?.label ?? "Node.js + Express";
  if (config.backend === "none") return `${client} · no backend`;
  return `${client} · ${server}`;
}
