import { Sandbox } from "e2b";
import type { Deadline } from "@/lib/deadline";
import { detectLayout, isNodeBackend, normalizeApp, replaceBackendUrl, type Layout } from "@/lib/stack";
import type { GeneratedApp, RunResult } from "@/lib/types";

/**
 * Runs a generated app in an E2B sandbox. The preview is the PRODUCTION build, so
 * an app that previews is an app that builds. Every failure the generated code can
 * cause is thrown as an AppError carrying logs for the auto-fixer.
 */

export const SANDBOX_TIMEOUT_MS = 10 * 60 * 1000;
/** Previews stop being extended after this long, so a forgotten tab cannot run up cost. */
const MAX_SANDBOX_AGE_MS = 55 * 60 * 1000;

const WORKDIR = "/home/user/app";
const LOG_DIR = "/home/user/logs";
const PUBLIC_DIR = "/home/user/public";
const STATIC_SERVER = "/home/user/static-server.mjs";

export class AppError extends Error {
  constructor(message: string, readonly logs: string) {
    super(message);
  }
}

/**
 * The default E2B image has ~0.5 GB RAM and Node 20.9: too little memory for
 * Next.js/Metro and too old for Expo. Adding swap and Node 22 takes a few seconds.
 * A custom image that already has them (E2B_TEMPLATE) skips this.
 */
const BOOTSTRAP = `set -e
if [ "$(free -m | awk '/Mem|Swap/{s+=$2} END{print s}')" -lt 3000 ]; then
  sudo fallocate -l 3G /swapfile && sudo chmod 600 /swapfile
  sudo mkswap /swapfile >/dev/null && sudo swapon /swapfile
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)' 2>/dev/null; then
  ARCH=$(uname -m | sed 's/x86_64/x64/;s/aarch64/arm64/')
  BASE=https://nodejs.org/dist/latest-v22.x
  FILE=$(curl -fsSL $BASE/SHASUMS256.txt | awk '{print $2}' | grep "linux-$ARCH.tar.gz$")
  sudo mkdir -p /opt/node
  curl -fsSL "$BASE/$FILE" | sudo tar xz -C /opt/node --strip-components=1
  sudo ln -sf /opt/node/bin/node /opt/node/bin/npm /opt/node/bin/npx /usr/local/bin/
fi
mkdir -p ${WORKDIR} ${LOG_DIR} ${PUBLIC_DIR}`;

/** Static server with SPA fallback that reports browser errors to the Repl window. */
const STATIC_SERVER_SOURCE = `import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = process.argv[2];
const spa = process.argv[3] === 'spa';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const reporter = \`<script>(function(){function s(m){try{parent!==window&&parent.postMessage({type:'repl-preview-error',message:String(m).slice(0,2000)},'*')}catch(e){}}
addEventListener('error',function(e){if(e.message)s((e.error&&e.error.stack)||e.message)});
addEventListener('unhandledrejection',function(e){s((e.reason&&e.reason.stack)||e.reason)})})()</script>\`;
const find = async (p) => {
  for (const c of [p, p + '.html', join(p, 'index.html')]) {
    try { if ((await stat(c)).isFile()) return c; } catch {}
  }
};
http.createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let file = await find(join(root, path));
    if (!file && spa && !extname(path)) file = join(root, 'index.html');
    if (!file) { res.writeHead(404); return res.end('Not found'); }
    let body = await readFile(file);
    if (extname(file) === '.html') {
      const html = body.toString();
      body = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + reporter) : reporter + html;
    }
    res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(500); res.end('Server error'); }
}).listen(3000, '0.0.0.0');
`;

type CommandResult = { exitCode: number; stdout: string; stderr: string };

