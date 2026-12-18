const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { mkdtempSync, rmSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
let exchange, newKey, sshTransport;
before(async () => {
  ({ exchange, newKey, sshTransport } = await import("../sync/transport.mjs"));
});
const state = { calendar: { memo: "Приватні нотатки" }, english: { last: 5 } };
test("SSH arguments reject executable destinations and invalid ports", () => {
  for (const target of [
    "-Fconfig",
    "x;echo",
    "two hosts",
    "name@-oX",
    "host\nx",
  ])
    assert.throws(() => sshTransport({ target }), /config/);
  assert.throws(() => sshTransport({ target: "host", port: 99999 }), /config/);
});
test("the real Python relay atomically handles concurrent writers without plaintext or secrets in the command", async (t) => {
  if (process.platform === "win32")
    return t.skip("Python relay integration runs on macOS or Linux");
  const home = mkdtempSync(join(tmpdir(), "sf-vault-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const key = newKey();
  const ssh = sshTransport(
    { target: "study@private" },
    (file, args, opts, callback) => {
      assert.equal(file, "ssh");
      assert(args.includes("StrictHostKeyChecking=yes"));
      assert(!args.join(" ").includes(key));
      assert(!args.join(" ").includes(state.calendar.memo));
      return execFile(
        "sh",
        ["-c", args.at(-1)],
        { ...opts, env: { ...process.env, HOME: home } },
        callback,
      );
    },
  );
  assert.deepEqual(await ssh({ op: "probe" }), { version: 1 });
  assert.equal((await exchange(ssh, key, 0, state)).stored, true);
  assert.deepEqual((await exchange(ssh, key, 0)).progress, state);
  const answers = await Promise.all(
    [2, 3].map((last) =>
      exchange(ssh, key, 1, { ...state, english: { last } }),
    ),
  );
  assert.equal(answers.filter((a) => a.stored).length, 1);
  assert.deepEqual(
    answers.find((a) => a.progress).progress,
    (await exchange(ssh, key, 0)).progress,
  );
  const bytes = readFileSync(join(home, ".studyflow-sync/vault.sqlite"));
  assert(!bytes.includes(state.calendar.memo));
  assert(!bytes.includes(key));
  await assert.rejects(exchange(ssh, newKey(), 0), /badCode/);
});
test("relay messages authenticate both bytes and revision, reject rollback, and reveal no email or token", async () => {
  const key = newKey();
  let req;
  const send = async (p) => {
    req = p;
    return { version: 1, stored: true };
  };
  await exchange(send, key, 0, state);
  assert.deepEqual(Object.keys(req), ["box", "version", "data"]);
  const wire = req.data;
  for (const [version, data] of [
    [1, "??" + wire],
    [2, wire],
    [1, wire.slice(1)],
  ]) {
    await assert.rejects(
      exchange(async () => ({ version, data }), key, 0),
      /integrity/,
    );
  }
  await assert.rejects(
    exchange(async () => ({ version: 1 }), key, 2),
    /integrity/,
  );
  await assert.rejects(exchange(send, "invalid", 0), /badCode/);
});
