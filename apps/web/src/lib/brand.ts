export const BRAND = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "SentraGuard",
  company: "Raandit Enterprise",
  location: "Juba, South Sudan",
  developerName: "Jok Mayen",
  developerRegNo: "VU-MCB-2503-0950-EVE",
  tagline:
    "Adaptive, explainable email security that stops fraud before it reaches your inbox.",
} as const;

const API_PORT = process.env.NEXT_PUBLIC_API_PORT || "8020";

/**
 * Resolve API base URL for localhost, LAN phones, and optional env override.
 * - Explicit NEXT_PUBLIC_API_URL wins when set (and not a relative empty string)
 * - In browser: same hostname as the page + API port (works for Wi‑Fi / ethernet)
 */
export function getApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    // If env points at a different host that matches current host, use it; else derive from page host
    if (configured) {
      try {
        const u = new URL(configured);
        if (u.hostname === host || u.hostname === "localhost" || u.hostname === "127.0.0.1") {
          // Prefer page host so phones don't get stuck on localhost baked into env
          if (host !== "localhost" && host !== "127.0.0.1") {
            return `${u.protocol}//${host}:${u.port || API_PORT}`;
          }
          return configured;
        }
      } catch {
        /* fall through */
      }
    }
    const proto = window.location.protocol === "https:" ? "https" : "http";
    return `${proto}://${host}:${API_PORT}`;
  }
  return configured || `http://localhost:${API_PORT}`;
}

export function getWsUrl(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    return `${proto}://${host}:${API_PORT}`;
  }
  return process.env.NEXT_PUBLIC_WS_URL || `ws://localhost:${API_PORT}`;
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8020";
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8020";
