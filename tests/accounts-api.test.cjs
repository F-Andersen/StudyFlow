const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { once } = require("node:events");
const { mkdtempSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { rm } = require("node:fs/promises");

async function setup(t, file = ":memory:", resources = {}) {
  const { studyServer } = await import("../server.mjs");
  let instant = Date.now();
  const app = studyServer({ path: file, now: () => instant, ...resources });
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  const origin = "http://127.0.0.1:" + app.address().port;
  const close = async () => {
    if (app.listening) await new Promise((resolve) => app.close(resolve));
  };
  t.after(close);
  function client() {
    let cookie = "",
      binding;
    return async (route, data, headers = {}) => {
      const res = await fetch(origin + "/api/" + route, {
        method: route === "progress" ? "PUT" : data ? "POST" : "GET",
        headers: {
          origin,
          cookie,
          "content-type": "application/json",
          ...(binding ? { "x-studyflow-session": binding } : {}),
          ...headers,
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      const result = await res.json();
      const set = res.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      if (result?.binding) binding = result.binding;
      return { result, status: res.status, set, cookie };
    };
  }
  return {
    client,
    close,
    origin,
    expire() {
      instant += 8 * 24 * 3600000;
    },
  };
}
const creds = () => ({
  email: randomBytes(8).toString("hex") + "@example.test",
  password: randomBytes(24).toString("base64url"),
});
const empty = { calendar: {}, english: {} };
test("new installation has no session, registration is blank, password is never returned", async (t) => {
  const { client, origin } = await setup(t);
  const user = client(),
    data = creds();
  assert.equal((await user("session")).result, null);
  assert.equal((await user("progress", { revision: 0, ...empty })).status, 401);
  assert.equal(
    (await user("register", { ...data, password: "123" })).status,
    400,
  );
  assert.equal((await user("register", { ...data, email: "bad" })).status, 400);
  const result = await user("register", data);
  assert.equal(result.status, 200);
  assert.match(result.set, /HttpOnly; SameSite=Strict/);
  const { result: profile } = await user("session");
  assert.deepEqual(profile.progress, empty);
  assert.equal(profile.revision, 0);
  assert.deepEqual(Object.keys(profile).sort(), [
    "binding",
    "email",
    "progress",
    "revision",
  ]);
  assert.equal(
    (await client()("register", { ...data, email: data.email.toUpperCase() }))
      .status,
    409,
  );
  const home = await fetch(origin);
  assert.match(await home.text(), /data-accounts/);
  assert.equal((await fetch(origin + "/.git/config")).status, 404);
  assert.equal((await fetch(origin + "/studyflow.sqlite")).status, 404);
});
test("two users cannot mix progress, stale tabs cannot overwrite it, logout revokes the cookie", async (t) => {
  const { client, expire } = await setup(t),
    a = client(),
    b = client(),
    first = creds(),
    second = creds();
  const state = { calendar: { "note.x": "Math" }, english: { last: 3 } };
  await a("register", first);
  const session = (await a("session")).result;
  const other = await b("register", second);
  await b("session");
  assert.equal(
    (await a("progress", { ...state, revision: 0 }, { cookie: other.cookie }))
      .status,
    401,
  );
  assert.equal(
    (await a("progress", { ...state, revision: 0 })).result.revision,
    1,
  );
  assert.equal((await a("progress", { ...empty, revision: 0 })).status, 409);
  assert.deepEqual((await b("session")).result.progress, empty);
  const old = (await a("session")).cookie;
  await a("logout", {});
  assert.equal((await a("session", null, { cookie: old })).result, null);
  assert.equal(
    (await a("login", { ...first, password: second.password })).status,
    401,
  );
  assert.equal((await a("login", first)).status, 200);
  const restored = (await a("session")).result;
  assert.notEqual(restored.binding, session.binding);
  assert.deepEqual(restored.progress, state);
  expire();
  assert.equal((await a("progress", { ...empty, revision: 1 })).status, 401);
});
test("foreign origins, invalid inputs and excessive attempts do not change accounts", async (t) => {
  const { client } = await setup(t),
    user = client();
  assert.equal(
    (await user("register", creds(), { origin: "https://example.org" })).status,
    403,
  );
  assert.equal(
    (await user("register", creds(), { "content-type": "text/plain" })).status,
    415,
  );
  assert.equal(
    (await user("register", { value: "x".repeat(5000) })).status,
    413,
  );
  for (let i = 0; i < 12; i++) await user("login", {});
  assert.equal((await user("login", creds())).status, 429);
});
test("accounts persist after restart without storing plaintext passwords or raw cookies", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "studyflow-test-"));
  t.after(() => rm(dir, { recursive: true }));
  const file = join(dir, "test.sqlite"),
    server = await setup(t, file),
    data = creds();
  const { cookie } = await server.client()("register", data);
  await server.close();
  const bytes = readFileSync(file);
  assert(!bytes.includes(data.password));
  assert(!bytes.includes(cookie.split("=")[1]));
  const restored = await setup(t, file);
  assert.equal((await restored.client()("login", data)).status, 200);
});
test("optional resources expose only the reader and require a bound session for the fixed launcher", async (t) => {
  let calls = 0;
  const { origin, client } = await setup(t, ":memory:", {
    reader: "article",
    openHarness: (...args) => {
      assert.deepEqual(args, []);
      calls++;
    },
  });
  const book = await fetch(origin + "/book");
  assert.equal(await book.text(), "article");
  const policy = book.headers.get("content-security-policy");
  assert.match(policy, /sandbox allow-scripts/);
  assert(!policy.includes("allow-same-origin"));
  const guest = client();
  assert.equal((await guest("learnharness", {})).status, 401);
  await guest("register", creds());
  assert.equal((await guest("learnharness", {})).status, 401);
  await guest("session");
  assert.equal((await guest("learnharness", {})).status, 200);
  assert.equal(calls, 1);
});

function relay() {
  const boxes = new Map();
  let offline = false;
  const send = async (packet) => {
    if (offline) throw Object.assign(new Error("offline"), { sync: true });
    const current = boxes.get(packet.box) ?? { version: 0 };
    if (packet.data && current.version === packet.version) {
      const version = current.version + 1;
      boxes.set(packet.box, { version, data: packet.data });
      return { version, stored: true };
    }
    return current.version === packet.version
      ? { version: current.version }
      : current;
  };
  return { syncTransport: send, boxes, disconnect: (v) => (offline = v) };
}
async function device(t, transport) {
  const server = await setup(t, ":memory:", { syncTransport: transport });
  const client = server.client(),
    auth = creds();
  await client("register", auth);
  const session = async () => (await client("session")).result;
  const sync = async (action, options = {}) =>
    client("sync", {
      action,
      revision: (await session()).revision,
      ...options,
    });
  const edit = async (calendar, english = {}) =>
    client("progress", {
      revision: (await session()).revision,
      calendar,
      english,
    });
  return { sync, edit, session, client, server, auth };
}
test("a second computer with another login joins, merges independent subjects, and keeps its own local backup", async (t) => {
  const channel = relay();
  const mac = await device(t, channel.syncTransport),
    pc = await device(t, channel.syncTransport);
  await mac.edit({ maps: { marks: { js: { git: "2026-12-19" } } } });
  await pc.edit({ maps: { marks: { py: { first: "2026-12-19" } } } });
  const { code } = (await mac.sync("create")).result;
  assert.equal(
    (await pc.sync("pair", { code: "badcode" })).result.error,
    "badCode",
  );
  assert.equal((await pc.sync("pair", { code })).result.changed, true);
  assert.equal((await mac.sync("auto")).result.incoming, true);
  assert.equal((await mac.sync("run")).result.changed, true);
  const merged = (await mac.session()).progress;
  assert.deepEqual(merged, (await pc.session()).progress);
  assert.deepEqual(Object.keys(merged.calendar.maps.marks).sort(), [
    "js",
    "py",
  ]);
  assert.notEqual((await mac.session()).email, (await pc.session()).email);
  const [backup] = (await pc.sync("status")).result.backups;
  assert.equal((await pc.sync("restore", { id: backup.id })).status, 409);
  await pc.sync("disconnect");
  assert.equal(
    (await pc.sync("restore", { id: backup.id })).result.changed,
    true,
  );
  assert.deepEqual(
    Object.keys((await pc.session()).progress.calendar.maps.marks),
    ["py"],
  );
  assert.deepEqual((await mac.session()).progress, merged);
  assert.equal(
    JSON.stringify([...channel.boxes.values()]).includes(code),
    false,
  );
  assert.equal(JSON.stringify(await mac.session()).includes(code), false);
});
test("offline edits remain local, conflicting notes require review and stale choices are rejected", async (t) => {
  const channel = relay(),
    a = await device(t, channel.syncTransport),
    b = await device(t, channel.syncTransport);
  const state = (v) => ({ maps: { notes: { book: { intro: v } } } });
  await a.edit(state("start"));
  const { code } = (await a.sync("create")).result;
  await b.sync("pair", { code });
  channel.disconnect(true);
  await a.edit(state("offline"));
  assert.equal((await a.sync("auto")).status, 503);
  assert.equal((await a.sync("status")).result.pending, true);
  channel.disconnect(false);
  await b.edit(state("other"));
  await b.sync("auto");
  const conflict = (await a.sync("run")).result;
  assert.equal(conflict.count, 1);
  assert.deepEqual(conflict.conflicts[0], {
    path: "calendar / maps / notes / book / intro",
    local: "offline",
    remote: "other",
  });
  assert.deepEqual((await a.session()).progress.calendar, state("offline"));
  await b.edit(state("newer"));
  await b.sync("run");
  assert.equal(
    (await a.sync("resolve", { version: conflict.version, prefer: "local" }))
      .result.error,
    "reviewAgain",
  );
  const latest = (await a.sync("run")).result;
  assert.equal(
    (await a.sync("resolve", { version: latest.version, prefer: "remote" }))
      .result.changed,
    true,
  );
  assert.deepEqual((await a.session()).progress.calendar, state("newer"));
});
test("unconfigured, unsigned and cross-account calls cannot reach sync or access pairing keys", async (t) => {
  const offline = await setup(t);
  assert.equal(
    (await offline.client()("sync", { action: "create" })).status,
    404,
  );
  const channel = relay(),
    a = await device(t, channel.syncTransport);
  assert.equal(
    (await a.server.client()("sync", { action: "status" })).status,
    401,
  );
  await a.sync("create");
  const other = a.server.client();
  await other("register", creds());
  await other("session");
  assert.equal((await other("sync", { action: "code" })).status, 409);
  assert.equal(
    (
      await a.client(
        "sync",
        { action: "code" },
        { "x-studyflow-session": "wrong" },
      )
    ).status,
    401,
  );
  assert.equal(
    (await a.sync("run", { revision: 89 })).result.error,
    "conflict",
  );
});
test("a simultaneous local edit during a remote read prevents replacement", async (t) => {
  const channel = relay();
  let wait = false,
    begin,
    release;
  const started = new Promise((r) => (begin = r));
  const delayed = async (packet) => {
    if (wait) {
      begin();
      await new Promise((resolve) => (release = resolve));
    }
    return channel.syncTransport(packet);
  };
  const a = await device(t, channel.syncTransport),
    b = await device(t, delayed);
  const { code } = (await a.sync("create")).result;
  await b.sync("pair", { code });
  await a.edit({ goalStart: "2026-01-01" });
  await a.sync("run");
  wait = true;
  const job = b.sync("run");
  await started;
  assert.equal((await b.sync("run")).result.error, "syncBusy");
  await b.edit({ local: "kept" });
  release();
  assert.equal((await job).result.error, "conflict");
  assert.deepEqual((await b.session()).progress.calendar, { local: "kept" });
});
