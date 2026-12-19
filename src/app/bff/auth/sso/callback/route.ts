import { NextRequest, NextResponse } from "next/server";
import { getUserDB } from "@/app/lib/db";
import {
  cookieFlags,
  exchangeSsoCode,
  fetchSsoProfile,
  PKCE_COOKIE,
  publicOrigin,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  signSession,
} from "@/app/lib/sso-server";

function fail(req: NextRequest, code: string, message?: string) {
  const to = new URL("/login", publicOrigin(req));
  to.searchParams.set("error", code);
  if (message) to.searchParams.set("message", message);
  const r = NextResponse.redirect(to);
  r.headers.append("Set-Cookie", `${PKCE_COOKIE}=; ${cookieFlags(0, "/bff/auth")}`);
  return r;
}

/**
 * Callback SSO → tukar code (client_secret hanya di server) → cek user aktif di USER_MANAJEMEN
 * → simpan sesi di cookie httpOnly → masuk aplikasi.
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl;

  if (url.searchParams.get("error")) {
    return fail(
      req,
      url.searchParams.get("error") ?? "sso_error",
      url.searchParams.get("error_description") ?? undefined
    );
  }

  const raw = req.cookies.get(PKCE_COOKIE)?.value;
  const code = url.searchParams.get("code");
  if (!raw || !code) {
    return fail(req, "sso_session_lost", "Sesi login SSO kedaluwarsa. Ulangi dari halaman masuk.");
  }

  let pkce: { v: string; s: string; n: string; r: string };
  try {
    pkce = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return fail(req, "sso_session_lost");
  }
  if (pkce.s !== url.searchParams.get("state")) {
    return fail(req, "sso_state_mismatch", "State OAuth tidak cocok. Ulangi login.");
  }

  try {
    const accessToken = await exchangeSsoCode(code, pkce.v, pkce.r);
    const profile = await fetchSsoProfile(accessToken);

    const pool = await getUserDB();
    const result = await pool
      .request()
      .input("id", profile.id)
      .query(`
        SELECT TOP 1 id, no_absen, name, aktif
        FROM USER_MANAJEMEN.dbo.users
        WHERE id = @id
      `);

    const row = result.recordset[0] as
      | { id: number; no_absen: string; name: string; aktif: string | number }
      | undefined;
    if (!row) {
      return fail(req, "user_not_in_directory", "Akun SSO tidak ditemukan di user manajemen.");
    }
    if (String(row.aktif).trim() !== "1") {
      return fail(req, "ACCOUNT_INACTIVE", "Akun Anda tidak aktif. Hubungi DATIN.");
    }

    const noAbsen = String(row.no_absen ?? profile.no_absen).trim();
    const name = String(row.name ?? profile.name).trim();
    const target = pkce.n || "/home";

    const out = NextResponse.redirect(new URL(target, publicOrigin(req)));
    out.headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE}=${signSession({ id: String(row.id), no_absen: noAbsen, name })}; ${cookieFlags(SESSION_MAX_AGE)}`
    );
    out.headers.append("Set-Cookie", `${PKCE_COOKIE}=; ${cookieFlags(0, "/bff/auth")}`);
    return out;
  } catch (error) {
    const codeName = error instanceof Error ? error.message : "login_failed";
    if (codeName === "sso_not_configured") {
      return fail(req, "sso_not_configured", "SSO belum dikonfigurasi.");
    }
    console.error("SSO callback error:", codeName);
    return fail(req, "SSO_LOGIN_FAILED", "Login SSO gagal. Silakan ulangi.");
  }
}
