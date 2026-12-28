import { createAdmin } from "./accounts.ts";

const email = prompt("Admin email:") ?? "";
process.stdout.write("Password (at least 8 characters, hidden): ");
const hide = process.stdin.isTTY ? Bun.spawnSync(["stty", "-echo"], { stdin: "inherit" }) : null;
const password = prompt("") ?? "";
if (hide) Bun.spawnSync(["stty", "echo"], { stdin: "inherit" });
try {
  await createAdmin(email, password);
  console.log("\nAdmin created. Log in at /login.");
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
