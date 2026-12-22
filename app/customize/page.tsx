"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import {
  BACKEND_OPTIONS,
  DEFAULT_TECH_CONFIG,
  FRONTEND_OPTIONS,
  SPLIT_MODE_OPTIONS,
  formatTechSummary,
  loadTechConfig,
  saveTechConfig,
} from "@/lib/tech-config";
import type { TechConfig } from "@/lib/types";

export default function CustomizePage() {
  const [config, setConfig] = useState<TechConfig>(DEFAULT_TECH_CONFIG);
  const [loaded, setLoaded] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setConfig(loadTechConfig());
    setLoaded(true);
  }, []);

  function updateConfig(patch: Partial<TechConfig>) {
    const next = { ...config, ...patch };
    setConfig(next);
    saveTechConfig(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  }

  function handleReset() {
    setConfig({ ...DEFAULT_TECH_CONFIG });
    saveTechConfig(DEFAULT_TECH_CONFIG);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  }

  return (
    <>
      <Navbar />
      <div className="customize-page">
        <div className="customize-inner">
          <div className="customize-header">
            <div>
              <h1>Customize Stack</h1>
              <p>
                Choose the frontend and backend technologies Repl uses when generating your apps.
                Changes save automatically to your browser.
              </p>
            </div>
            <div className="customize-header-actions">
              <button type="button" className="btn btn-ghost" onClick={handleReset}>
                Reset defaults
              </button>
              <Link href="/" className="btn btn-primary btn-lg">
                Start building →
              </Link>
            </div>
          </div>

          <div className="customize-summary-bar">
            <span className="customize-summary-label">Active stack</span>
            <span className="customize-summary-value">
              {loaded ? formatTechSummary(config) : "Loading…"}
            </span>
            {savedNotice && <span className="customize-saved-pill">✓ Saved</span>}
          </div>

          {/* ── Mobile App Opt-In ── */}
          <section className="customize-section">
            <div className="customize-section-head">
              <div>
                <h2>Mobile Application (Android &amp; iOS)</h2>
                <p>
                  Opt in only when you want to generate a mobile app. Mobile apps exclusively use
                  React Native (no alternative mobile framework).
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={config.mobileEnabled}
                  onChange={(e) => updateConfig({ mobileEnabled: e.target.checked })}
                />
                <span className="toggle-track" />
                <span className="toggle-text">
                  {config.mobileEnabled ? "Enabled" : "Off"}
                </span>
              </label>
            </div>

            {config.mobileEnabled && (
              <div className="mobile-locked-card">
                <div className="mobile-locked-title">
                  <span>React Native (Expo)</span>
                  <span className="tech-badge tech-badge-locked">React Native only</span>
                </div>
                <p>
                  Targets both <strong>Android</strong> and <strong>iOS</strong> using React Native
                  components, mobile navigation, and Expo Web preview on port 3000.
                </p>
              </div>
            )}
          </section>

          {/* ── Frontend Technology ── */}
          <section className={`customize-section ${config.mobileEnabled ? "section-disabled" : ""}`}>
            <div className="customize-section-head">
              <div>
                <h2>Frontend Technology</h2>
                <p>
                  {config.mobileEnabled
                    ? "Disabled while Mobile App (React Native) mode is enabled."
                    : "Select the web frontend framework for your generated application."}
                </p>
              </div>
            </div>
            <div className="tech-grid">
              {FRONTEND_OPTIONS.map((opt) => {
                const selected = !config.mobileEnabled && config.frontend === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={config.mobileEnabled}
                    className={`tech-card ${selected ? "selected" : ""}`}
                    onClick={() => updateConfig({ frontend: opt.id })}
                  >
                    <div className="tech-card-top">
                      <span className="tech-card-title">{opt.label}</span>
                      {opt.badge && <span className="tech-badge">{opt.badge}</span>}
                    </div>
                    <p className="tech-card-desc">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Backend Technology ── */}
          <section className="customize-section">
            <div className="customize-section-head">
              <div>
                <h2>Backend Technology</h2>
                <p>Select the API server framework, or choose frontend-only with no backend.</p>
              </div>
            </div>
            <div className="tech-grid">
              {BACKEND_OPTIONS.map((opt) => {
                const selected = config.backend === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`tech-card ${selected ? "selected" : ""}`}
                    onClick={() => updateConfig({ backend: opt.id })}
                  >
                    <div className="tech-card-top">
                      <span className="tech-card-title">{opt.label}</span>
                      {opt.badge && <span className="tech-badge">{opt.badge}</span>}
                    </div>
                    <p className="tech-card-desc">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Architecture (Split Frontend / Backend) ── */}
          <section className={`customize-section ${config.backend === "none" ? "section-disabled" : ""}`}>
            <div className="customize-section-head">
              <div>
                <h2>Frontend &amp; Backend Separation</h2>
                <p>
                  {config.backend === "none"
                    ? "Not applicable when No Backend is selected."
                    : "By default, Repl only splits frontend/ (or mobile/) and backend/ into separate folders when you ask for a big, complicated app."}
                </p>
              </div>
            </div>
            <div className="tech-grid tech-grid-3">
              {SPLIT_MODE_OPTIONS.map((opt) => {
                const selected = config.backend !== "none" && config.splitMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={config.backend === "none"}
                    className={`tech-card ${selected ? "selected" : ""}`}
                    onClick={() => updateConfig({ splitMode: opt.id })}
                  >
                    <div className="tech-card-top">
                      <span className="tech-card-title">{opt.label}</span>
                      {opt.badge && <span className="tech-badge">{opt.badge}</span>}
                    </div>
                    <p className="tech-card-desc">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
