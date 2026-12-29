import { execSync, spawn } from "node:child_process";

const port = process.env.PORT || "3000";
const host = "0.0.0.0";

console.log("[Utkarshh Abhinaya] Syncing database schema...");
execSync("npx prisma db push --skip-generate", { stdio: "inherit" });

console.log("[Utkarshh Abhinaya] Running clean production bootstrap (no demo accounts)...");
execSync("node prisma/seed-prod.mjs", { stdio: "inherit" });

console.log(`[Utkarshh Abhinaya] Starting server on http://${host}:${port}...`);
const child = spawn("npx", ["next", "start", "-H", host, "-p", port], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
