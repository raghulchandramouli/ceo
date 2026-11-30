import "./instrument.ts";
import { loadConfig } from "./config.ts";
import { startCos } from "./start.ts";
import { stopWithBackstop } from "./wiring.ts";
import { logEventLoopLag } from "./util/event-loop-lag.ts";
import { shutdownOnUncaught } from "./util/process-guard.ts";

const config = loadConfig();
const cos = await startCos(config, { env: process.env });
logEventLoopLag();

let shuttingDown = false;
function shutdown(signal: string, fatal = false): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[cos] ${signal} received, shutting down`);
  stopWithBackstop(cos, config.shutdownDrainMs, "cos", fatal);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
shutdownOnUncaught("cos", shutdown);
