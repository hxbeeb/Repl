import type { BackendTech, ClientTech, GeneratedApp, GeneratedFiles } from "@/lib/types";

/**
 * Everything the app knows about a generated project's stack is derived from its
 * files, not from what the model claims. That keeps commands, versions and build
 * configs deterministic, and lets saved projects reopen with their stack intact.
 */

export type Layout = {
  client: { tech: ClientTech; dir: string } | null;
  backend: { tech: Exclude<BackendTech, "none">; dir: string; entry: string } | null;
};

type Manifest = {
  name?: string;
  type?: string;
  main?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [key: string]: unknown;
};

const CLIENT_DIRS = ["frontend/", "mobile/", "client/", "web/", ""];
const BACKEND_DIRS = ["backend/", "server/", "api/", ""];

/* ── Version table: combinations verified to install and build together ── */

const WEB_VERSIONS: Record<string, string> = {
  react: "^19.3.0",
  "react-dom": "^19.3.0",
  "react-router-dom": "^6.30.6",
  vite: "^7.3.8",
  "@vitejs/plugin-react": "^5.2.0",
  vue: "^3.5.48",
  "vue-router": "^4.6.5",
  "@vitejs/plugin-vue": "^6.1.2",
  svelte: "^5.63.1",
  "@sveltejs/vite-plugin-svelte": "^6.2.4",
  next: "^16.5.3",
};

const NODE_BACKEND_VERSIONS: Record<string, string> = {
  express: "^4.22.3",
  cors: "^2.8.6",
  fastify: "^5.12.10",
  "@fastify/cors": "^11.4.3",
  "@fastify/websocket": "^11.3.8",
  ws: "^8.23.4",
};

/** Expo SDK 58. Every Expo/React Native package must match the SDK exactly. */
const MOBILE_VERSIONS: Record<string, string> = {
  expo: "~58.1.5",
  react: "19.3.0",
  "react-dom": "19.3.0",
  "react-native": "0.88.2",
  "react-native-web": "~0.21.4",
  "@expo/metro-runtime": "~58.0.19",
  "@expo/vector-icons": "^15.0.2",
  "@react-native-async-storage/async-storage": "2.2.0",
  "@react-navigation/native": "^7.5.5",
  "@react-navigation/bottom-tabs": "^7.24.0",
  "@react-navigation/native-stack": "^7.22.0",
  "react-native-safe-area-context": "~5.11.1",
  "react-native-screens": "~4.31.0",
  "react-native-gesture-handler": "~3.3.0",
  "react-native-reanimated": "4.7.1",
  "react-native-worklets": "0.13.3",
  "react-native-svg": "15.16.0",
  "expo-asset": "~58.0.21",
  "expo-font": "~58.0.12",
  "expo-haptics": "~58.0.8",
  "expo-image": "~58.0.19",
  "expo-linear-gradient": "~58.0.4",
  "expo-status-bar": "~58.0.6",
};

const REQUIRED_CLIENT_DEPS: Record<ClientTech, string[]> = {
  "react-vite": ["react", "react-dom"],
  nextjs: ["next", "react", "react-dom"],
  "vue-vite": ["vue"],
  "svelte-vite": ["svelte"],
  "html-css-js": [],
  "react-native": [
    "expo", "react", "react-dom", "react-native", "react-native-web",
    "@expo/metro-runtime", "expo-asset", "expo-font",
    "react-native-safe-area-context", "react-native-screens",
  ],
};

const REQUIRED_CLIENT_DEV_DEPS: Partial<Record<ClientTech, string[]>> = {
  "react-vite": ["vite", "@vitejs/plugin-react"],
  "vue-vite": ["vite", "@vitejs/plugin-vue"],
  "svelte-vite": ["vite", "@sveltejs/vite-plugin-svelte"],
};

const PYTHON_VERSIONS: Record<string, string> = {
  fastapi: "fastapi>=0.115,<1",
  uvicorn: "uvicorn[standard]>=0.34,<1",
  pydantic: "pydantic>=2.10,<3",
  flask: "flask>=3.1,<4",
  "flask-cors": "flask-cors>=5,<7",
  gunicorn: "gunicorn>=23",
};

