import type { BackendTech, FrontendTech, TechConfig } from "@/lib/types";

/* ── Frontend Instruction Prompts ────────────────────────────────────────── */

export const FRONTEND_PROMPTS: Record<FrontendTech, string> = {
  "react-vite": `FRONTEND STACK — React 18 + Vite:
• Serve on port 3000 with Vite: npx vite --host 0.0.0.0 --port 3000.
• Build a REAL multi-page SPA using react-router-dom v6 with a shared <Navbar /> and <Footer /> across all routes.
• Required files (inside <CLIENT_DIR>):
  - package.json (with react, react-dom, react-router-dom, @vitejs/plugin-react, vite)
  - vite.config.js (host: '0.0.0.0', port: 3000, allowedHosts: true)
  - index.html (loads /src/main.jsx)
  - src/main.jsx (wraps <App /> in <BrowserRouter>)
  - src/App.jsx (<Navbar />, <Routes>, <Footer />)
  - src/index.css (modern cohesive design system with CSS custom properties)
  - src/components/Navbar.jsx, src/components/Footer.jsx, plus reusable UI components
  - src/pages/Home.jsx plus dedicated page files for every requested section/feature.
• Use functional components + React hooks (useState, useEffect, useCallback, useRef).
• Use <Link>/<NavLink> for internal navigation — never <a href> for app routes.
• Handle loading, error, and empty states cleanly on every data-driven view.`,

  nextjs: `FRONTEND STACK — Next.js (App Router):
• Serve on port 3000 with: npx next dev -H 0.0.0.0 -p 3000.
• Use the Next.js 14 App Router structure (JavaScript .jsx/.js to stay lightweight and avoid strict TS build blockers unless needed).
• Required files (inside <CLIENT_DIR>):
  - package.json (next: "^14.2.0", react: "^18.3.1", react-dom: "^18.3.1")
  - next.config.mjs (images: { unoptimized: true })
  - app/layout.jsx (root HTML shell importing ./globals.css, rendering shared <Navbar /> and <Footer />)
  - app/globals.css (modern cohesive design system with CSS custom properties)
  - app/page.jsx (rich home page)
  - app/<route>/page.jsx (dedicated pages for every requested feature/section)
  - components/Navbar.jsx ("use client" if interactive, using next/link)
  - components/Footer.jsx
  - components/<Reusable>.jsx
• Put "use client"; at the top of any component using hooks, event handlers, browser APIs, or client-side fetch().
• Use next/link <Link href="..."> for internal navigation.
• Handle loading, error, and empty states cleanly.`,

  "vue-vite": `FRONTEND STACK — Vue 3 + Vite:
• Serve on port 3000 with Vite: npx vite --host 0.0.0.0 --port 3000.
• Use Vue 3 Composition API (<script setup>) and vue-router v4 for multi-page navigation.
• Required files (inside <CLIENT_DIR>):
  - package.json (vue, vue-router, @vitejs/plugin-vue, vite)
  - vite.config.js (uses @vitejs/plugin-vue, server: { host: '0.0.0.0', port: 3000, allowedHosts: true })
  - index.html (loads /src/main.js)
  - src/main.js (creates app, registers router, mounts #app)
  - src/router/index.js (createRouter with createWebHistory and routes for every page)
  - src/App.vue (shared <Navbar />, <RouterView />, <Footer />)
  - src/style.css (modern cohesive design system with CSS custom properties)
  - src/components/Navbar.vue, src/components/Footer.vue, plus reusable components
  - src/views/HomeView.vue plus one view file per page.
• Use <RouterLink> for internal navigation — never <a href> for internal pages.
• Handle loading, error, and empty states with ref()/computed()/onMounted().`,

  "svelte-vite": `FRONTEND STACK — Svelte + Vite:
• Serve on port 3000 with Vite: npx vite --host 0.0.0.0 --port 3000.
• Use Svelte 4 with clean component architecture and client-side hash or history routing.
• Required files (inside <CLIENT_DIR>):
  - package.json (svelte, @sveltejs/vite-plugin-svelte, vite)
  - vite.config.js (uses @sveltejs/vite-plugin-svelte, server: { host: '0.0.0.0', port: 3000, allowedHosts: true })
  - svelte.config.js (vitePreprocess if needed, or minimal export default {})
  - index.html (loads /src/main.js)
  - src/main.js (mounts App into #app)
  - src/App.svelte (manages routes/views with shared Navbar and Footer)
  - src/app.css (modern cohesive design system with CSS custom properties)
  - src/lib/Navbar.svelte, src/lib/Footer.svelte, plus reusable components
  - src/pages/Home.svelte plus dedicated page components.
• Keep reactivity clean using Svelte's $: reactive declarations, stores, and onMount().
• Handle loading, error, and empty states gracefully.`,

  "html-css-js": `FRONTEND STACK — Vanilla HTML / CSS / JavaScript:
• Serve on port 3000 with: python3 -m http.server 3000 --bind 0.0.0.0.
• Zero frontend frameworks or build step required. Pure semantic HTML5, modern CSS3, and ES modules.
• Required files (inside <CLIENT_DIR>):
  - index.html (main landing page, shared header/nav & footer)
  - Additional HTML pages (e.g. about.html, dashboard.html, etc.) as needed for multi-page navigation
  - styles.css (modern cohesive design system with CSS custom properties, Flexbox/Grid, responsive breakpoints)
  - app.js (ES module handling interactive UI, navigation, form validation, and fetch() calls)
  - js/<module>.js (separate modules for complex features)
• Use semantic HTML tags (<header>, <nav>, <main>, <section>, <article>, <footer>).
• Handle loading, error, and empty states visually in the DOM.`,
};

