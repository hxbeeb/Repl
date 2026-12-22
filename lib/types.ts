export type GeneratedFiles = Record<string, string>;

export type FrontendTech =
  | "react-vite"
  | "nextjs"
  | "vue-vite"
  | "svelte-vite"
  | "html-css-js";

export type BackendTech =
  | "node-express"
  | "node-fastify"
  | "python-fastapi"
  | "python-flask"
  | "none";

export type SplitMode = "auto" | "single" | "split";

export type TechConfig = {
  frontend: FrontendTech;
  backend: BackendTech;
  mobileEnabled: boolean;
  splitMode: SplitMode;
};

export type GeneratedApp = {
  files: GeneratedFiles;
  install_commands: string[];
  start_commands: string[];
  meta?: {
    frontend?: string;
    backend?: string;
    mobile?: boolean;
    split?: boolean;
    complexity?: "simple" | "complex";
  };
};

export type RunResult = {
  frontend_url: string;
  backend_url: string;
  sandbox_id: string;
  backend_ready: boolean;
};

export type ProgressState =
  | "idle"
  | "generating"
  | "sandbox"
  | "installing"
  | "starting"
  | "fixing"
  | "ready"
  | "error";
