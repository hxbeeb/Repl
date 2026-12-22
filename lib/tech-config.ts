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
  badge?: string;
};

export const FRONTEND_OPTIONS: TechOption<FrontendTech>[] = [
  {
    id: "react-vite",
    label: "React + Vite",
    description: "Fast SPA with React 18, react-router-dom v6, and Vite dev server.",
    badge: "Default",
  },
  {
    id: "nextjs",
    label: "Next.js",
    description: "App Router architecture with React Server & Client Components.",
  },
  {
    id: "vue-vite",
    label: "Vue 3 + Vite",
    description: "Composition API with Vue Router and single-file components.",
  },
  {
    id: "svelte-vite",
    label: "Svelte + Vite",
    description: "Lightweight reactive components with Vite bundling.",
  },
  {
    id: "html-css-js",
    label: "HTML / CSS / JS",
    description: "Zero-framework vanilla web app served cleanly via HTTP.",
  },
];

export const BACKEND_OPTIONS: TechOption<BackendTech>[] = [
  {
    id: "node-express",
    label: "Node.js + Express",
    description: "REST API with Express, CORS, and ES modules on port 8000.",
    badge: "Default",
  },
  {
    id: "node-fastify",
    label: "Node.js + Fastify",
    description: "High-performance schema-friendly Node API server on port 8000.",
  },
  {
    id: "python-fastapi",
    label: "Python + FastAPI",
    description: "Typed async API with Pydantic models and Uvicorn on port 8000.",
  },
  {
    id: "python-flask",
    label: "Python + Flask",
    description: "Clean Python REST API with flask-cors on port 8000.",
  },
  {
    id: "none",
    label: "No Backend",
    description: "Frontend-only app using local state and mock data.",
  },
];

export const SPLIT_MODE_OPTIONS: TechOption<SplitMode>[] = [
  {
    id: "auto",
    label: "Auto (Recommended)",
    description: "Separates frontend/ and backend/ only when you ask for a large, complicated app.",
    badge: "Default",
  },
  {
    id: "single",
    label: "Always Single Folder",
    description: "Keep frontend and backend files together at the project root.",
  },
  {
    id: "split",
    label: "Always Separate Folders",
    description: "Always scaffold dedicated frontend/ and backend/ directories.",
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
    ? "React Native (Mobile)"
    : FRONTEND_OPTIONS.find((o) => o.id === config.frontend)?.label ?? "React + Vite";
  const server =
    BACKEND_OPTIONS.find((o) => o.id === config.backend)?.label ?? "Node.js + Express";
  if (config.backend === "none") return `${client} · Frontend only`;
  return `${client} · ${server}`;
}