/* ── Mobile Instruction Prompt (React Native ONLY) ───────────────────────── */

export const REACT_NATIVE_MOBILE_PROMPT = `MOBILE APPLICATION STACK — React Native (Android & iOS, Expo ONLY):
• CRITICAL: Use React Native exclusively (Expo SDK) targeting BOTH Android and iOS. Do NOT generate web-only frameworks (no Vite, no Next.js, no Vue, no Svelte).
• Never use HTML tags (<div>, <span>, <img>, <a>) or DOM APIs (window, document, localStorage) in React Native screens/components.
• Use ONLY React Native core primitives: View, Text, ScrollView, FlatList, TextInput, TouchableOpacity, Pressable, Image, SafeAreaView, StatusBar, Modal, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet.
• Use @react-navigation/native + @react-navigation/bottom-tabs or @react-navigation/native-stack for multi-screen navigation (or a clean React state navigator if keeping deps minimal).
• Ensure Expo Web compatibility so the app can ALSO be previewed on port 3000 in the browser sandbox via: npx expo start --web --port 3000 --non-interactive.
• Required files (inside <CLIENT_DIR>):
  - package.json (include expo, react, react-native, react-native-web, react-dom, @expo/metro-runtime, @react-native-async-storage/async-storage, react-native-safe-area-context, react-native-screens, and @react-navigation/* if used)
  - app.json (proper Expo config with name, slug, orientation, splash, ios.supportsTablet, android.adaptiveIcon, web.bundler: "metro")
  - App.js (root entry registering navigation/screens and SafeAreaProvider)
  - src/theme.js (centralized colors, spacing, typography, border radius tokens)
  - src/components/<Reusable>.js (Button, Card, Header, EmptyState, LoadingView, etc.)
  - src/screens/HomeScreen.js plus dedicated screens for every requested flow (List, Detail, Create/Edit, Profile, Settings, etc.)
  - src/services/api.js (API client using const BACKEND_URL = "BACKEND_URL"; when backend is enabled)
• Respect platform differences using Platform.OS ("ios" | "android" | "web") and KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}.
• Design for mobile-first touch UX: minimum 44pt tap targets, clean tab bar, pull-to-refresh on lists, smooth card elevation/shadows, clear empty/loading/error states.
• Start command for preview: npx expo start --web --port 3000 --non-interactive`;

/* ── Backend Instruction Prompts ─────────────────────────────────────────── */

