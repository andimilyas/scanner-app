import { NextRequest, NextResponse } from "next/server";
import { cookieFlags, publicOrigin, SESSION_COOKIE, ssoBaseUrl } from "@/app/lib/sso-server";

/**
 * Logout: hapus sesi aplikasi, lalu kembalikan URL Single Logout SSO
 * agar sesi SSO ikut keluar (pola CSSD).
 */
export async function POST(req: NextRequest) {
  const sso = ssoBaseUrl(req);
  const postLogout = `${publicOrigin(req)}/login`;
  const params = new URLSearchParams({ post_logout_redirect_uri: postLogout });
  if (process.env.SSO_CLIENT_ID) params.set("client_id", process.env.SSO_CLIENT_ID);
  const redirect = sso ? `${sso}/oauth/logout?${params.toString()}` : postLogout;

  const res = NextResponse.json({ data: { redirect } });
  res.headers.append("Set-Cookie", `${SESSION_COOKIE}=; ${cookieFlags(0)}`);
  return res;
}
