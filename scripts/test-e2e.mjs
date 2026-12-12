import { spawnSync } from "node:child_process";

function run(...args) {
    const result = spawnSync(process.execPath, args, { stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exitCode = 1;
}

const cli = "node_modules/@playwright/test/cli.js";
const args = process.argv.slice(2);
if (args.length) {
    // Keep direct Playwright selection available for targeted runs.
    run(cli, "test", ...args);
} else {
    // The preview cannot supply synthetic prices, receipts or consent settings.
    // Run every fixture suite on its own isolated server instead.
    const isolated = /(?:meta-contact-lead|meta-expansion|meta-pixel|plan-a-checkout|shop-privacy)\.spec\.ts/;
    run(cli, "test", "--grep-invert", isolated.source, "--workers", process.env.CI ? "1" : "3", "--reporter=list");
    run("scripts/test-shop-privacy.mjs");
    for (const mode of ["enabled", "disabled", "lead", "expansion"]) {
        run("scripts/test-shop-privacy.mjs", `--meta-pixel=${mode}`);
    }
}
