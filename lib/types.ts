export type GeneratedFiles = Record<string, string>;

export type FrontendTech =
  | "react-vite"
  | "nextjs"
  | "vue-vite"
  | "svelte-vite"
  | "html-css-js";

/** What a project's client can be: a web frontend, or React Native for mobile. */
export type ClientTech = FrontendTech | "react-native";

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
    /** Gemini model that actually answered (may be a fallback). */
    model?: string;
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
  | "starting"
  | "fixing"
  | "ready"
  | "error";
