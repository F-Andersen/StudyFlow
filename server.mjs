import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  existsSync,
  readFileSync,
  lstatSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { devices } from "./sync/devices.mjs";
import { sshTransport } from "./sync/transport.mjs";
import { build } from "./scripts/build.mjs";

const hash = (s) => createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const lifetime = 7 * 86400;
const cookieName = "studyflow_session";
const token = () => randomBytes(32).toString("base64url");
const record = (x) => !!x && typeof x === "object" && !Array.isArray(x);

function fail(status, code) {
  throw Object.assign(new Error(code), { status });
}
async function body(req, limit) {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    fail(415, "json");
  if (Number(req.headers["content-length"]) > limit) fail(413, "large");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) fail(413, "large");
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail(400, "invalid");
  }
  if (!record(value)) fail(400, "invalid");
  return value;
}

function openDatabase(path) {
  const db = new DatabaseSync(path);
  if (path !== ":memory:") chmodSync(path, 0o600);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      salt BLOB NOT NULL,
      digest BLOB NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      progress TEXT NOT NULL DEFAULT '{"calendar":{},"english":{}}'
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY,
      owner INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
  `);
  return db;
}

// A fresh database contains no accounts. Only explicit registration creates one.
export function studyServer({
  path,
  now = Date.now,
  html = build(),
  reader = null,
  openHarness = null,
  syncTransport = null,
}) {
  const page = html.replace(
    '<html lang="uk">',
    '<html lang="uk" data-accounts' +
      (syncTransport ? " data-sync" : "") +
      (reader ? " data-reader" : "") +
      (openHarness ? " data-harness" : "") +
      ">",
  );
  const code = page
    .match(/<script>([\s\S]+?)<\/script>/)[1]
    .replace(/\r\n?/g, "\n");
  const checksum = createHash("sha256").update(code).digest("base64");
  const db = openDatabase(path);
  const sync = syncTransport ? devices(db, syncTransport, now) : null;
  const find = db.prepare("SELECT id, salt, digest FROM users WHERE email=?");
  const signup = db.prepare(
    "INSERT INTO users (email,salt,digest) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING",
  );
  const login = db.prepare(
    "INSERT INTO sessions (digest,owner,expires) VALUES (?,?,?)",
  );
  const logout = db.prepare("DELETE FROM sessions WHERE digest=?");
  const purge = db.prepare("DELETE FROM sessions WHERE expires <= ?");
  const session =
    db.prepare(`SELECT u.id,u.email,u.revision,u.progress FROM users u JOIN sessions s
    ON s.owner=u.id WHERE s.digest=? AND s.expires>?`);
  const update = db.prepare(
    "UPDATE users SET progress=?, revision=revision+1 WHERE id=? AND revision=?",
  );
  let attempts = [],
    pending = 0;
  async function authenticate(req, create) {
    attempts = attempts.filter((t) => now() - t < 60000);
    if (attempts.length >= 12 || pending >= 3) fail(429, "busy");
    attempts.push(now());
    const input = await body(req, 4096);
    const email =
      typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const pass = input.password;
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof pass !== "string" ||
      [...pass].length < 15 ||
      [...pass].length > 128 ||
      !pass.trim()
    )
      fail(400, "invalid");
    const user = create ? null : find.get(email);
    const salt = user?.salt ?? randomBytes(16);
    if (pending >= 3) fail(429, "busy");
    pending++;
    let digest;
    try {
      digest = await derive(pass, salt, 64, options);
    } finally {
      pending--;
    }
    if (create) {
      const result = signup.run(email, salt, digest);
      if (!result.changes) fail(409, "unavailable");
      return result.lastInsertRowid;
    }
    if (!user || !timingSafeEqual(user.digest, digest))
      fail(401, "credentials");
    return user.id;
  }
  const server = createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      `default-src 'none'; script-src 'sha256-${checksum}'; style-src 'unsafe-inline'; font-src data:; media-src blob:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    );
    try {
      const host = req.headers.host;
      if (
        !["127.0.0.1", "localhost"].includes(host?.split(":")[0]) ||
        host !== host.split(":")[0] + ":" + req.socket.localPort
      )
        fail(403, "origin");
      if (
        (req.method !== "GET" || req.headers.origin) &&
        req.headers.origin !== "http://" + host
      )
        fail(403, "origin");
      const route = req.method + " " + req.url;
      if (route === "GET /book" && reader) {
        // Keep the separate offline reader isolated from account storage and cookies.
        res.setHeader(
          "Content-Security-Policy",
          "sandbox allow-scripts allow-downloads allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; worker-src blob:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
        );
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(reader);
      }
      if (route === "GET /" || route === "GET /index.html") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(page);
      }
      const raw = (req.headers.cookie ?? "")
        .split(";")
        .map((x) => x.trim())
        .find((x) => x.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1);
      const key = hash(raw ?? "");
      const setCookie = (value, seconds) =>
        res.setHeader(
          "Set-Cookie",
          cookieName +
            "=" +
            value +
            "; HttpOnly; SameSite=Strict; Path=/api; Max-Age=" +
            seconds,
        );
      if (route === "POST /api/register" || route === "POST /api/login") {
        const owner = await authenticate(req, route.endsWith("register"));
        const id = token();
        purge.run(now());
        logout.run(key);
        login.run(hash(id), owner, now() + lifetime * 1000);
        setCookie(id, lifetime);
        return send(200, { ok: true });
      }
      // Read a pending write before checking its session, even for slow clients.
      const data =
        route === "PUT /api/progress" ? await body(req, 2 * 1024 * 1024) : null;
      const deviceRequest =
        route === "POST /api/sync" && sync ? await body(req, 4096) : null;
      const account = session.get(key, now());
      const binding = hash("tab:" + key);
      if (route === "GET /api/session") {
        return send(
          200,
          account
            ? {
                ...(sync?.linked(account.id) ? { linked: true } : {}),
                email: account.email,
                binding,
                revision: account.revision,
                progress: JSON.parse(account.progress),
              }
            : null,
        );
      }
      if (deviceRequest) {
        if (!account || req.headers["x-studyflow-session"] !== binding)
          fail(401, "expired");
        try {
          return send(
            200,
            await sync.handle({
              account,
              data: deviceRequest,
              session: () => session.get(key, now()),
            }),
          );
        } catch (e) {
          if (e.sync) fail(e.message === "offline" ? 503 : 409, e.message);
          throw e;
        }
      }
      if (route === "POST /api/learnharness" && openHarness) {
        if (!account || req.headers["x-studyflow-session"] !== binding)
          fail(401, "expired");
        await openHarness();
        return send(200, { ok: true });
      }
      if (route === "POST /api/logout") {
        if (account && req.headers["x-studyflow-session"] !== binding)
          fail(401, "expired");
        logout.run(key);
        setCookie("", 0);
        return send(200, { ok: true });
      }
      if (data) {
        if (!account || req.headers["x-studyflow-session"] !== binding)
          fail(401, "expired");
        if (
          !Number.isSafeInteger(data.revision) ||
          data.revision < 0 ||
          !record(data.calendar) ||
          !record(data.english)
        )
          fail(400, "invalid");
        const progress = JSON.stringify({
          calendar: data.calendar,
          english: data.english,
        });
        if (!update.run(progress, account.id, data.revision).changes)
          fail(409, "conflict");
        return send(200, { revision: data.revision + 1 });
      }
      fail(404, "missing");
    } catch (e) {
      if (!res.headersSent)
        send(e.status || 500, { error: e.status ? e.message : "server" });
    }
  });
  server.on("close", () => db.close());
  return server;
}

