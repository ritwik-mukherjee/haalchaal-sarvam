import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PhoneConfig } from "./phone/desk.ts";

export const ROOT = resolve(fileURLToPath(import.meta.url), "../../../..");

export interface Config {
  apiKey: string | undefined;
  forceDemo: boolean;
  port: number;
  dbPath: string;
  phone: PhoneConfig | null;
}

/** Null until every part of the phone line is filled in. */
function phoneConfig(): PhoneConfig | null {
  const get = (name: string) => process.env[name]?.trim() ?? "";
  const [authId, authToken, from, publicUrl] = [get("VOBIZ_AUTH_ID"), get("VOBIZ_AUTH_TOKEN"), get("VOBIZ_NUMBER"), get("PHONE_PUBLIC_URL")];
  if (!authId || !authToken || !from || !publicUrl) return null;
  if (!/^https?:\/\//.test(publicUrl)) throw new Error("PHONE_PUBLIC_URL has to start with https://");
  const apiUrl = get("VOBIZ_API_URL"); // the rehearsal's own stand-in for the phone service
  return { authId, authToken, from, publicUrl, port: Number(get("PHONE_PORT") || 8790), ...(apiUrl ? { apiUrl } : {}) };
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
    phone: phoneConfig(),
  };
}
