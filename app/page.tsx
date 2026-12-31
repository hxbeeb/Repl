"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import hljs from "highlight.js";
import { ExampleGrid, type Example } from "@/components/Examples";
import { Navbar } from "@/components/Navbar";
import { ProjectCover } from "@/components/ProjectCover";
import { DEFAULT_TECH_CONFIG, formatTechSummary, loadTechConfig, saveTechConfig } from "@/lib/tech-config";
import { normalizeApp } from "@/lib/stack";
import { buildExport } from "@/lib/export";
import { downloadFilesAsZip } from "@/lib/zip";
import type { GeneratedApp, ProgressState, RunResult, TechConfig } from "@/lib/types";

/* ── helpers ──────────────────────────────────────────── */

async function readBody(res: Response): Promise<Record<string, unknown>> {
  // Proxies answer timeouts and crashes with HTML, not JSON.
  return res.json().catch(() => ({ error: `The server did not answer properly (${res.status}). Try again.` }));
}

async function sendJson<T>(url: string, body: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await readBody(res);
  if (!res.ok || data.error) throw new Error(String(data.error ?? "Request failed."));
  return data as T;
}

type RunResponse =
  | { ok: true; data: RunResult }
  | { ok: false; error: string; logs?: string; fixable?: boolean };

async function postRun(body: unknown): Promise<RunResponse> {
  const res = await fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await readBody(res);
  if (res.ok && !data.error) return { ok: true, data: data as RunResult };
  return {
    ok: false,
    error: String(data.error ?? "Run failed."),
    logs: typeof data.logs === "string" ? data.logs : undefined,
    fixable: data.fixable === true,
  };
}

function langFor(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    py: "python", html: "html", css: "css",
    js: "javascript", jsx: "javascript",
    ts: "typescript", tsx: "typescript",
    json: "json", txt: "plaintext", mjs: "javascript", vue: "xml", svelte: "xml", md: "markdown",
  };
  return map[ext ?? ""] ?? "plaintext";
}

const STAGES: { key: ProgressState; label: string }[] = [
  { key: "generating", label: "Writing the code" },
  { key: "starting", label: "Building and starting it" },
  { key: "ready", label: "Ready to try" },
];

const MAX_FIX_ATTEMPTS = 3;
const DRAFT_KEY = "repl-draft-prompt";

/** The saved project a screen belongs to. Replaced, never reused, when the project changes. */
type Doc = { id: string | null; saved?: { app: GeneratedApp; name: string; sandboxId: string | null } };

type Model = "flash" | "pro";

type Message = { from: "you" | "repl"; text: string };

type View = "chat" | "preview" | "code";

type RecentProject = { id: string; name: string };

function ModelSwitch({ model, onChange }: { model: Model; onChange: (m: Model) => void }) {
  return (
    <div className="switch" role="group" aria-label="AI model">
      <button type="button" aria-pressed={model === "flash"} title="Quicker answers" onClick={() => onChange("flash")}>Flash</button>
      <button type="button" aria-pressed={model === "pro"} title="Slower, for harder apps" onClick={() => onChange("pro")}>Pro</button>
    </div>
  );
}

/* ── inner component (needs Suspense for useSearchParams) */