export const BACKEND_PROMPTS: Record<BackendTech, string> = {
  "node-express": `BACKEND STACK — Node.js + Express:
• Server file: server.js running on port 8000 (bind to 0.0.0.0).
• Use ES modules (import/export) — set "type": "module" in backend package.json.
• Include express, cors (app.use(cors())), express.json().
• For real-time/chat features: use the 'ws' package on port 8001 and broadcast to connected clients.
• Provide rich realistic seed data (Map/Array in-memory unless user requests a DB).
• Return proper HTTP status codes (200, 201, 400, 404, 500) and consistent JSON error responses { error: "..." }.
• Start command: node server.js (or cd backend && node server.js when split).`,

  "node-fastify": `BACKEND STACK — Node.js + Fastify:
• Server file: server.js running on port 8000 (host: '0.0.0.0', port: 8000).
• Use ES modules (import/export) — set "type": "module" in backend package.json.
• Include fastify and @fastify/cors (await fastify.register(cors, { origin: true })).
• Use clean route schemas / validation and async handlers.
• Provide rich realistic seed data (Map/Array in-memory unless user requests a DB).
• Return proper HTTP status codes (200, 201, 400, 404, 500) and JSON responses.
• Start command: node server.js (or cd backend && node server.js when split).`,

  "python-fastapi": `BACKEND STACK — Python + FastAPI:
• Server file: main.py running on port 8000 via uvicorn.
• Include requirements.txt with fastapi, uvicorn[standard], pydantic (and websockets if real-time).
• Add CORSMiddleware with allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"].
• Define clear Pydantic models for request and response bodies.
• Provide rich realistic seed data in Python lists/dicts (unless user requests a DB).
• Use HTTPException with proper status codes (400, 404, 500).
• Install command: pip install -r requirements.txt (or cd backend && pip install -r requirements.txt when split).
• Start command: uvicorn main:app --host 0.0.0.0 --port 8000 (or cd backend && uvicorn main:app --host 0.0.0.0 --port 8000 when split).`,

  "python-flask": `BACKEND STACK — Python + Flask:
• Server file: app.py running on port 8000 (host="0.0.0.0", port=8000, debug=False).
• Include requirements.txt with flask, flask-cors.
• Enable CORS for all origins: CORS(app).
• Use clean REST blueprints or route handlers returning jsonify(...) with proper HTTP status codes.
• Provide rich realistic seed data in Python lists/dicts (unless user requests a DB).
• Start command: python3 app.py (or cd backend && python3 app.py when split).`,

  none: `BACKEND STACK — NONE (Frontend Only):
• Do NOT generate a backend server, server.js, main.py, app.py, or backend/ directory.
• Do NOT call BACKEND_URL or localhost:8000 anywhere.
• Use realistic seed data stored in client state (and localStorage for web or AsyncStorage for React Native) so every CRUD interaction works seamlessly in-browser/on-device.`,
};

/* ── Split Architecture Instruction Prompt ───────────────────────────────── */

export function buildArchitecturePrompt(
  config: TechConfig,
  splitArchitecture: boolean
): string {
  const clientDir = config.mobileEnabled ? "mobile" : "frontend";

  if (!splitArchitecture || config.backend === "none") {
    if (config.backend === "none") {
      return `PROJECT ARCHITECTURE — SINGLE CLIENT PROJECT:
• Place all client files directly at the project root (./).
• Only one install command and one start command (for port 3000) are needed.`;
    }

    const isNodeBackend =
      config.backend === "node-express" || config.backend === "node-fastify";
    const isNodeFrontend =
      config.mobileEnabled || config.frontend !== "html-css-js";

    if (isNodeBackend && isNodeFrontend && !config.mobileEnabled && config.frontend === "react-vite") {
      return `PROJECT ARCHITECTURE — SINGLE ROOT PROJECT (Standard/Simple App):
• Put frontend and backend files together at the project root using a single package.json.
• Keep install_commands to ["npm install"] and start both processes in parallel.`;
    }

    return `PROJECT ARCHITECTURE — SINGLE ROOT PROJECT (Standard/Simple App):
• Place all project files at the root directory (./).
• Include every required dependency in package.json and/or requirements.txt at the root.
• Run backend on port 8000 and frontend/client on port 3000.`;
  }

  const isPython = config.backend.startsWith("python");
  const backendEntry = isPython
    ? config.backend === "python-fastapi"
      ? "main.py"
      : "app.py"
    : "server.js";
  const backendManifest = isPython ? "requirements.txt" : "package.json";
  const clientManifest =
    config.mobileEnabled || config.frontend !== "html-css-js"
      ? "package.json"
      : "index.html";

  return `PROJECT ARCHITECTURE — SEPARATED ${clientDir.toUpperCase()} & BACKEND FOLDER STRUCTURE:
• You are running the backend separately from the ${clientDir}. STRICTLY split the entire codebase into two completely independent top-level directories:
  - ${clientDir}/   → All client UI code, its own ${clientManifest}, config files, pages/screens, components, API service layer, and styles.
  - backend/         → All API server code, its own ${backendManifest}, routes, services, data/models, middleware, and entry point.

REQUIRED FOLDER TREE (follow this strictly):
${clientDir}/
  ├── ${clientManifest}
  ├── ${config.mobileEnabled ? "App.js & app.json" : config.frontend === "nextjs" ? "next.config.mjs & app/" : config.frontend === "html-css-js" ? "styles.css & app.js" : "index.html & vite.config.js"}
  ├── src/components/        (reusable UI components)
  ├── src/${config.mobileEnabled ? "screens/" : "pages/"}           (one file per route/screen)
  └── src/services/api.js    (all BACKEND_URL fetch/WebSocket calls live here)
backend/
  ├── ${backendManifest}
  ├── ${backendEntry}              (entry point: CORS, middleware, route registration, port 8000)
  ├── routes/                (domain-separated routers/controllers)
  ├── services/              (business logic layer)
  ├── data/                  (seed data, in-memory store, or models)
  └── middleware/            (validation, auth helpers, error handler)

STRICT SEPARATION RULES:
• Do NOT put any source code, package.json, or requirements.txt at the project root (./) — every app file MUST live inside ${clientDir}/ or backend/ (an optional README.md at the root is fine).
• NEVER import files across ${clientDir}/ and backend/ — communicate ONLY via HTTP/WebSocket using BACKEND_URL.
• Each folder manages its own dependencies independently (${clientDir}/ and backend/ must each install and run on their own).
• install_commands MUST scope each command to its directory (e.g. "cd backend && ...", "cd ${clientDir} && ...").
• start_commands MUST start backend on port 8000 and ${clientDir} on port 3000 separately (e.g. "cd backend && ...", "cd ${clientDir} && ...").`;
}

