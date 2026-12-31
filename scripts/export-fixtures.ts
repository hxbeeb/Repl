/** Writes every sample app's download to a folder: tsx scripts/export-fixtures.ts <dir> */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildExport } from "../lib/export";
import { FIXTURES } from "../tests/fixtures";

async function main() {
  const root = process.argv[2];
  if (!root) throw new Error("Usage: tsx scripts/export-fixtures.ts <dir>");
  for (const [name, files] of Object.entries(FIXTURES)) {
    const slug = name.replace(/[^a-z]+/g, "-").replace(/-$/, "");
    const app = { files, install_commands: [], start_commands: [] };
    for (const [path, content] of Object.entries(await buildExport(app, name))) {
      const target = join(root, slug, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    console.log(slug);
  }
}
void main();