/* ── Paths ─────────────────────────────────────────────── */

/** Returns a safe project-relative path, or null when the path must be rejected. */
export function safePath(raw: string): string | null {
  const parts = raw.replace(/\\/g, "/").split("/").filter((p) => p && p !== ".");
  if (!parts.length || raw.includes("\0")) return null;
  if (parts.some((p) => p === ".." || p === "node_modules" || p === ".git")) return null;
  return parts.join("/");
}

function parseManifest(text: string | undefined): Manifest | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function allDeps(m: Manifest | null): Record<string, string> {
  return { ...m?.dependencies, ...m?.devDependencies };
}

/* ── Detection ─────────────────────────────────────────── */

function clientTechIn(files: GeneratedFiles, dir: string): ClientTech | null {
  const deps = allDeps(parseManifest(files[`${dir}package.json`]));
  if (deps.expo || deps["react-native"]) return "react-native";
  if (deps.next) return "nextjs";
  if (deps.svelte) return "svelte-vite";
  if (deps.vue) return "vue-vite";
  if (deps.react) return "react-vite";
  // The manifest may be missing (a truncated answer); the files still tell.
  const has = (suffix: RegExp) =>
    Object.keys(files).some((f) => f.startsWith(dir) && suffix.test(f.slice(dir.length)));
  if (has(/^app\.json$/) && has(/^App\.[jt]sx?$/)) return "react-native";
  if (has(/^(src\/)?app\/layout\.[jt]sx?$/)) return "nextjs";
  if (has(/^src\/.*\.svelte$/)) return "svelte-vite";
  if (has(/^src\/.*\.vue$/)) return "vue-vite";
  if (has(/^src\/main\.[jt]sx$/)) return "react-vite";
  if (files[`${dir}index.html`] !== undefined) return "html-css-js";
  return null;
}