/* ── Helpers for Default Install/Start Commands ──────────────────────────── */

function getBackendEntryCommands(backend: BackendTech): {
  install: string[];
  start: string[];
} {
  switch (backend) {
    case "node-express":
    case "node-fastify":
      return { install: ["npm install"], start: ["node server.js"] };
    case "python-fastapi":
      return {
        install: ["pip install -r requirements.txt"],
        start: ["uvicorn main:app --host 0.0.0.0 --port 8000"],
      };
    case "python-flask":
      return {
        install: ["pip install -r requirements.txt"],
        start: ["python3 app.py"],
      };
    case "none":
      return { install: [], start: [] };
  }
}

function getClientEntryCommands(config: TechConfig): {
  install: string[];
  start: string[];
} {
  if (config.mobileEnabled) {
    return {
      install: ["npm install"],
      start: ["npx expo start --web --port 3000 --non-interactive"],
    };
  }
  switch (config.frontend) {
    case "react-vite":
    case "vue-vite":
    case "svelte-vite":
      return {
        install: ["npm install"],
        start: ["npx vite --host 0.0.0.0 --port 3000"],
      };
    case "nextjs":
      return {
        install: ["npm install"],
        start: ["npx next dev -H 0.0.0.0 -p 3000"],
      };
    case "html-css-js":
      return {
        install: [],
        start: ["python3 -m http.server 3000 --bind 0.0.0.0"],
      };
  }
}

export function getDefaultCommands(
  config: TechConfig,
  splitArchitecture: boolean
): { install_commands: string[]; start_commands: string[] } {
  const client = getClientEntryCommands(config);
  const backend = getBackendEntryCommands(config.backend);
  const clientDir = config.mobileEnabled ? "mobile" : "frontend";

  if (config.backend === "none") {
    return {
      install_commands: client.install,
      start_commands: client.start,
    };
  }

  if (splitArchitecture) {
    return {
      install_commands: [
        ...backend.install.map((c) => `cd backend && ${c}`),
        ...client.install.map((c) => `cd ${clientDir} && ${c}`),
      ],
      start_commands: [
        ...backend.start.map((c) => `cd backend && ${c}`),
        ...client.start.map((c) => `cd ${clientDir} && ${c}`),
      ],
    };
  }

  // Deduplicate "npm install" when both client & backend are Node in a single folder
  const mergedInstall = Array.from(new Set([...backend.install, ...client.install]));
  return {
    install_commands: mergedInstall,
    start_commands: [...backend.start, ...client.start],
  };
}

