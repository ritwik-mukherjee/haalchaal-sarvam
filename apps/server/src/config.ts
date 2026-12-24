import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(fileURLToPath(import.meta.url), "../../../..");

export interface Config {
  apiKey: string | undefined;
  forceDemo: boolean;
  port: number;
  dbPath: string;
}

export function loadConfig(): Config {
  const envFile = resolve(ROOT, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const port = Number(process.env.PORT || 8788);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PORT is not a valid port: ${process.env.PORT}`);
  return {
    apiKey: process.env.SARVAM_API_KEY?.trim() || undefined,
    forceDemo: process.env.SARVAM_DEMO_MODE?.trim().toLowerCase() === "true",
    port,
    dbPath: resolve(ROOT, process.env.HAALCHAAL_DB || "./data/haalchaal.db"),
  };
}