function backendIn(files: GeneratedFiles, dir: string): Layout["backend"] {
  for (const entry of ["main.py", "app.py", "server.py"]) {
    const src = files[dir + entry];
    if (src === undefined) continue;
    if (/\bfastapi\b/i.test(src)) return { tech: "python-fastapi", dir, entry };
    if (/\bflask\b/i.test(src)) return { tech: "python-flask", dir, entry };
  }
  for (const entry of ["server.js", "server.mjs", "index.js", "src/server.js", "src/index.js"]) {
    const src = files[dir + entry];
    if (src === undefined) continue;
    if (/['"]fastify['"]/.test(src)) return { tech: "node-fastify", dir, entry };
    if (/['"]express['"]/.test(src)) return { tech: "node-express", dir, entry };
  }
  return null;
}

export function detectLayout(files: GeneratedFiles): Layout {
  let client: Layout["client"] = null;
  for (const dir of CLIENT_DIRS) {
    const tech = clientTechIn(files, dir);
    if (tech) { client = { tech, dir }; break; }
  }
  let backend: Layout["backend"] = null;
  for (const dir of BACKEND_DIRS) {
    backend = backendIn(files, dir);
    if (backend) break;
  }
  return { client, backend };
}

export const isNodeBackend = (tech: string) => tech === "node-express" || tech === "node-fastify";
const isVite = (tech: ClientTech) => tech.endsWith("-vite");

/* ── Normalisation ─────────────────────────────────────── */

function pin(m: Manifest, versions: Record<string, string>) {
  for (const group of [m.dependencies, m.devDependencies]) {
    if (!group) continue;
    for (const name of Object.keys(group)) if (versions[name]) group[name] = versions[name];
  }
}

function requireDeps(
  m: Manifest, names: string[], versions: Record<string, string>,
  group: "dependencies" | "devDependencies" = "dependencies"
) {
  const existing = allDeps(m);
  for (const name of names) {
    if (!existing[name]) m[group] = { ...m[group], [name]: versions[name] };
  }
}

function clientScripts(tech: ClientTech): Record<string, string> {
  if (tech === "nextjs") {
    return { dev: "next dev -p 3000", build: "next build", start: "next start -p 3000" };
  }
  if (tech === "react-native") {
    return {
      start: "expo start", android: "expo start --android", ios: "expo start --ios",
      web: "expo start --web", "build:web": "expo export --platform web",
    };
  }
  return { dev: "vite --port 3000", build: "vite build", preview: "vite preview --port 3000" };
}

const VITE_PLUGINS: Partial<Record<ClientTech, { name: string; from: string }>> = {
  "react-vite": { name: "react", from: "@vitejs/plugin-react" },
  "vue-vite": { name: "vue", from: "@vitejs/plugin-vue" },
  "svelte-vite": { name: "{ svelte }", from: "@sveltejs/vite-plugin-svelte" },
};

function viteConfig(tech: ClientTech): string {
  const plugin = VITE_PLUGINS[tech]!;
  const call = plugin.name.replace(/[{} ]/g, "");
  // `@` is an alias models reach for constantly, whether or not they configured it.
  return `import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import ${plugin.name} from '${plugin.from}';

export default defineConfig({
  plugins: [${call}()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 3000 },
});
`;
}

/** Keeps a custom Vite config only if it adds plugins beyond the framework's own. */
function needsStandardViteConfig(source: string | undefined): boolean {
  if (!source) return true;
  const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const standard = new Set(["vite", "path", "node:path", "url", "node:url",
    ...Object.values(VITE_PLUGINS).map((p) => p!.from)]);
  return imports.every((i) => standard.has(i));
}

export function identifierFrom(name: string): string {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return /^[a-z]/.test(id) ? id.slice(0, 30) : `app${id}`.slice(0, 30);
}

function normalizeAppJson(files: GeneratedFiles, dir: string) {
  const parsed = parseManifest(files[`${dir}app.json`]) ?? {};
  const expo = { ...((parsed.expo as Record<string, unknown>) ?? {}) };
  const name = typeof expo.name === "string" && expo.name ? expo.name : "Mobile App";
  const slug = typeof expo.slug === "string" && expo.slug
    ? expo.slug : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "mobile-app";
  const id = `com.example.${identifierFrom(slug)}`;

  // Models reference icon/splash images they cannot create, which breaks native
  // builds. Drop references to local files that are not in the project.
  const prune = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(prune).filter((v) => v !== undefined);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, prune(v)] as const).filter(([, v]) => v !== undefined)
      );
    }
    // Expo only accepts six- or eight-digit colours.
    if (typeof value === "string" && /^#[0-9a-f]{3}$/i.test(value)) return value.replace(/[0-9a-f]/gi, "$&$&");
    if (typeof value === "string" && /^\.?\/?[\w./-]+\.(png|jpe?g|ico|webp|svg|ttf|otf)$/i.test(value)) {
      const path = safePath(value);
      return path && files[dir + path] !== undefined ? value : undefined;
    }
    return value;
  };
  const clean = prune(expo) as Record<string, unknown>;
  // Removed from Expo's schema or requires assets/packages that are absent.
  delete clean.splash;
  delete clean.sdkVersion;
  delete clean.newArchEnabled;
  delete clean.entryPoint;

  const declared = allDeps(parseManifest(files[`${dir}package.json`]));
  if (Array.isArray(clean.plugins)) {
    clean.plugins = clean.plugins.filter((p) => {
      const plugin = Array.isArray(p) ? p[0] : p;
      return typeof plugin === "string" && Boolean(declared[plugin]);
    });
  }

  const ios = (clean.ios ?? {}) as Record<string, unknown>;
  const android = (clean.android ?? {}) as Record<string, unknown>;
  files[`${dir}app.json`] = JSON.stringify({
    expo: {
      orientation: "portrait",
      userInterfaceStyle: "automatic",
      ...clean,
      name,
      slug,
      version: typeof clean.version === "string" ? clean.version : "1.0.0",
      ios: { supportsTablet: true, bundleIdentifier: id, ...ios },
      android: { package: id, ...android },
      web: { bundler: "metro", output: "single" },
    },
  }, null, 2);
}