async function exec(sandbox: Sandbox, cmd: string, cwd = "/home/user", timeoutMs = 60_000): Promise<CommandResult> {
  try {
    return await sandbox.commands.run(cmd, {
      cwd, timeoutMs,
      envs: { CI: "1", NEXT_TELEMETRY_DISABLED: "1", EXPO_NO_TELEMETRY: "1", NODE_OPTIONS: "--max-old-space-size=2048" },
    });
  } catch (error) {
    const e = error as Partial<CommandResult> & Error;
    // A non-zero exit carries its output; anything else is the sandbox itself failing.
    if (typeof e.exitCode === "number") {
      return { exitCode: e.exitCode, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
    }
    if (e.name === "TimeoutError") return { exitCode: 124, stdout: "", stderr: `Timed out: ${cmd}` };
    throw error;
  }
}

/** Runs a step that depends on generated code; failure is the app's fault, so fixable. */
async function step(deadline: Deadline, sandbox: Sandbox, label: string, cmd: string, cwd: string, timeoutMs: number) {
  const r = await exec(sandbox, cmd, cwd, deadline.remaining(timeoutMs));
  // Running out of time is not a bug in the app, so it must not reach the fixer.
  if (r.exitCode !== 0 && deadline.passed) throw deadline.error();
  if (r.exitCode !== 0) {
    const output = `${r.stdout}\n${r.stderr}`.replace(/\x1b\[[0-9;]*m/g, "").trim();
    throw new AppError(`${label} failed.`, `--- ${label.toUpperCase()} ---\n$ ${cmd}\n${output.slice(-6000)}`);
  }
}

async function start(sandbox: Sandbox, name: string, cmd: string, cwd: string) {
  await sandbox.commands.run(`${cmd} > ${LOG_DIR}/${name}.log 2>&1`, {
    cwd, background: true, timeoutMs: 0, envs: { NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
  });
}

async function waitForPort(sandbox: Sandbox, port: number, seconds: number): Promise<boolean> {
  const r = await exec(sandbox,
    `for i in $(seq ${seconds * 2}); do (exec 3<>/dev/tcp/127.0.0.1/${port}) 2>/dev/null && exit 0; sleep 0.5; done; exit 1`,
    "/home/user", (seconds + 15) * 1000);
  return r.exitCode === 0;
}

async function requirePort(deadline: Deadline, sandbox: Sandbox, name: string, port: number, seconds: number) {
  if (await waitForPort(sandbox, port, Math.ceil(deadline.remaining(seconds * 1000) / 1000))) return;
  if (deadline.passed) throw deadline.error();
  const log = (await exec(sandbox, `tail -c 6000 ${LOG_DIR}/${name}.log 2>/dev/null || true`)).stdout.trim();
  throw new AppError(
    `The ${name} did not start on port ${port}.`,
    `--- ${name.toUpperCase()} LOG ---\n${log || "(no output)"}`
  );
}

async function startBackend(deadline: Deadline, sandbox: Sandbox, backend: NonNullable<Layout["backend"]>) {
  const cwd = `${WORKDIR}/${backend.dir}`;
  const mod = backend.entry.replace(/\.py$/, "").replace(/\//g, ".");
  if (isNodeBackend(backend.tech)) {
    await start(sandbox, "backend", `node ${backend.entry}`, cwd);
  } else if (backend.tech === "python-fastapi") {
    await start(sandbox, "backend", `python3 -m uvicorn ${mod}:app --host 0.0.0.0 --port 8000`, cwd);
  } else {
    await start(sandbox, "backend", `python3 -m gunicorn ${mod}:app --bind 0.0.0.0:8000 --threads 8`, cwd);
  }
  await requirePort(deadline, sandbox, "backend", 8000, 30);
}

const NPM_INSTALL = "npm install --legacy-peer-deps --no-audit --no-fund --loglevel=error";

async function buildAndServeClient(deadline: Deadline, sandbox: Sandbox, client: NonNullable<Layout["client"]>, files: string[]) {
  const cwd = `${WORKDIR}/${client.dir}`;
  const serve = (dir: string, mode: "spa" | "static") =>
    start(sandbox, "frontend", `node ${STATIC_SERVER} ${dir} ${mode}`, "/home/user");

  switch (client.tech) {
    case "nextjs":
      await step(deadline, sandbox, "Production build", "npx next build", cwd, 240_000);
      await start(sandbox, "frontend", "npx next start -H 0.0.0.0 -p 3000", cwd);
      break;
    case "react-native":
      await step(deadline, sandbox, "Mobile bundle", `npx expo export --platform web --output-dir ${PUBLIC_DIR}`, cwd, 240_000);
      await serve(PUBLIC_DIR, "spa");
      break;
    case "html-css-js": {
      // No build step, so at least catch syntax errors in browser scripts.
      const scripts = files.filter((f) => f.startsWith(client.dir) && f.endsWith(".js") && !/^(server|api|backend)\b/.test(f));
      for (const file of scripts) {
        await step(deadline, sandbox, `Syntax check of ${file}`,
          `cp '${file.replace(/'/g, `'\\''`)}' /tmp/check.mjs && node --check /tmp/check.mjs`, WORKDIR, 15_000);
      }
      await serve(cwd, "static");
      break;
    }
    default:
      await step(deadline, sandbox, "Production build", `npx vite build --outDir ${PUBLIC_DIR} --emptyOutDir`, cwd, 180_000);
      await serve(PUBLIC_DIR, "spa");
  }
  await requirePort(deadline, sandbox, "frontend", 3000, 40);

  const probe = await exec(sandbox, `curl -s -m 20 -o /tmp/home -w '%{http_code}' http://127.0.0.1:3000/; echo; head -c 1500 /tmp/home`);
  if (!/^[23]\d\d/.test(probe.stdout)) {
    const log = (await exec(sandbox, `tail -c 4000 ${LOG_DIR}/frontend.log`)).stdout;
    throw new AppError("The home page does not load.", `--- GET / ---\n${probe.stdout}\n--- FRONTEND LOG ---\n${log}`);
  }
}

export async function runApp(input: GeneratedApp, userId: string, deadline: Deadline): Promise<RunResult> {
  const app = normalizeApp(input);
  const layout = detectLayout(app.files);
  const { client, backend } = layout;
  if (!client) {
    throw new AppError("No runnable frontend was found.",
      `Files: ${Object.keys(app.files).join(", ")}\nExpected a package.json with a supported framework, or an index.html.`);
  }

  const options = {
    apiKey: process.env.E2B_API_KEY,
    timeoutMs: SANDBOX_TIMEOUT_MS,
    metadata: { app: "repl", userId },
  };
  const sandbox = process.env.E2B_TEMPLATE
    ? await Sandbox.create(process.env.E2B_TEMPLATE, options)
    : await Sandbox.create(options);

  try {
    const backendUrl = `https://${sandbox.getHost(8000)}`;
    const files = replaceBackendUrl(app.files, layout,
      JSON.stringify(backendUrl), JSON.stringify(backendUrl.replace(/^https/, "wss")));

    const boot = await exec(sandbox, BOOTSTRAP, "/home/user", 90_000);
    if (boot.exitCode !== 0) throw new Error(`Sandbox setup failed: ${boot.stderr.slice(-500)}`);
    await sandbox.files.write([
      { path: STATIC_SERVER, data: STATIC_SERVER_SOURCE },
      ...Object.entries(files).map(([path, data]) => ({ path: `${WORKDIR}/${path}`, data })),
    ]);

    // Installs run one after another: memory is tight and parallel ones thrash.
    if (backend && !isNodeBackend(backend.tech)) {
      await step(deadline, sandbox, "Python install", "pip install -q --disable-pip-version-check -r requirements.txt",
        `${WORKDIR}/${backend.dir}`, 180_000);
    }
    const npmDirs = new Set<string>();
    if (backend && isNodeBackend(backend.tech)) npmDirs.add(backend.dir);
    if (client.tech !== "html-css-js") npmDirs.add(client.dir);
    for (const dir of npmDirs) await step(deadline, sandbox, "npm install", NPM_INSTALL, `${WORKDIR}/${dir}`, 240_000);

    if (backend) await startBackend(deadline, sandbox, backend);
    await buildAndServeClient(deadline, sandbox, client, Object.keys(files));
    // The backend may have crashed while the client was building.
    if (backend) await requirePort(deadline, sandbox, "backend", 8000, 2);

    return {
      frontend_url: `https://${sandbox.getHost(3000)}`,
      backend_url: backend ? backendUrl : "",
      sandbox_id: sandbox.sandboxId,
      backend_ready: Boolean(backend),
    };
  } catch (error) {
    await sandbox.kill().catch(() => {});
    throw error;
  }
}

const CAMERA_DIR = "/home/user/camera";
const PLAYWRIGHT = "playwright@1.66.1";

const CAMERA_SOURCE = `import { chromium } from 'playwright';
const [width, height] = process.argv.slice(2).map(Number);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
await page.goto('http://127.0.0.1:3000/', { waitUntil: 'load', timeout: 30000 });
// Wait for data and pictures, but not forever: chat apps never go quiet.
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
await page.screenshot({ path: 'shot.jpg', type: 'jpeg', quality: 75 });
await browser.close();
`;

/** Photographs the caller's running app with a real browser. Takes about 30 seconds. */
export async function captureApp(sandboxId: string, userId: string, mobile: boolean): Promise<Uint8Array | null> {
  if (!(await ownedSandbox(sandboxId, userId))) return null;
  const sandbox = await Sandbox.connect(sandboxId, { apiKey: process.env.E2B_API_KEY });
  await sandbox.files.write(`${CAMERA_DIR}/shot.mjs`, CAMERA_SOURCE);
  const size = mobile ? "390 780" : "1280 800";
  const r = await exec(sandbox,
    `[ -d node_modules/playwright ] || { npm init -y >/dev/null && npm install --no-audit --no-fund --loglevel=error ${PLAYWRIGHT} && npx playwright install --with-deps --only-shell chromium; } >setup.log 2>&1 || { tail -5 setup.log; exit 1; }
node shot.mjs ${size}`, CAMERA_DIR, 150_000);
  if (r.exitCode !== 0) throw new Error(`Screenshot failed: ${(r.stdout + r.stderr).slice(-500)}`);
  return sandbox.files.read(`${CAMERA_DIR}/shot.jpg`, { format: "bytes" });
}

async function ownedSandbox(sandboxId: string, userId: string) {
  const info = await Sandbox.getInfo(sandboxId, { apiKey: process.env.E2B_API_KEY }).catch(() => null);
  return info?.metadata?.userId === userId ? info : null;
}

/** True while the caller's sandbox is running; also postpones its shutdown. */
export async function keepAlive(sandboxId: string, userId: string): Promise<boolean> {
  const info = await ownedSandbox(sandboxId, userId);
  if (!info || info.state !== "running") return false;
  const age = Date.now() - new Date(info.startedAt).getTime();
  if (age < MAX_SANDBOX_AGE_MS - SANDBOX_TIMEOUT_MS) {
    await Sandbox.setTimeout(sandboxId, SANDBOX_TIMEOUT_MS, { apiKey: process.env.E2B_API_KEY }).catch(() => {});
  }
  return true;
}

export async function stopSandbox(sandboxId: string, userId: string): Promise<void> {
  if (await ownedSandbox(sandboxId, userId)) {
    await Sandbox.kill(sandboxId, { apiKey: process.env.E2B_API_KEY }).catch(() => {});
  }
}
