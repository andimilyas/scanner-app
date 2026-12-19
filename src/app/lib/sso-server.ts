import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE = "scanner_session";
export const PKCE_COOKIE = "scanner_pkce";
export const SESSION_MAX_AGE = 8 * 60 * 60;

export type ScannerSession = {
  id: string;
  no_absen: string;
  name: string;
  exp: number;
};

const isLoopbackHost = (host: string) =>
  ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host.toLowerCase());

/** Origin publik sesuai yang diketik pengguna (Host / X-Forwarded-* di balik reverse proxy). */
export function publicOrigin(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

/**
 * URL SSO untuk browser. Bila `SSO_BASE_URL` masih loopback (dev) tetapi aplikasi
 * diakses lewat host LAN, host SSO mengikuti host permintaan agar bisa dibuka perangkat lain.
 */
export function ssoBaseUrl(req: Request): string {
  const raw = (process.env.SSO_BASE_URL ?? "").replace(/\/$/, "");
  if (!raw) return "";
  try {
    const sso = new URL(raw);
    const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(":")[0];
    if (host && isLoopbackHost(sso.hostname) && !isLoopbackHost(host)) {
      sso.hostname = host;
      return sso.toString().replace(/\/$/, "");
    }
  } catch {
    // biarkan nilai konfigurasi apa adanya
  }
  return raw;
}

/** URL SSO untuk panggilan server-ke-server (token & profil). */
export function ssoInternalUrl(): string {
  return (process.env.SSO_INTERNAL_URL || process.env.SSO_BASE_URL || "").replace(/\/$/, "");
}

export function cookieFlags(maxAgeSeconds: number, path = "/"): string {
  const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

function sessionSecret(): string {
  return process.env.SESSION_SECRET ?? "";
}

export function signSession(session: Omit<ScannerSession, "exp">): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("SESSION_SECRET belum dikonfigurasi");
  const payload: ScannerSession = {
    ...session,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readSessionValue(raw: string | undefined): ScannerSession | null {
  const secret = sessionSecret();
  if (!raw || !secret) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ScannerSession;
    if (!data?.no_absen || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export function readSession(req: NextRequest): ScannerSession | null {
  return readSessionValue(req.cookies.get(SESSION_COOKIE)?.value);
}

export async function exchangeSsoCode(
  code: string,
  codeVerifier: string,
  redirectUri: string
): Promise<string> {
  const base = ssoInternalUrl();
  const clientId = process.env.SSO_CLIENT_ID ?? "";
  const clientSecret = process.env.SSO_CLIENT_SECRET ?? "";
  if (!base || !clientId || !clientSecret) {
    throw new Error("sso_not_configured");
  }

  const res = await fetch(`${base}/oauth/token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
    cache: "no-store",
  });
  const raw = await res.text();
  type TokenResponse = {
    access_token?: string;
    error?: string;
    error_description?: string;
    message?: string;
  };
  let json: TokenResponse | null = null;
  try {
    json = JSON.parse(raw) as TokenResponse;
  } catch {
    json = null;
  }
  if (!res.ok || !json?.access_token) {
    console.error("SSO token exchange failed", {
      status: res.status,
      error: json?.error ?? json?.message ?? raw.slice(0, 200),
      description: json?.error_description,
      redirectUri,
    });
    throw new Error(json?.error || "token_exchange");
  }
  return json.access_token;
}

export async function fetchSsoProfile(accessToken: string): Promise<{
  id: string;
  no_absen: string;
  name: string;
}> {
  const base = ssoInternalUrl();
  const res = await fetch(`${base}/api/v1/user`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as {
    id?: string | number;
    no_absen?: string;
    username?: string;
    name?: string;
  } | null;
  if (!res.ok || json?.id == null) {
    throw new Error("profile");
  }
  const noAbsen = String(json.no_absen ?? json.username ?? "").trim();
  if (!noAbsen) throw new Error("profile");
  return {
    id: String(json.id),
    no_absen: noAbsen,
    name: String(json.name ?? "").trim(),
  };
}