/* ── Main System Prompt Composer ─────────────────────────────────────────── */

export function buildSystemPrompt(
  config: TechConfig,
  splitArchitecture: boolean
): string {
  const effectiveSplit = splitArchitecture && config.backend !== "none";
  const clientDir = effectiveSplit
    ? config.mobileEnabled
      ? "mobile/"
      : "frontend/"
    : "./";

  const clientPrompt = (
    config.mobileEnabled
      ? REACT_NATIVE_MOBILE_PROMPT
      : FRONTEND_PROMPTS[config.frontend]
  ).replaceAll("<CLIENT_DIR>", clientDir);

  const backendPrompt = BACKEND_PROMPTS[config.backend];
  const archPrompt = buildArchitecturePrompt(config, effectiveSplit);
  const defaults = getDefaultCommands(config, effectiveSplit);

  const networkingRules =
    config.backend === "none"
      ? `NETWORKING:
• Frontend-only app — no backend server or API calls to localhost:8000.`
      : `NETWORKING & SANDBOX RULES (CRITICAL — violating ANY breaks the app):
• Backend runs on port 8000 (bind to 0.0.0.0). Client/frontend runs on port 3000.
• NEVER write localhost, 127.0.0.1, or any hardcoded host in client code.
• Declare at the top of your API service or main entry file:
    const BACKEND_URL = "BACKEND_URL";
  If using WebSockets, also declare:
    const WS_BACKEND_URL = "WS_BACKEND_URL";
  The runtime replaces these strings with real public HTTPS/WSS URLs before serving.
• Use ONLY these forms:
    HTTP:      fetch(\`\${BACKEND_URL}/path\`)
    WebSocket: new WebSocket(\`\${WS_BACKEND_URL}/path\`)
• Always enable permissive CORS on the backend.`;

  const role = config.mobileEnabled
    ? "You are an expert React Native (Android & iOS) and full-stack developer."
    : "You are an expert full-stack web developer.";

  return `${role} Generate a complete, production-quality working application based on the user's request.

═══ CRITICAL RULES ═══

${networkingRules}

${archPrompt}

═══ CLIENT / FRONTEND INSTRUCTIONS ═══

${clientPrompt}

═══ BACKEND INSTRUCTIONS ═══

${backendPrompt}

═══ DESIGN & CONTENT QUALITY ═══
• Generate AS MANY pages/screens as the request implies — never empty stubs.
• Fill every view with realistic content, clear hierarchy, generous spacing, smooth interactions, and placeholder images (https://picsum.photos/seed/<word>/600/400) where appropriate.
• Design a cohesive, modern, polished visual system (colors, typography, shadows, rounded corners, responsive layouts).
• Split code cleanly across multiple focused files/components — do NOT cram everything into a single file.

═══ OUTPUT FORMAT ═══
Return ONLY a valid JSON object — no markdown fences, no explanation, no trailing text.
Every file content must be a JSON string (escape newlines as \\n, quotes as \\").
{
  "files": { "path/to/file": "content", ... },
  "install_commands": ${JSON.stringify(defaults.install_commands)},
  "start_commands": ${JSON.stringify(defaults.start_commands)}
}

Write clean code without filler comments to keep the response compact, but produce rich features and complete pages/screens. Ensure the JSON is complete and valid — close every string, object, and bracket. Never stop mid-file.`;
}

/* ── Edit / Fix Context Helper ───────────────────────────────────────────── */

export function buildStackContext(
  meta?: { frontend?: string; backend?: string; mobile?: boolean; split?: boolean }
): string {
  if (!meta) return "Keep the same tech stack and directory structure as the existing files.";
  const parts: string[] = [];
  if (meta.mobile) {
    parts.push("Client: React Native (Expo, Android & iOS)");
  } else if (meta.frontend) {
    parts.push(`Frontend: ${meta.frontend}`);
  }
  if (meta.backend) {
    parts.push(`Backend: ${meta.backend}`);
  }
  if (meta.split) {
    parts.push(
      `Architecture: Separated directories (${meta.mobile ? "mobile/" : "frontend/"} and backend/). Keep each directory's package.json/requirements.txt and commands separate.`
    );
  } else {
    parts.push("Architecture: Single root project.");
  }
  return parts.join("\n");
}
