import { detectLayout, isNodeBackend, normalizeApp, replaceBackendUrl, type Layout } from "@/lib/stack";
import type { ClientTech, GeneratedApp, GeneratedFiles } from "@/lib/types";

export type ExportFiles = Record<string, string | Uint8Array>;

type Client = NonNullable<Layout["client"]>;
type Backend = NonNullable<Layout["backend"]>;

const LOCAL_API = "http://localhost:8000";

const CLIENT_NAMES: Record<ClientTech, string> = {
  "react-vite": "React + Vite",
  nextjs: "Next.js",
  "vue-vite": "Vue 3 + Vite",
  "svelte-vite": "Svelte + Vite",
  "html-css-js": "HTML / CSS / JavaScript",
  "react-native": "React Native (Expo, Android and iOS)",
};
const BACKEND_NAMES: Record<Backend["tech"], string> = {
  "node-express": "Node.js + Express",
  "node-fastify": "Node.js + Fastify",
  "python-fastapi": "Python + FastAPI",
  "python-flask": "Python + Flask",
};

/** Build-time variable holding the API address; null for plain HTML (runtime config.js). */
function apiVariable(tech: ClientTech): string | null {
  if (tech === "nextjs") return "NEXT_PUBLIC_BACKEND_URL";
  if (tech === "react-native") return "EXPO_PUBLIC_BACKEND_URL";
  if (tech === "html-css-js") return null;
  return "VITE_BACKEND_URL";
}

function apiExpression(tech: ClientTech): string {
  const name = apiVariable(tech);
  const value = !name ? "globalThis.BACKEND_URL_CONFIG" : tech.endsWith("-vite") ? `import.meta.env.${name}` : `process.env.${name}`;
  return `(${value} || '${LOCAL_API}')`;
}

/* ── Docker ────────────────────────────────────────────── */

const NGINX = (fallback: string) => `server {
  listen 80;
  root /usr/share/nginx/html;
  location / {
    try_files $uri $uri.html $uri/ ${fallback};
  }
}
`;

function clientDockerfile(client: Client, backend: Backend | null): string {
  if (client.tech === "html-css-js") {
    const drop = backend && backend.dir === client.dir
      ? `RUN cd /usr/share/nginx/html && rm -rf ${backend.entry} package.json requirements.txt Dockerfile.* docker-compose.yml nginx.conf README.md routes services data middleware __pycache__\n`
      : "";
    return `FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
${drop}# Writes the API address into config.js when the container starts.
RUN printf '#!/bin/sh\\necho "globalThis.BACKEND_URL_CONFIG = \\\\"$BACKEND_URL\\\\";" > /usr/share/nginx/html/config.js\\n' > /docker-entrypoint.d/40-backend-url.sh \\
 && chmod +x /docker-entrypoint.d/40-backend-url.sh
EXPOSE 80
`;
  }
  const name = apiVariable(client.tech);
  const build = `FROM node:22-alpine${client.tech === "nextjs" ? "" : " AS build"}
WORKDIR /app
COPY package.json .npmrc ./
RUN npm install
COPY . .
ARG ${name}
ENV ${name}=$${name}
RUN npm run build
`;
  if (client.tech === "nextjs") {
    return `${build}ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
`;
  }
  return `${build}
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
`;
}

function backendDockerfile(backend: Backend): string {
  if (isNodeBackend(backend.tech)) {
    return `FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json .npmrc ./
RUN npm install --omit=dev
COPY . .
USER node
EXPOSE 8000
CMD ["node", "${backend.entry}"]
`;
  }
  const mod = backend.entry.replace(/\.py$/, "");
  const cmd = backend.tech === "python-fastapi"
    ? ["uvicorn", `${mod}:app`, "--host", "0.0.0.0", "--port", "8000"]
    : ["gunicorn", `${mod}:app`, "--bind", "0.0.0.0:8000", "--threads", "8"];
  return `FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --create-home app && chown -R app /app
USER app
EXPOSE 8000
CMD ${JSON.stringify(cmd)}
`;
}

