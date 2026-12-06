import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
// Preview output overrides must not redirect the canonical declarations that tsc includes.
for (const args of [
  ["node_modules/next/dist/bin/next", "typegen", "--webpack"],
  ["node_modules/typescript/bin/tsc", "--noEmit"],
]) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: { ...process.env, NEXT_DIST_DIR: ".next" },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
