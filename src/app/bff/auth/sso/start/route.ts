import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import {
  cookieFlags,
  PKCE_COOKIE,
  publicOrigin,
  ssoBaseUrl,
} from "@/app/lib/sso-server";

const b64url = (b: Buffer) =>
  b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/**
 * Mulai login SSO (OAuth2 Authorization Code + PKCE S256), sama seperti CSSD.
 * code_verifier & state disimpan di cookie httpOnly, lalu redirect ke SSO.
 */
export async function GET(req: NextRequest) {
  const sso = ssoBaseUrl(req);
  const clientId = process.env.SSO_CLIENT_ID ?? "";
  if (!sso || !clientId) {
    return NextResponse.redirect(`${publicOrigin(req)}/login?error=sso_not_configured`);
  }

  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(18));
  const nonce = b64url(randomBytes(12));
  const next = req.nextUrl.searchParams.get("next") ?? "";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "";
  const origin = publicOrigin(req);
  const redirectUri = `${origin}/bff/auth/sso/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: process.env.SSO_SCOPE ?? "openid profile read",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    nonce,
  });
  if (req.nextUrl.searchParams.get("prompt") === "login") params.set("prompt", "login");

  const res = NextResponse.redirect(`${sso}/oauth/authorize?${params.toString()}`);
  const value = Buffer.from(
    JSON.stringify({ v: verifier, s: state, n: safeNext, r: redirectUri })
  ).toString("base64url");
  res.headers.append("Set-Cookie", `${PKCE_COOKIE}=${value}; ${cookieFlags(600, "/bff/auth")}`);

  return res;
}