function compose(client: Client | null, backend: Backend | null, dockerfiles: Record<string, string>): string {
  const service = (name: string, dir: string, ports: string, extra = "") => `  ${name}:
    build:
      context: ./${dir.replace(/\/$/, "")}
      dockerfile: ${dockerfiles[name]}
${extra}    ports:
      - "${ports}"
    restart: unless-stopped
`;
  let out = "services:\n";
  if (backend) out += service("backend", backend.dir, "8000:8000");
  if (client && client.tech !== "react-native") {
    const name = apiVariable(client.tech);
    const args = !backend ? "" : name
      ? `      args:\n        ${name}: \${BACKEND_URL:-${LOCAL_API}}\n`
      : `    environment:\n      BACKEND_URL: \${BACKEND_URL:-${LOCAL_API}}\n`;
    out += service("frontend", client.dir, client.tech === "nextjs" ? "3000:3000" : "3000:80", args);
  }
  return out;
}

/* ── Mobile ────────────────────────────────────────────── */

const EAS_JSON = JSON.stringify({
  cli: { appVersionSource: "remote" },
  build: {
    development: { developmentClient: true, distribution: "internal" },
    preview: { distribution: "internal", android: { buildType: "apk" } },
    production: { autoIncrement: true },
  },
  submit: { production: {} },
}, null, 2) + "\n";

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const b of bytes) {
    crc ^= b;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return ~crc >>> 0;
}

/** Placeholder app icon: a white disc on blue, 1024×1024, no alpha (App Store rule). */
export async function placeholderIcon(size = 1024): Promise<Uint8Array> {
  const row = size * 3 + 1;
  const raw = new Uint8Array(row * size);
  const mid = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = (x - mid) ** 2 + (y - mid) ** 2 < (size * 0.28) ** 2;
      raw.set(inside ? [255, 255, 255] : [31, 111, 235], y * row + 1 + x * 3);
    }
  }
  const zlib = new Uint8Array(await new Response(
    new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))
  ).arrayBuffer());

  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, size);
  view.setUint32(4, size);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("IDAT", zlib), chunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { png.set(p, at); at += p.length; }
  return png;
}

async function addMobileFiles(out: ExportFiles, dir: string) {
  const config = JSON.parse(String(out[`${dir}app.json`]));
  if (!config.expo.icon) {
    config.expo.icon = "./assets/icon.png";
    out[`${dir}assets/icon.png`] = await placeholderIcon();
  }
  config.expo.android.adaptiveIcon ??= {};
  config.expo.android.adaptiveIcon.foregroundImage ??= config.expo.icon;
  config.expo.android.adaptiveIcon.backgroundColor ??= "#1f6feb";
  out[`${dir}app.json`] = JSON.stringify(config, null, 2) + "\n";
  out[`${dir}eas.json`] ??= EAS_JSON;
}

/* ── README ────────────────────────────────────────────── */

function readme(name: string, app: GeneratedApp, { client, backend }: Layout): string {
  const block = (...lines: string[]) => "```bash\n" + lines.join("\n") + "\n```";
  const root = client?.dir ? `cd ${client.dir.slice(0, -1)}\n` : "";
  const out = [`# ${name}`, "",
    [client && CLIENT_NAMES[client.tech], backend && BACKEND_NAMES[backend.tech]].filter(Boolean).join(" with a ") + (backend ? " backend." : "."),
    "", "## Run locally", "",
    `Needs Node.js 22.13 or later${backend && !isNodeBackend(backend.tech) ? " and Python 3.11 or later" : ""}.`, "",
    "Install, from the project root:", "", block(...app.install_commands.map((c) => (c.startsWith("cd ") ? `(${c})` : c))), "",
    app.start_commands.length > 1 ? "Start each of these in its own terminal, from the project root:" : "Start:", "",
    block(...app.start_commands)];
  if (!app.install_commands.length) out.splice(out.indexOf("Install, from the project root:"), 4);

  if (client?.tech === "react-native") {
    out.push("", "Press `a` for an Android emulator, `i` for an iOS simulator, or scan the QR code with a phone.");
    if (backend) {
      out.push("", "## Connect the app to the backend", "",
        `A phone cannot reach \`localhost\` on your computer. Copy \`${client.dir}.env.example\` to \`${client.dir}.env\` and set the address:`, "",
        "- Phone: `http://<your computer's IP>:8000`",
        "- Android emulator: `http://10.0.2.2:8000`",
        "- Store builds: the public **HTTPS** address of your deployed backend. Set it for cloud builds with `npx eas-cli env:create`, because `.env` is not uploaded.");
    }
    out.push("", "## Publish to the App Store and Google Play", "",
      `1. In \`${client.dir}app.json\`, replace the \`com.example…\` identifiers with your own. They cannot change after release.`,
      `2. Replace \`${client.dir}assets/icon.png\` with your icon (1024×1024 PNG, no transparency).`,
      "3. Build and submit. This needs an Expo account, an Apple Developer account and a Google Play Console account:", "",
      block(...(root ? [root.trim()] : []), "npx eas-cli login", "npx eas-cli build --platform all --profile production", "npx eas-cli submit --platform all"),
      "", "For an Android APK you can install directly, use `npx eas-cli build --platform android --profile preview`.");
  }

  if (backend || client?.tech !== "react-native") {
    out.push("", `## Deploy${client?.tech === "react-native" ? " the backend" : ""} with Docker`, "", block("docker compose up --build"), "",
      [client && client.tech !== "react-native" && "The site is on http://localhost:3000.", backend && "The API is on http://localhost:8000."].filter(Boolean).join(" "));
    if (backend && client && client.tech !== "react-native") {
      out.push("", "On a server, give the browser the API's public address:", "", block("BACKEND_URL=https://api.example.com docker compose up --build -d"));
    }
  }
  if (backend) {
    out.push("", "## Before you go live", "",
      "- Unless you asked for a database, data is kept in memory and is lost when the backend restarts.",
      "- The backend accepts requests from any website. Limit CORS to your own domain.");
  }
  return out.join("\n") + "\n";
}