export function localResources() {
  const book = new URL("../JavaScript-offline.html", import.meta.url);
  const nativeApp = "/Applications/LearnHarness.app";
  const resources = {};
  try {
    const entry = lstatSync(book);
    if (entry.isFile() && entry.size < 40 * 1024 * 1024) {
      const bytes = readFileSync(book);
      if (
        bytes.subarray(0, 256).includes("JS · Читальня") &&
        bytes.includes("const BOOK=")
      )
        resources.reader = bytes;
    }
  } catch {
    /* The local book is optional. */
  }
  if (process.platform === "darwin" && existsSync(nativeApp))
    resources.openHarness = () =>
      promisify(execFile)("/usr/bin/open", [nativeApp]);
  return resources;
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = join(homedir(), ".studyflow");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const config = join(dir, "sync.json");
  let syncTransport = null;
  if (existsSync(config)) {
    try {
      syncTransport = sshTransport(JSON.parse(readFileSync(config, "utf8")));
    } catch {
      console.warn(
        "Налаштування синхронізації не прочитано. Працює локальний режим.",
      );
    }
  }
  const app = studyServer({
    syncTransport,
    path: join(dir, "studyflow.sqlite"),
    ...localResources(),
  });
  app.listen(8734, "127.0.0.1", () =>
    console.log("StudyFlow · http://127.0.0.1:8734/"),
  );
}
