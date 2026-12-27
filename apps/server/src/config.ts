import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exotel, vobiz } from "./phone/carrier.ts";
import type { PhoneConfig } from "./phone/desk.ts";

export const ROOT = resolve(fileURLToPath(import.meta.url), "../../../..");

export interface Config {
  apiKey: string | undefined;
  forceDemo: boolean;
  port: number;
  dbPath: string;
  phone: PhoneConfig | null;
}

/** Null until every part of one phone line is filled in. Exotel, which has a free trial, comes first. */
function phoneConfig(): PhoneConfig | null {
  const get = (name: string) => process.env[name]?.trim() ?? "";
  const publicUrl = get("PHONE_PUBLIC_URL"), apiUrl = get("PHONE_API_URL") || undefined; // the rehearsal's own stand-in for the phone service
  const [sid, key, token, exotelNumber] = [get("EXOTEL_SID"), get("EXOTEL_API_KEY"), get("EXOTEL_API_TOKEN"), get("EXOTEL_NUMBER")];
  const [authId, authToken, vobizNumber] = [get("VOBIZ_AUTH_ID"), get("VOBIZ_AUTH_TOKEN"), get("VOBIZ_NUMBER")];
  const carrier = sid && key && token && exotelNumber ? exotel({ sid, key, token, from: exotelNumber, apiUrl: apiUrl ?? (get("EXOTEL_REGION").toLowerCase() === "mumbai" ? "https://api.in.exotel.com" : undefined) })
    : authId && authToken && vobizNumber ? vobiz({ authId, authToken, from: vobizNumber, apiUrl }) : null;
  if (!carrier || !publicUrl) return null;
  if (!/^https?:\/\//.test(publicUrl)) throw new Error("PHONE_PUBLIC_URL has to start with https://");
  return { carrier, publicUrl, port: Number(get("PHONE_PORT") || 8790) };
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
