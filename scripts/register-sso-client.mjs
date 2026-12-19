/**
 * Daftarkan Scanner Apotek sebagai OAuth client SSO (idempoten).
 * Secret hanya ditulis ke .env.local, tidak dicetak.
 *
 *   node scripts/register-sso-client.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import sql from "mssql";
import bcrypt from "bcryptjs";

const root = path.resolve(import.meta.dirname, "..");
const envPath = path.join(root, ".env.local");

function loadEnv(file) {
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    env[line.slice(0, i)] = line.slice(i + 1);
  }
  return env;
}

function upsertEnv(file, updates) {
  let text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (text && !text.endsWith("\n")) text += "\n";
  for (const [key, value] of Object.entries(updates)) {
    const re = new RegExp(`^${key}=.*$`, "m");
    if (re.test(text)) text = text.replace(re, `${key}=${value}`);
    else text += `${key}=${value}\n`;
  }
  fs.writeFileSync(file, text);
}

function lanOrigins() {
  const origins = new Set();
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets ?? []) {
      if (net.family !== "IPv4" || net.internal) continue;
      origins.add(`http://${net.address}:3000`);
      origins.add(`http://${net.address}:5002`);
    }
  }
  return [...origins];
}

const name = "Scanner Apotek (Local)";
const origins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5002",
  "http://127.0.0.1:5002",
  "http://10.0.10.12:5002",
  ...lanOrigins(),
];
const redirectUris = origins.map((o) => `${o}/bff/auth/sso/callback`);
const postLogoutUris = origins.map((o) => `${o}/login`);

const env = loadEnv(envPath);
const pool = await sql.connect({
  user: env.DB_USERM_USER,
  password: env.DB_USERM_PASS,
  server: env.DB_USERM_HOST,
  database: env.DB_USERM_NAME,
  options: { encrypt: false, trustServerCertificate: true },
});

const existing = await pool
  .request()
  .input("name", sql.NVarChar, name)
  .query("SELECT TOP 1 id, client_id FROM dbo.oauth_clients_custom WHERE name = @name");

if (existing.recordset[0]) {
  const row = existing.recordset[0];
  console.log(`Client '${name}' sudah ada (client_id ${row.client_id}). Tidak ada INSERT.`);
  if (!env.SSO_CLIENT_ID) {
    upsertEnv(envPath, { SSO_CLIENT_ID: row.client_id });
    console.log("SSO_CLIENT_ID ditulis ke .env.local. Isi SSO_CLIENT_SECRET secara manual bila kosong.");
  }
  await pool.close();
  process.exit(0);
}

const clientId = crypto.randomUUID();
const secret = crypto.randomBytes(30).toString("base64url");
// Laravel Hash::check di SSO mengenali $2y$ (password_hash PHP), bukan $2b$ dari bcryptjs.
const hash = bcrypt.hashSync(secret, 12).replace(/^\$2[ab]\$/, "$2y$");

await pool
  .request()
  .input("name", sql.NVarChar, name)
  .input("client_id", sql.NVarChar, clientId)
  .input("client_secret", sql.NVarChar, hash)
  .input("redirect_uris", sql.NVarChar, JSON.stringify(redirectUris))
  .input("allowed_origins", sql.NVarChar, JSON.stringify(origins))
  .input("description", sql.NVarChar, "Scanner Apotek RSUD Pasar Rebo — lingkungan lokal")
  .input("post_logout_redirect_uris", sql.NVarChar, JSON.stringify(postLogoutUris))
  .query(`
    INSERT INTO dbo.oauth_clients_custom
      (name, client_id, client_secret, redirect_uris, allowed_origins, is_active, description,
       created_at, updated_at, frontchannel_logout_uri, backchannel_logout_uri,
       post_logout_redirect_uris, frontchannel_logout_session_required)
    VALUES
      (@name, @client_id, @client_secret, @redirect_uris, @allowed_origins, 1, @description,
       GETDATE(), GETDATE(), NULL, NULL, @post_logout_redirect_uris, 0)
  `);

await pool.close();

const sessionSecret = env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
upsertEnv(envPath, {
  SSO_BASE_URL: env.SSO_BASE_URL || "http://127.0.0.1:8001",
  SSO_INTERNAL_URL: env.SSO_INTERNAL_URL || "http://127.0.0.1:8001",
  SSO_CLIENT_ID: clientId,
  SSO_CLIENT_SECRET: secret,
  SSO_SCOPE: env.SSO_SCOPE || "openid profile read",
  SESSION_SECRET: sessionSecret,
  COOKIE_SECURE: env.COOKIE_SECURE || "false",
});

console.log(`INSERT client '${name}', client_id ${clientId}`);
console.log("Kredensial ditulis ke .env.local (SSO_CLIENT_ID, SSO_CLIENT_SECRET, SESSION_SECRET).");
console.log(`Redirect URI: ${redirectUris.join(", ")}`);
