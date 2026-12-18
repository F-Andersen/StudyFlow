const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { randomBytes } = require("node:crypto");
const { setImmediate: next } = require("node:timers/promises");
const english = "studyflow.english.v1",
  calendar = "studyflow.calendar.v1";
let html;
before(async () => {
  html = (await import("../scripts/build.mjs"))
    .build()
    .replace('<html lang="uk">', '<html lang="uk" data-accounts>');
});
async function open(
  t,
  {
    signedIn = false,
    guest = {},
    onRequest = async () => ({}),
    sync = false,
  } = {},
) {
  const errors = [],
    requests = [];
  const dom = new JSDOM(
    sync
      ? html.replace(
          '<html lang="uk" data-accounts>',
          '<html lang="uk" data-accounts data-sync>',
        )
      : html,
    {
      url: "http://127.0.0.1:8734/",
      runScripts: "dangerously",
      virtualConsole: new VirtualConsole().on("jsdomError", (e) =>
        errors.push(e.message),
      ),
      beforeParse(w) {
        w.structuredClone = structuredClone;
        w.HTMLDialogElement.prototype.showModal = function () {
          this.open = true;
        };
        w.HTMLDialogElement.prototype.close = function () {
          this.open = false;
        };
        w.confirm = () => false;
        for (const [k, v] of Object.entries(guest))
          w.localStorage.setItem(k, JSON.stringify(v));
        w.fetch = async (path, opts) => {
          if (path === "/api/session")
            return {
              ok: true,
              json: async () =>
                signedIn
                  ? {
                      email: "person@example.test",
                      binding: "test",
                      revision: 0,
                      progress: { calendar: {}, english: {} },
                    }
                  : null,
            };
          const req = {
            path,
            body: JSON.parse(opts.body),
            headers: opts.headers,
          };
          requests.push(req);
          const response = await onRequest(req);
          return { ok: !response.error, json: async () => response };
        };
      },
    },
  );
  const w = dom.window;
  const q = (selector) => w.document.querySelector(selector);
  const click = (s) => {
    assert.ok(q(s), s);
    q(s).click();
  };
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  await next();
  return { w, q, click, requests };
}

test("registration starts blank and mismatched passwords never leave the form", async (t) => {
  const { q, click, w, requests } = await open(t, {
    onRequest: async () => ({ error: "unavailable" }),
  });
  assert.equal(q("input[name=email]").value, "");
  click("#registerTab");
  const f = q("#accessForm").elements;
  assert.equal(f.password.type, "password");
  assert.equal(f.password.value, "");
  f.email.value = "person@example.test";
  f.password.value = randomBytes(24).toString("hex");
  f.confirm.value = f.password.value + "x";
  click("#accessForm .primary");
  assert.match(q("#loginAlert").textContent, /не збігаються/);
  assert.equal(requests.length, 0);
  f.confirm.value = f.password.value;
  click("#accessForm .primary");
  await next();
  assert.equal(requests[0].path, "/api/register");
  assert.match(q("#loginAlert").textContent, /спробуй увійти/);
  assert.equal(w.localStorage.length, 0);
  click("#loginTab");
  assert.equal(q("input[name=password]").value, "");
});
test("guest use requires no account and persists only in browser storage", async (t) => {
  const { w, q, requests, click } = await open(t);
  click("#guest");
  assert(!q(".taskinfo"));
  click(".toolbar [data-a=add]");
  q("#edit").requestSubmit();
  assert(q(".taskinfo"));
  assert(w.localStorage.getItem(calendar));
  click("[data-a=en-course]");
  click("[data-a=en-learn]");
  assert(w.localStorage.getItem(english));
  assert.equal(requests.length, 0);
});
test("signing in never silently imports browser data or writes account results to guest storage", async (t) => {
  const guest = {
    [calendar]: { "note.demo": "private note" },
    [english]: { stars: { 1.1: true } },
  };
  const { q, click, w, requests } = await open(t, {
    signedIn: true,
    guest,
    onRequest: async (r) => ({ revision: r.body.revision + 1 }),
  });
  assert(!q(".taskinfo"));
  click("#profile");
  click("#importGuest");
  assert.equal(requests.length, 0);
  click("[data-a=close]");
  click("[data-a=en-course]");
  click("[data-a=en-learn]");
  await next();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].headers["X-StudyFlow-Session"], "test");
  assert.deepEqual(requests[0].body.calendar, {});
  assert.deepEqual(requests[0].body.english.stars, {});
  assert.deepEqual(JSON.parse(w.localStorage.getItem(english)), guest[english]);
  assert.deepEqual(
    JSON.parse(w.localStorage.getItem(calendar)),
    guest[calendar],
  );
  assert.equal(q("#accountStatus").textContent, "Збережено");
});
test("quick edits queue behind an in-flight save and never revert a new calendar task", async (t) => {
  let release;
  const { q, click, requests } = await open(t, {
    signedIn: true,
    onRequest: async (r) => {
      if (!r.body.revision)
        await new Promise((resolve) => {
          release = resolve;
        });
      return { revision: r.body.revision + 1 };
    },
  });
  click(".toolbar [data-a=add]");
  q("#edit").requestSubmit();
  click(".plan [data-a=done]");
  assert.equal(requests.length, 1);
  release();
  await next();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].body.revision, 1);
  assert(
    Object.keys(requests[1].body.calendar).some(
      (k) => k.startsWith("done.") && requests[1].body.calendar[k],
    ),
  );
  assert.equal(q("#accountStatus").textContent, "Збережено");
});
test("a version conflict is shown without pretending a save succeeded", async (t) => {
  const { q, w, click } = await open(t, {
    signedIn: true,
    onRequest: async () => ({ error: "conflict" }),
  });
  click(".toolbar [data-a=add]");
  q("#edit").requestSubmit();
  await next();
  assert.equal(q("#accountStatus").textContent, "Не збережено");
  assert.match(q("#toast").textContent, /вкладці/);
  assert.equal(w.localStorage.length, 0);
});
test("a failed guest copy cannot be sent inadvertently with the next edit", async (t) => {
  const guest = { [calendar]: { "note.sample": "guest-only" } };
  const { w, q, click, requests } = await open(t, {
    signedIn: true,
    guest,
    onRequest: async (r) =>
      r.body.calendar["note.sample"] ? { error: "server" } : { revision: 1 },
  });
  assert.match(q(".plan").textContent, /Поки немає/);
  click(".guest-copy button");
  w.confirm = () => true;
  click("#importGuest");
  await next();
  assert.equal(requests[0].body.calendar["note.sample"], "guest-only");
  assert(!q("#importGuest").disabled);
  click("[data-a=close]");
  click(".toolbar [data-a=add]");
  q("#edit").requestSubmit();
  await next();
  assert(!requests[1].body.calendar["note.sample"]);
  assert.equal(q(".guest-copy"), null);
  assert.deepEqual(
    JSON.parse(w.localStorage.getItem(calendar)),
    guest[calendar],
  );
});

