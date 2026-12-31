"use client";

import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { ProjectCover } from "@/components/ProjectCover";

type ProjectSummary = {
  id: string;
  name: string;
  prompt: string;
  createdAt: string;
  updatedAt: string;
};

export default function ProjectsPage() {
  const { data: session, status } = useSession();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/projects")
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setProjects)
      .catch(() => setError("Your projects could not be loaded. Refresh to try again."))
      .finally(() => setLoading(false));
  }, [status]);

  async function handleDelete() {
    if (!confirmId) return;
    setDeleting(confirmId);
    setConfirmId(null);
    try {
      const res = await fetch(`/api/projects/${confirmId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setProjects((p) => p.filter((x) => x.id !== confirmId));
      setError("");
    } catch {
      setError("The project could not be deleted. Try again.");
    } finally {
      setDeleting(null);
    }
  }

  const confirming = projects.find((p) => p.id === confirmId);

  useEffect(() => {
    if (!confirmId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setConfirmId(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmId]);

  if (status !== "loading" && !session) {
    return (
      <>
        <Navbar />
        <main className="page empty">
          <h1>Your projects live here</h1>
          <p>Sign in to see the apps you&apos;ve made and keep working on them.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => signIn("google")}>Sign in with Google</button>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="page">
        <div className="page-head">
          <h1>Your projects</h1>
          <Link href="/" className="btn btn-primary btn-lg">New project</Link>
        </div>

        {error && <p className="notice notice-bad" role="alert">{error}</p>}

        {status === "loading" || loading ? (
          <p className="quiet" role="status">Loading your projects…</p>
        ) : projects.length === 0 ? (error ? null :
          <div className="empty">
            <h2>Nothing here yet</h2>
            <p>Apps you build are saved here automatically.</p>
          </div>
        ) : (
          <ul className="projects">
            {projects.map((p) => (
              <li key={p.id} className="project">
                <Link href={`/?project=${p.id}`} className="project-open">
                  <ProjectCover id={p.id} name={p.name} />
                  <span className="project-name">{p.name}</span>
                  <span className="project-prompt">{p.prompt}</span>
                </Link>
                <div className="project-foot">
                  <time dateTime={p.updatedAt}>
                    {new Date(p.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                  </time>
                  <button type="button" className="btn btn-quiet" disabled={deleting === p.id}
                    aria-label={`Delete ${p.name}`} onClick={() => setConfirmId(p.id)}>
                    {deleting === p.id ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {confirming && (
        <div className="modal-backdrop" onClick={() => setConfirmId(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="delete-title">Delete “{confirming.name}”?</h2>
            <p>The app and its code will be gone for good.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-soft" autoFocus onClick={() => setConfirmId(null)}>Keep it</button>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>Delete project</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