/* ── Entry point ───────────────────────────────────────── */

/** Turns a generated app into a project that runs and deploys outside Repl. */
export async function buildExport(input: GeneratedApp, name: string): Promise<ExportFiles> {
  const app = normalizeApp(input);
  const layout = detectLayout(app.files);
  const { client, backend } = layout;

  let files: GeneratedFiles = app.files;
  if (client) {
    const http = apiExpression(client.tech);
    files = replaceBackendUrl(files, layout, http, `${http}.replace(/^http/, 'ws')`);
  }
  const out: ExportFiles = { ...files };
  const add = (path: string, content: string) => { out[path] ??= content; };

  const shared = Boolean(client && backend && client.dir === backend.dir);
  const dockerfiles: Record<string, string> = {
    frontend: shared ? "Dockerfile.frontend" : "Dockerfile",
    backend: shared && client?.tech !== "react-native" ? "Dockerfile.backend" : "Dockerfile",
  };

  if (backend) {
    out[backend.dir + dockerfiles.backend] = backendDockerfile(backend);
    add(`${backend.dir}.dockerignore`, "node_modules\n__pycache__\n.venv\n.git\n.env\ndist\n.next\n");
    if (isNodeBackend(backend.tech)) add(`${backend.dir}.npmrc`, "legacy-peer-deps=true\n");
  }
  if (client) {
    if (client.tech !== "html-css-js") add(`${client.dir}.npmrc`, "legacy-peer-deps=true\n");
    if (client.tech === "react-native") {
      await addMobileFiles(out, client.dir);
    } else {
      out[client.dir + dockerfiles.frontend] = clientDockerfile(client, backend);
      add(`${client.dir}.dockerignore`, "node_modules\n.git\n.env\ndist\n.next\n");
      if (client.tech !== "nextjs") {
        out[`${client.dir}nginx.conf`] = NGINX(client.tech === "html-css-js" ? "=404" : "/index.html");
      }
    }
    const variable = apiVariable(client.tech);
    if (backend && variable) {
      add(`${client.dir}.env.example`, `# Public address of the backend. Read when the app is built.\n${variable}=${LOCAL_API}\n`);
    }
    if (backend && !variable) {
      add(`${client.dir}config.js`, `// Public address of the backend.\nglobalThis.BACKEND_URL_CONFIG = '${LOCAL_API}';\n`);
      for (const [path, content] of Object.entries(out)) {
        if (!path.startsWith(client.dir) || !path.endsWith(".html") || typeof content !== "string") continue;
        const up = "../".repeat(path.slice(client.dir.length).split("/").length - 1);
        out[path] = content.replace(/<head[^>]*>/i, (m) => `${m}\n  <script src="${up}config.js"></script>`);
      }
    }
  }
  if (backend || (client && client.tech !== "react-native")) {
    out["docker-compose.yml"] = compose(client, backend, dockerfiles);
  }
  add(".gitignore", "node_modules/\ndist/\n.next/\n.expo/\n/android/\n/ios/\n__pycache__/\n.venv/\n.env\n.env.local\n*.log\n.DS_Store\n");
  out["README.md"] = readme(name, app, layout);
  return out;
}