test("progress reads the signed-in profile without changes or guest leakage, then saves the goal only there", async (t) => {
  const privateGuest = {
    goalStart: "2020-01-10",
    maps: { marks: { book: { fetch: "2020-01-10" } } },
  };
  const { click, requests, q, w } = await open(t, {
    signedIn: true,
    guest: { [calendar]: privateGuest },
    onRequest: async (r) => ({ revision: r.body.revision + 1 }),
  });
  click("[data-a=progress-open]");
  assert.match(
    q("[data-course=book] .progress-completed").textContent,
    /0 \/ 175/,
  );
  assert.equal(requests.length, 0);
  click("[data-a=progress-goal]");
  q("#progressGoal input").value = "2026-11-16";
  q("#progressGoal").requestSubmit();
  await next();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.calendar.goalStart, "2026-11-16");
  assert.deepEqual(JSON.parse(w.localStorage.getItem(calendar)), privateGuest);
});
test("unconfigured Mac offers setup without trying a remote connection or writing data", async (t) => {
  const { q, click, requests } = await open(t, { signedIn: true });
  click("#profile");
  click("#devices");
  assert.match(q(".sync-controls").textContent, /sync:setup/);
  assert.equal(requests.length, 0);
});
test("linking requires explicit approval, exposes a code only on request and never writes guest storage", async (t) => {
  const code = randomBytes(32).toString("base64url");
  const { w, click, q, requests } = await open(t, {
    signedIn: true,
    sync: true,
    onRequest: (r) =>
      r.body.action === "status"
        ? { linked: false, backups: [] }
        : { linked: true, code },
  });
  click("#profile");
  click("#devices");
  await next();
  click("#createSync");
  assert.equal(requests.length, 1);
  w.confirm = () => true;
  click("#createSync");
  await next();
  assert.equal(requests[1].body.action, "create");
  assert.equal(q("#syncCode").value, code);
  assert.equal(w.localStorage.length, 0);
  click("#syncBack");
  await next();
  assert(!q("#syncCode"));
});
test("sync displays escaped conflicts and binds the choice to the exact remote revision", async (t) => {
  const change = {
    path: "calendar / maps / notes / js / web",
    local: "<img src=x>",
    remote: "hello",
  };
  const { click, q, requests } = await open(t, {
    signedIn: true,
    sync: true,
    onRequest: (r) =>
      r.body.action === "run"
        ? { conflicts: [change], count: 1, version: 7, linked: true }
        : { linked: true, backups: [] },
  });
  click("#profile");
  click("#devices");
  await next();
  click("#syncNow");
  await next();
  assert.equal(q(".sync-review img"), null);
  assert.match(
    q(".sync-review").textContent,
    /Нотатка · Веброзробка · Як браузер/,
  );
  assert.match(q(".sync-review").textContent, /img src/);
  click("#preferRemote");
  await next();
  assert.deepEqual(requests.find((r) => r.body.action === "resolve").body, {
    action: "resolve",
    revision: 0,
    prefer: "remote",
    version: 7,
  });
});
