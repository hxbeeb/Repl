/**
 * Runs one sample app per stack in real E2B sandboxes, all at once.
 *   npm run verify:stacks            every stack
 *   npm run verify:stacks -- native  only stacks whose name contains "native"
 * Needs E2B_API_KEY (read from .env). Sandboxes are removed afterwards.
 */
import "dotenv/config";
import { Deadline } from "../lib/deadline";
import { AppError, runApp, stopSandbox } from "../lib/sandbox";
import { FIXTURES } from "../tests/fixtures";

const USER = "verify-stacks";
const filter = process.argv[2] ?? "";

async function verify(name: string): Promise<boolean> {
  const started = Date.now();
  const seconds = () => `${Math.round((Date.now() - started) / 1000)}s`;
  try {
    const run = await runApp({ files: FIXTURES[name], install_commands: [], start_commands: [] }, USER, new Deadline("out of time"));
    try {
      const page = await fetch(run.frontend_url);
      if (!page.ok) throw new Error(`frontend answered ${page.status}`);
      if (run.backend_url) {
        const items = await fetch(`${run.backend_url}/api/items`, { headers: { Origin: run.frontend_url } });
        if (!items.ok) throw new Error(`backend answered ${items.status}`);
        if (!items.headers.get("access-control-allow-origin")) throw new Error("backend sent no CORS header");
      }
    } finally {
      await stopSandbox(run.sandbox_id, USER);
    }
    console.log(`ok    ${name} (${seconds()})`);
    return true;
  } catch (error) {
    console.log(`FAIL  ${name} (${seconds()}): ${error instanceof Error ? error.message : error}`);
    if (error instanceof AppError) console.log(error.logs.slice(-2500));
    return false;
  }
}

async function main() {
  const names = Object.keys(FIXTURES).filter((n) => n.includes(filter));
  const results = await Promise.all(names.map(verify));
  console.log(`${results.filter(Boolean).length}/${results.length} stacks work`);
  if (!results.length || results.includes(false)) process.exitCode = 1;
}
void main();
