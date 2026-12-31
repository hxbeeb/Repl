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
  type TechOption,
} from "@/lib/tech-config";
import type { TechConfig } from "@/lib/types";

const PLATFORMS: TechOption<"web" | "mobile">[] = [
  { id: "web", label: "Website", description: "Opens in any browser, on a phone or a computer." },
  { id: "mobile", label: "Mobile app", description: "For Android and iPhone, built with React Native and Expo." },
];

function Choices<T extends string>({ title, hint, options, value, onChange }: {
  title: string; hint?: string; options: TechOption<T>[]; value: T; onChange: (id: T) => void;
}) {
  return (
    <fieldset className="choices">
      <legend>{title}</legend>
      {hint && <p>{hint}</p>}
      <div className="choices-grid">
        {options.map((o) => (
          <label key={o.id} className="choice">
            <input type="radio" name={title} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className="choice-name">{o.label}</span>
            <span className="choice-text">{o.description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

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
      <main className="page page-narrow">
        <h1>Choose how your apps are built</h1>
        <p className="page-lead">Not sure? The defaults work well. Your choices apply to new apps and are saved in this browser.</p>

        <Choices
          title="What are you making?"
          options={PLATFORMS}
          value={config.mobileEnabled ? "mobile" : "web"}
          onChange={(id) => updateConfig({ mobileEnabled: id === "mobile" })}
        />
        {!config.mobileEnabled && (
          <Choices title="Frontend" hint="What people see and click." options={FRONTEND_OPTIONS}
            value={config.frontend} onChange={(frontend) => updateConfig({ frontend })} />
        )}
        <Choices title="Backend" hint="The server that stores and sends data." options={BACKEND_OPTIONS}
          value={config.backend} onChange={(backend) => updateConfig({ backend })} />
        {!config.mobileEnabled && config.backend !== "none" && (
          <Choices title="Folders" hint="How the code is organised when you download it." options={SPLIT_MODE_OPTIONS}
            value={config.splitMode} onChange={(splitMode) => updateConfig({ splitMode })} />
        )}
      </main>

      <div className="choice-bar">
        <p role="status">
          <strong>{loaded ? formatTechSummary(config) : "Loading…"}</strong>
          {savedNotice && <span className="choice-saved">Saved</span>}
        </p>
        <button type="button" className="btn btn-quiet" onClick={handleReset}>Reset</button>
        <Link href="/" className="btn btn-primary">Start building</Link>
      </div>
    </>
  );
}
