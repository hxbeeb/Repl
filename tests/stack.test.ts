import assert from "node:assert/strict";
import { test } from "node:test";
import { applyChanges, parseFileBlocks } from "../lib/codegen";
import { parseClassification } from "../lib/confirmation";
import { buildExport } from "../lib/export";
import { buildSystemPrompt } from "../lib/prompts";
import { detectLayout, normalizeApp, replaceBackendUrl, safePath } from "../lib/stack";
import { BACKEND_OPTIONS, FRONTEND_OPTIONS } from "../lib/tech-config";
import { buildZipBlob } from "../lib/zip";
import { FIXTURES } from "./fixtures";

const app = (files: Record<string, string>) => ({ files, install_commands: [], start_commands: [] });

for (const [name, files] of Object.entries(FIXTURES)) {
  test(`${name}: detected, stable and exportable`, async () => {
    const once = normalizeApp({ files });
    const { client, backend } = detectLayout(once.files);
    assert.ok(client);
    if (name.includes("react native")) assert.equal(client.tech, "react-native");
    assert.equal(Boolean(backend), !name.endsWith("only"));
    assert.deepEqual(normalizeApp(once), once, "normalising twice changes nothing");

    const out = await buildExport(app(files), name);
    assert.ok(out["README.md"]);
    for (const [path, content] of Object.entries(out)) {
      if (typeof content === "string") assert.doesNotMatch(content, /["']BACKEND_URL["']/, `${path} keeps a placeholder`);
    }
  });
}

test("every selectable stack produces a prompt with no unfilled placeholders", () => {
  for (const f of FRONTEND_OPTIONS) for (const b of BACKEND_OPTIONS)
    for (const mobileEnabled of [false, true]) for (const split of [false, true]) {
      const prompt = buildSystemPrompt({ frontend: f.id, backend: b.id, mobileEnabled, splitMode: "auto" }, split);
      assert.doesNotMatch(prompt, /<CLIENT_DIR>|undefined|port 8001/);
    }
});

test("backend URL replacement handles literals, paths and WebSockets, client files only", () => {
  const files = {
    ...FIXTURES["react + express (one folder, WebSocket)"],
    "src/a.js": "a('BACKEND_URL'); b(\"WS_BACKEND_URL\"); c('http://localhost:8000/x'); d(`ws://localhost:8000/ws`);",
    "server.js": "import express from 'express'; log('http://localhost:8000');",
  };
  const out = replaceBackendUrl(files, detectLayout(files), "HTTP", "WS");
  assert.equal(out["src/a.js"], "a(HTTP); b(WS); c((HTTP + '/x')); d((WS + `/ws`));");
  assert.equal(out["server.js"], files["server.js"]);
});

test("unsafe paths are rejected", () => {
  for (const p of ["../x", "a/../../x", "a\\..\\x", "", "/", "node_modules/x", ".git/config"]) assert.equal(safePath(p), null, p);
  assert.equal(safePath("/src//a.js"), "src/a.js");
});

test("file blocks: nothing needs escaping, and a cut-off file is dropped", () => {
  const code = 'const s = "\\n" + `${"x"}`; // "quotes"';
  const full = parseFileBlocks(`=== FILE: a.js ===\n${code}\n=== FILE: b.css ===\n\`\`\`css\nb{}\n\`\`\`\n=== DELETE: old.js ===\n=== END ===`);
  assert.deepEqual(full, { files: { "a.js": code + "\n", "b.css": "b{}\n" }, deleted: ["old.js"], complete: true });
  const cut = parseFileBlocks("=== FILE: a.js ===\n1\n=== FILE: b.js ===\nlet x");
  assert.deepEqual(cut, { files: { "a.js": "1\n" }, deleted: [], complete: false });
});

test("edits merge and delete; cut-off edits are refused", () => {
  const current = app({ "index.html": "<html></html>", "old.js": "1" });
  const next = applyChanges(current, "=== FILE: new.js ===\n2\n=== DELETE: old.js ===\n=== END ===");
  assert.deepEqual(Object.keys(next.files).sort(), ["index.html", "new.js"]);
  assert.throws(() => applyChanges(current, "=== FILE: new.js ===\n2"));
});

test("classification", () => {
  assert.deepEqual(parseClassification('```json\n{"allowed":true,"complexity":"complex"}\n```'), { allowed: true, complexity: "complex" });
  assert.equal(parseClassification('{"allowed":false}').allowed, false);
});

test("zip skips unsafe paths and keeps binary content", async () => {
  const bytes = Buffer.from(await buildZipBlob({ "a.txt": "hi", "../evil": "x", "i.png": new Uint8Array([0, 255, 7]) }).arrayBuffer());
  assert.equal(bytes.readUInt16LE(bytes.length - 12), 2);
  assert.ok(bytes.includes(Buffer.from([0, 255, 7])));
});