function normalizeRequirements(text: string, tech: string, source: string): string {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const nameOf = (l: string) => l.split(/[\s\[<>=!~;@]/)[0].toLowerCase().replace(/_/g, "-");
  const out = new Map(lines.map((l) => [nameOf(l), PYTHON_VERSIONS[nameOf(l)] ?? l]));
  const need = (name: string, spec = PYTHON_VERSIONS[name]) => {
    if (!out.has(name)) out.set(name, spec);
  };
  if (tech === "python-fastapi") {
    need("fastapi");
    need("uvicorn");
    if (/\b(Form|File|UploadFile)\b/.test(source)) need("python-multipart", "python-multipart");
    if (/\bEmailStr\b/.test(source)) need("email-validator", "email-validator");
  } else {
    need("flask");
    if (/flask_cors/.test(source)) need("flask-cors");
    need("gunicorn");
  }
  return [...out.values()].join("\n") + "\n";
}

export function devCommands(layout: Layout): { install_commands: string[]; start_commands: string[] } {
  const { client, backend } = layout;
  const at = (dir: string, cmd: string) => (dir ? `cd ${dir.slice(0, -1)} && ${cmd}` : cmd);
  const install = new Set<string>();
  const start: string[] = [];

  if (backend) {
    if (isNodeBackend(backend.tech)) {
      install.add(at(backend.dir, "npm install"));
      start.push(at(backend.dir, `node ${backend.entry}`));
    } else {
      install.add(at(backend.dir, "pip install -r requirements.txt"));
      const mod = backend.entry.replace(/\.py$/, "");
      start.push(at(backend.dir, backend.tech === "python-fastapi"
        ? `python3 -m uvicorn ${mod}:app --host 0.0.0.0 --port 8000`
        : `python3 -m flask --app ${mod} run --host 0.0.0.0 --port 8000`));
    }
  }
  if (client) {
    if (client.tech !== "html-css-js") install.add(at(client.dir, "npm install"));
    start.push(at(client.dir,
      client.tech === "html-css-js" ? "python3 -m http.server 3000"
        : client.tech === "react-native" ? "npx expo start"
          : "npm run dev"));
  }
  return { install_commands: [...install], start_commands: start };
}

/**
 * Rewrites a generated app so it installs, builds and starts predictably:
 * safe paths, known-good versions, standard scripts and build configs. Idempotent.
 */
export function normalizeApp(app: Pick<GeneratedApp, "files" | "meta">): GeneratedApp {
  const files: GeneratedFiles = {};
  for (const [raw, content] of Object.entries(app.files)) {
    const path = safePath(raw);
    if (path && !/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(path)) files[path] = content;
  }

  const layout = detectLayout(files);
  const { client, backend } = layout;
  const mobile = client?.tech === "react-native";

  if (client && client.tech !== "html-css-js") {
    const { tech, dir } = client;
    const path = `${dir}package.json`;
    const manifest = files[path] === undefined ? {} : parseManifest(files[path]);
    // An unparseable manifest is left alone so the install error reaches the fixer.
    if (manifest) {
      const versions = mobile ? MOBILE_VERSIONS : WEB_VERSIONS;
      manifest.name ||= "app";
      manifest.private = true;
      manifest.version ||= "1.0.0";
      requireDeps(manifest, REQUIRED_CLIENT_DEPS[tech], versions);
      requireDeps(manifest, REQUIRED_CLIENT_DEV_DEPS[tech] ?? [], versions, "devDependencies");
      pin(manifest, versions);
      if (isVite(tech)) manifest.type = "module";
      if (mobile) {
        delete manifest.type; // Metro and Babel configs are CommonJS
        const entry = ["App.js", "App.jsx", "App.tsx", "App.ts"].some((f) => files[dir + f] !== undefined);
        if (entry) manifest.main = "expo/AppEntry.js";
        else if (allDeps(manifest)["expo-router"]) manifest.main = "expo-router/entry";
      }
      manifest.scripts = { ...manifest.scripts, ...clientScripts(tech) };
      files[path] = JSON.stringify(manifest, null, 2);
    }

    if (isVite(tech)) {
      const existing = ["vite.config.js", "vite.config.ts", "vite.config.mjs"].find((f) => files[dir + f] !== undefined);
      if (needsStandardViteConfig(existing && files[dir + existing])) {
        if (existing) delete files[dir + existing];
        files[`${dir}vite.config.js`] = viteConfig(tech);
      }
    }
    if (mobile) normalizeAppJson(files, dir);
  }

  if (backend) {
    const { tech, dir, entry } = backend;
    if (isNodeBackend(tech)) {
      const path = `${dir}package.json`;
      const manifest = files[path] === undefined ? {} : parseManifest(files[path]);
      if (manifest) {
        manifest.name ||= "backend";
        manifest.private = true;
        const src = files[dir + entry];
        requireDeps(manifest,
          [tech === "node-express" ? "express" : "fastify",
            ...(/['"]cors['"]/.test(src) ? ["cors"] : []),
            ...(/['"]@fastify\/cors['"]/.test(src) ? ["@fastify/cors"] : []),
            ...(/['"]ws['"]/.test(src) ? ["ws"] : [])],
          NODE_BACKEND_VERSIONS);
        pin(manifest, NODE_BACKEND_VERSIONS);
        const sharesClientManifest = client?.dir === dir && client.tech !== "html-css-js";
        if (/^\s*import\s/m.test(src) && !entry.endsWith(".mjs")) manifest.type = "module";
        manifest.scripts = {
          ...manifest.scripts,
          ...(sharesClientManifest ? { "start:server": `node ${entry}` } : { start: `node ${entry}` }),
        };
        files[path] = JSON.stringify(manifest, null, 2);
      }
    } else {
      const path = `${dir}requirements.txt`;
      const source = Object.entries(files)
        .filter(([f]) => f.startsWith(dir) && f.endsWith(".py")).map(([, c]) => c).join("\n");
      files[path] = normalizeRequirements(files[path] ?? "", tech, source);
    }
  }

  return {
    files,
    ...devCommands(layout),
    meta: {
      ...app.meta,
      frontend: client?.tech,
      backend: backend?.tech ?? "none",
      mobile,
      split: Boolean(client?.dir || backend?.dir),
    },
  };
}

/* ── Backend URL placeholders ──────────────────────────── */

const CLIENT_CODE = /\.(m?[jt]sx?|vue|svelte|html)$/;

function isClientFile(path: string, layout: Layout): boolean {
  const { client, backend } = layout;
  if (!client || !CLIENT_CODE.test(path) || !path.startsWith(client.dir)) return false;
  if (!backend) return true;
  if (backend.dir && path.startsWith(backend.dir)) return false;
  return path !== backend.dir + backend.entry;
}

/** Replaces each quoted backend URL with a JavaScript expression. */
export function replaceBackendUrl(
  files: GeneratedFiles, layout: Layout, http: string, ws: string
): GeneratedFiles {
  const literal = /(["'`])(?:(https?|wss?):\/\/)?(WS_BACKEND_URL|BACKEND_URL|(?:localhost|127\.0\.0\.1):8000)([^"'`\n]*)\1/g;
  return Object.fromEntries(Object.entries(files).map(([path, content]) => {
    if (!isClientFile(path, layout)) return [path, content];
    return [path, content.replace(literal, (match, quote, scheme, host, tail) => {
      if (tail && !/^[/?]/.test(tail)) return match;
      const expr = host === "WS_BACKEND_URL" || scheme?.startsWith("ws") ? ws : http;
      return tail ? `(${expr} + ${quote}${tail}${quote})` : expr;
    })];
  }));
}