function BuilderInner() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [prompt, setPrompt] = useState("");
  const [progress, setProgress] = useState<ProgressState>("idle");
  const [generated, setGenerated] = useState<GeneratedApp | null>(null);
  const [run, setRun] = useState<RunResult | null>(null);
  const [error, setError] = useState("");
  const [projectName, setProjectName] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [activeFile, setActiveFile] = useState("");
  const [instruction, setInstruction] = useState("");
  const [improving, setImproving] = useState(false);
  const [model, setModel] = useState<Model>("flash");
  const [techConfig, setTechConfig] = useState<TechConfig>(DEFAULT_TECH_CONFIG);
  const [messages, setMessages] = useState<Message[]>([]);
  const [view, setView] = useState<View>("chat");
  const [recent, setRecent] = useState<RecentProject[]>([]);
  const [previewError, setPreviewError] = useState("");
  const [loadingProject, setLoadingProject] = useState(Boolean(searchParams.get("project")));

  const docRef = useRef<Doc>({ id: null });
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingSave = useRef<(() => void) | null>(null);
  /** Bumped to abandon whatever build is in flight; its late results are ignored. */
  const jobRef = useRef(0);
  const sandboxRef = useRef<string | null>(null);
  /** Sandbox whose app was last photographed for the project card. */
  const photographed = useRef<string | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setTechConfig(loadTechConfig());
    // Signing in leaves the page, so the prompt is kept across the redirect.
    const draft = window.sessionStorage.getItem(DRAFT_KEY);
    if (draft && !searchParams.get("project")) setPrompt(draft);
    window.sessionStorage.removeItem(DRAFT_KEY);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isBusy = useMemo(
    () => ["generating", "starting", "fixing"].includes(progress),
    [progress]
  );
  /** The builder opens as soon as a build starts, before there are any files. */
  const inBuilder = !!generated || progress === "generating";
  const say = (from: Message["from"], text: string) => setMessages((m) => [...m, { from, text }]);
  const filenames = useMemo(
    () => Object.keys(generated?.files ?? {}).sort(),
    [generated]
  );
  const currentFile = filenames.includes(activeFile) ? activeFile : (filenames[0] ?? "");
  const code = generated?.files[currentFile] ?? "";
  const highlighted = useMemo(
    () => currentFile
      ? hljs.highlight(code, { language: langFor(currentFile), ignoreIllegals: true }).value
      : "",
    [currentFile, code]
  );


  function showRun(result: RunResult | null) {
    sandboxRef.current = result?.sandbox_id ?? null;
    setPreviewError("");
    setRun(result);
  }

  /* open ?project=<id> */
  const requestedId = searchParams.get("project");
  useEffect(() => {
    if (!requestedId || docRef.current.id === requestedId || authStatus === "loading") return;
    if (authStatus === "unauthenticated") {
      setLoadingProject(false);
      setError("Sign in to open this project.");
      return;
    }
    const job = ++jobRef.current;
    const stale = () => jobRef.current !== job;
    setLoadingProject(true);

    (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(requestedId)}`);
        const proj = await readBody(res);
        if (!res.ok) throw new Error(String(proj.error ?? "Could not open the project."));
        if (stale()) return;

        const app = normalizeApp({ files: proj.files as Record<string, string> });
        const sandboxId = typeof proj.sandboxId === "string" ? proj.sandboxId : null;
        const frontendUrl = typeof proj.frontendUrl === "string" ? proj.frontendUrl : null;
        const name = String(proj.name ?? "");
        docRef.current = { id: requestedId, saved: { app, name, sandboxId } };
        setGenerated(app);
        setPrompt(String(proj.prompt ?? ""));
        setProjectName(name);
        setMessages([{ from: "you", text: String(proj.prompt ?? "") }, { from: "repl", text: `Welcome back. Your app has ${Object.keys(app.files).length} files.` }]);
        setError("");
        setProgress("idle");
        showRun(null);
        setLoadingProject(false);

        if (sandboxId && frontendUrl) {
          const { alive } = await fetch(`/api/sandbox-alive?id=${encodeURIComponent(sandboxId)}`)
            .then((r) => r.json()).catch(() => ({ alive: false }));
          if (!alive || stale()) return;
          showRun({
            frontend_url: frontendUrl,
            backend_url: app.meta?.backend === "none" ? "" : frontendUrl.replace("//3000-", "//8000-"),
            sandbox_id: sandboxId,
            backend_ready: true,
          });
          setProgress("ready");
        }
      } catch (e) {
        if (stale()) return;
        setLoadingProject(false);
        setError(e instanceof Error ? e.message : "Could not open the project.");
      }
    })();
  }, [requestedId, authStatus]);

  /* auto-save, 1.5s after any change */
  const userId = session?.user.id;
  useEffect(() => {
    if (!generated || !userId) return;
    const doc = docRef.current;
    const sandboxId = run?.sandbox_id ?? null;
    const name = projectName.trim() || prompt.trim().slice(0, 60) || "Untitled";
    if (doc.saved?.app === generated && doc.saved.name === name && (!run || doc.saved.sandboxId === sandboxId)) return;

    const save = () => {
      pendingSave.current = null;
      // Queued, so the first save has returned its id before the next one starts.
      saveQueue.current = saveQueue.current.then(async () => {
        const current = () => docRef.current === doc;
        if (current()) setSaveStatus("saving");
        const body = {
          name,
          prompt: prompt.trim() || name,
          files: generated.files,
          installCommands: generated.install_commands,
          startCommands: generated.start_commands,
          sandboxId,
          frontendUrl: run?.frontend_url ?? null,
        };
        try {
          if (doc.id) await sendJson(`/api/projects/${doc.id}`, body, "PATCH");
          else {
            doc.id = (await sendJson<{ id: string }>("/api/projects", body)).id;
            // Reloading the page now reopens this project.
            if (current()) window.history.replaceState(null, "", `/?project=${doc.id}`);
          }
          doc.saved = { app: generated, name, sandboxId };
          if (current()) setSaveStatus("saved");
          if (sandboxId && photographed.current !== sandboxId) {
            photographed.current = sandboxId;
            // Not awaited: it is slow, and a card without a picture still works.
            void sendJson(`/api/projects/${doc.id}/image`, { sandboxId }).catch(() => {
              if (photographed.current === sandboxId) photographed.current = null; // try again on the next save
            });
          }
        } catch {
          if (current()) setSaveStatus("failed");
        }
      });
    };
    pendingSave.current = save;
    const timer = setTimeout(save, 1500);
    return () => clearTimeout(timer);
  // The prompt only names the project, and typing in it must not trigger saves.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generated, run, projectName, userId]);

  /* recent projects on the home page */
  useEffect(() => {
    if (!userId || inBuilder) return;
    let ignore = false;
    fetch("/api/projects")
      .then((res) => (res.ok ? res.json() : []))
      .then((list: RecentProject[]) => { if (!ignore) setRecent(list.slice(0, 4)); })
      .catch(() => {}); // the Projects page reports loading problems
    return () => { ignore = true; };
  }, [userId, inBuilder]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, progress, error, previewError]);

  /* keep the preview running while the tab is visible, and notice when it stops */
  const liveSandbox = run?.sandbox_id;
  useEffect(() => {
    if (!liveSandbox) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/sandbox-alive?id=${encodeURIComponent(liveSandbox)}`).catch(() => null);
      if (!res?.ok) return; // a network blip is not a stopped sandbox
      const { alive } = await res.json().catch(() => ({ alive: true }));
      if (alive || sandboxRef.current !== liveSandbox) return;
      showRun(null);
      setProgress("idle");
    }, 60_000);
    return () => clearInterval(timer);
  }, [liveSandbox]);

  /* crashes inside the previewed app, reported by the preview server's script */
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return;
      if (e.data?.type !== "repl-preview-error" || typeof e.data.message !== "string") return;
      const message = e.data.message.slice(0, 2000);
      setPreviewError((first) => first || message);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  /** Leaves the current project, writing any edit that has not been saved yet. */
  function leaveProject() {
    pendingSave.current?.();
    pendingSave.current = null;
    docRef.current = { id: null };
    setGenerated(null);
    showRun(null);
    setError("");
    setMessages([]);
    setView("chat");
    setProjectName("");
    setInstruction("");
    setImproving(false);
    setSaveStatus("idle");
    return ++jobRef.current;
  }

  function handleNew() {
    leaveProject();
    setPrompt("");
    setProgress("idle");
    setLoadingProject(false);
    router.push("/");
  }

  async function fixApp(app: GeneratedApp, problem: string, logs?: string) {
    return sendJson<GeneratedApp>("/api/fix", { current: app, error: problem, logs, model });
  }

  async function launchSandbox(app: GeneratedApp, job: number) {
    const stale = () => jobRef.current !== job;
    const previous = sandboxRef.current;
    setError("");
    showRun(null);
    let current = app;

    for (let attempt = 0; ; attempt++) {
      setProgress("starting");
      const res = await postRun({ ...current, previous_sandbox_id: attempt === 0 ? previous : null });
      if (stale()) return;
      if (res.ok) {
        showRun(res.data);
        setProgress("ready");
        say("repl", "Your app is running. Try it out, then tell me what to change.");
        return;
      }
      if (!res.fixable || attempt >= MAX_FIX_ATTEMPTS) {
        const detail = res.logs ? `\n\n${res.logs.slice(-1200)}` : "";
        throw new Error(attempt > 0 ? `Still failing after ${attempt} automatic fixes: ${res.error}${detail}` : res.error + detail);
      }
      setProgress("fixing");
      say("repl", `Something went wrong: ${res.error} I'm fixing it (try ${attempt + 1} of ${MAX_FIX_ATTEMPTS}).`);
      current = await fixApp(current, res.error, res.logs);
      if (stale()) return;
      setGenerated(current);
    }
  }

  /** Runs one build step by step, dropping its outcome if the user has moved on. */
  async function runJob(job: number, work: () => Promise<void>) {
    try {
      await work();
    } catch (e) {
      if (jobRef.current !== job) return;
      setProgress("error");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  async function handleBuild(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || isBusy || authStatus === "loading") return;
    if (!session) {
      window.sessionStorage.setItem(DRAFT_KEY, prompt);
      void signIn("google");
      return;
    }
    const job = leaveProject();
    setProgress("generating");
    say("you", prompt.trim());
    await runJob(job, async () => {
      const app = await sendJson<GeneratedApp>("/api/generate", { prompt, model, techConfig });
      if (jobRef.current !== job) return;
      setGenerated(app);
      setActiveFile("");
      say("repl", `I wrote ${Object.keys(app.files).length} files. Now I'm building your app.`);
      await launchSandbox(app, job);
    });
  }

  async function handleRestart() {
    if (!generated || isBusy) return;
    const job = ++jobRef.current;
    await runJob(job, () => launchSandbox(generated, job));
  }

  async function handleImprove(e: FormEvent) {
    e.preventDefault();
    if (!instruction.trim() || !generated || improving || isBusy) return;
    const job = ++jobRef.current;
    const before = progress;
    const wanted = instruction.trim();
    say("you", wanted);
    setInstruction("");
    setImproving(true);
    setError("");
    try {
      const improved = await sendJson<GeneratedApp>("/api/improve", {
        instruction: wanted, current: generated, model,
      });
      if (jobRef.current !== job) return;
      setImproving(false);
      setGenerated(improved);
      say("repl", "I made the change. Rebuilding your app now.");
      await runJob(job, () => launchSandbox(improved, job));
    } catch (err) {
      if (jobRef.current !== job) return;
      // The running preview is untouched, so keep showing it.
      setProgress(before);
      setImproving(false);
      setInstruction(wanted);
      setError(err instanceof Error ? err.message : "Could not change the app.");
    }
  }

  async function handleFixPreview() {
    if (!generated || !previewError || isBusy) return;
    const job = ++jobRef.current;
    const problem = previewError;
    setPreviewError("");
    say("repl", "Looking into that crash.");
    setProgress("fixing");
    await runJob(job, async () => {
      const fixed = await fixApp(generated, "The app crashes in the browser.", problem);
      if (jobRef.current !== job) return;
      setGenerated(fixed);
      await launchSandbox(fixed, job);
    });
  }

  async function handleDownload() {
    if (!generated) return;
    try {
      const name = projectName.trim() || prompt.trim().slice(0, 40) || "My app";
      downloadFilesAsZip(await buildExport(generated, name), name);
    } catch {
      setError("Could not prepare the download.");
    }
  }

  function pickExample(example: Example) {
    setPrompt(example.prompt);
    setMobile(example.mobile);
    promptRef.current?.focus();
  }

  function setMobile(mobileEnabled: boolean) {
    const next = { ...techConfig, mobileEnabled };
    setTechConfig(next);
    saveTechConfig(next);
  }

  const hasError = Boolean(error);

  if (loadingProject) {
    return (
      <>
        <Navbar onHome={handleNew} />
        <main className="page"><p className="quiet" role="status">Opening your project…</p></main>
      </>
    );
  }

  /* ── Home ──────────────────────────────────────────── */
  if (!inBuilder) {
    return (
      <>
        <Navbar onHome={handleNew} />
        <main className="home">
          <h1>What shall we make?</h1>
          <p className="home-lead">Describe an app in your own words. Repl writes it, runs it and lets you keep changing it.</p>

          <form className="composer" onSubmit={handleBuild}>
            <textarea
              ref={promptRef}
              className="composer-input"
              aria-label="Describe your app"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A shared shopping list my family can edit together"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void handleBuild(e);
              }}
            />
            <div className="composer-bar">
              <div className="switch" role="group" aria-label="Kind of app">
                <button type="button" aria-pressed={!techConfig.mobileEnabled} onClick={() => setMobile(false)}>Website</button>
                <button type="button" aria-pressed={techConfig.mobileEnabled} onClick={() => setMobile(true)}>Mobile app</button>
              </div>
              <ModelSwitch model={model} onChange={setModel} />
              <button type="submit" className="btn btn-primary btn-lg composer-go" disabled={!prompt.trim()}>
                {session ? "Build it" : "Sign in to build"}
              </button>
            </div>
          </form>
          <p className="home-stack">
            Built with {formatTechSummary(techConfig)}. <Link href="/customize">Change</Link>
          </p>
          {hasError && <p className="notice notice-bad" role="alert">{error}</p>}

          {session && recent.length > 0 && (
            <section className="home-section">
              <div className="section-head">
                <h2>Pick up where you left off</h2>
                <Link href="/projects">All projects</Link>
              </div>
              <ul className="recent">
                {recent.map((p) => (
                  <li key={p.id}>
                    <Link href={`/?project=${p.id}`} className="recent-item">
                      <ProjectCover id={p.id} name={p.name} />
                      <span>{p.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="home-section">
            <div className="section-head"><h2>Or start from an idea</h2></div>
            <ExampleGrid onPick={pickExample} />
          </section>
        </main>
      </>
    );
  }

  /* ── Builder ───────────────────────────────────────── */
  const saveText = { idle: "", saving: "Saving…", saved: "Saved", failed: "Not saved" }[saveStatus];
  const stage = STAGES.findIndex((s) => s.key === (progress === "fixing" ? "starting" : progress));
  const tab = (key: View, label: string) => (
    <button type="button" className={`tab tab-${key}`} aria-pressed={view === key || (key === "preview" && view === "chat")}
      data-phone-active={view === key} onClick={() => setView(key)}>{label}</button>
  );

  return (
    <>
      <Navbar onHome={handleNew}>
        <div className="nav-project">
          <input
            value={projectName}
            aria-label="Project name"
            onChange={(e) => { setProjectName(e.target.value); setSaveStatus("idle"); }}
            placeholder="Untitled project"
            spellCheck={false}
          />
          <span className={`nav-save ${saveStatus === "failed" ? "nav-save-bad" : ""}`} role="status">{saveText}</span>
        </div>
      </Navbar>

      <main className="builder" data-view={view}>
        <div className="builder-tabs">
          {tab("chat", "Chat")}
          {tab("preview", "Preview")}
          {tab("code", "Code")}
          <div className="builder-actions">
            {run && <a className="btn btn-quiet" href={run.frontend_url} target="_blank" rel="noreferrer">Open in new tab</a>}
            {generated && (
              <button type="button" className="btn btn-soft" onClick={handleDownload}
                title="Download the code with Docker files and deploy instructions">Download</button>
            )}
          </div>
        </div>

        <section className="chat" aria-label="Chat">
          <div className="chat-log" aria-live="polite">
            {messages.map((m, i) => <p key={i} className={`bubble bubble-${m.from}`}>{m.text}</p>)}
            {(isBusy || improving) && (
              <p className="bubble bubble-repl bubble-busy">
                <span className="dots" aria-hidden="true"><i /><i /><i /></span>
                {improving ? "Making that change" : progress === "fixing" ? "Fixing it" : STAGES[stage]?.label}
              </p>
            )}
            {previewError && !isBusy && (
              <div className="bubble bubble-bad">
                <p>Your app crashed: {previewError.split("\n")[0]}</p>
                <button type="button" className="btn btn-primary" onClick={handleFixPreview}>Fix with AI</button>
              </div>
            )}
            {hasError && <p className="bubble bubble-bad" role="alert">{error}</p>}
            <div ref={chatEndRef} />
          </div>

          <form className="composer chat-composer" onSubmit={handleImprove}>
            <textarea
              className="composer-input"
              aria-label="Describe a change"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder={isBusy || improving ? "You can ask for changes once it's running" : "Make the header green, add a search box…"}
              disabled={isBusy || improving}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void handleImprove(e);
                }
              }}
            />
            <div className="composer-bar">
              <ModelSwitch model={model} onChange={setModel} />
              <button type="submit" className="btn btn-primary composer-go" disabled={improving || isBusy || !instruction.trim()}>
                Change it
              </button>
            </div>
          </form>
          {generated?.meta?.model && <p className="chat-model">Last written by {generated.meta.model}</p>}
        </section>

        <section className="stagearea preview" aria-label="Preview">
          {run ? (
            <iframe
              ref={frameRef}
              key={run.frontend_url}
              className={generated?.meta?.mobile ? "frame frame-phone" : "frame"}
              allow="clipboard-write; geolocation; microphone; camera"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
              src={run.frontend_url}
              title="Preview of your app"
            />
          ) : isBusy ? (
            <div className="waiting">
              <div className="blocks" aria-hidden="true"><i /><i /><i /><i /></div>
              <ol className="stages">
                {STAGES.map((s, i) => (
                  <li key={s.key} data-state={i < stage ? "done" : i === stage ? "now" : "next"}>{s.label}</li>
                ))}
              </ol>
              <p className="quiet">This usually takes a few minutes. Keep this tab open.</p>
            </div>
          ) : (
            <div className="waiting">
              <h2>{progress === "error" ? "This version didn't start" : "Your app is asleep"}</h2>
              <p className="quiet">
                {progress === "error" ? "See the chat for what went wrong. You can try again or ask for a change." : "Previews stop when nobody is using them. Your code is safe."}
              </p>
              <button type="button" className="btn btn-primary btn-lg" onClick={handleRestart}>
                {progress === "error" ? "Try again" : "Start preview"}
              </button>
            </div>
          )}
        </section>

        <section className="stagearea code" aria-label="Code">
          {currentFile ? (
            <>
              <ul className="files">
                {filenames.map((name) => {
                  const cut = name.lastIndexOf("/") + 1;
                  return (
                    <li key={name}>
                      <button type="button" aria-current={name === currentFile} title={name} onClick={() => setActiveFile(name)}>
                        {name.slice(cut)}{cut > 0 && <small>{name.slice(0, cut - 1)}</small>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <pre className="source" tabIndex={0}><code dangerouslySetInnerHTML={{ __html: highlighted }} /></pre>
            </>
          ) : <p className="files-empty">Files show up here once they are written.</p>}
        </section>
      </main>
    </>
  );
}

export default function BuilderPage() {
  return (
    <Suspense>
      <BuilderInner />
    </Suspense>
  );
}
