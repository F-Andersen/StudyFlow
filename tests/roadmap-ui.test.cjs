const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
let html;
before(async () => {
  html = (await import("../scripts/build.mjs")).build();
});
function page(t, calendar = { blank: true }) {
  const errors = [];
  const key = "studyflow.calendar.v1";
  const { window: w } = new JSDOM(html, {
    url: "http://localhost:8734/",
    runScripts: "dangerously",
    virtualConsole: new VirtualConsole().on("jsdomError", (e) =>
      errors.push(e.message),
    ),
    beforeParse(w) {
      w.localStorage.setItem(key, JSON.stringify(calendar));
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      w.confirm = () => true;
    },
  });
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  const q = (s) => w.document.querySelector(s);
  const act = (name, id) => {
    const b = q(
      '[data-a="' + name + '"]' + (id ? '[data-id="' + id + '"]' : ""),
    );
    assert.ok(b, name);
    b.click();
    assert.deepEqual(errors, []);
  };
  const input = (selector, value) => {
    q(selector).value = value;
    q(selector).dispatchEvent(new w.Event("input", { bubbles: true }));
  };
  return {
    q,
    act,
    input,
    w,
    read: () => JSON.parse(w.localStorage.getItem(key)),
  };
}
test("all maps open from the calendar and the book is searchable by title or chapter anchor", (t) => {
  const { act, q, w, input } = page(t);
  act("map-all");
  assert.equal(w.document.querySelectorAll(".route").length, 6);
  for (const key of ["js", "py", "ai", "mdn", "book"]) {
    act("map-open", key);
    assert.ok(q(".topic-panel h2"));
    assert.equal(
      q(".route-row.chosen .checkbox").classList.contains("yes"),
      false,
    );
    act("map-all");
  }
  act("map-open", "book");
  assert.equal(w.document.querySelectorAll(".route-row").length, 175);
  input("#route-search", "promise-chaining");
  act("map-topic", "promise-chaining");
  assert.match(q(".topic-panel a").href, /promise-chaining$/);
  input("#route-search", "замикання");
  assert(q('[data-id="closure"]'));
  act("map-all");
  q(".route-grid [data-a=en-course]").click();
  assert(q(".language"));
});
test("notes, a pin and topic marks survive a reload and remain scoped to their source", (t) => {
  const a = page(t);
  a.act("map-all");
  a.act("map-open", "mdn");
  a.act("map-check", "Introduction");
  a.act("map-topic", "Functions");
  a.act("map-pin", "Functions");
  a.input("#route-note", "<b>local note</b>");
  const b = page(t, a.read());
  b.act("map-all");
  b.act("map-open", "mdn");
  assert.equal(b.q(".topic-panel h2").textContent, "Функції");
  assert.equal(b.q("#route-note").value, "<b>local note</b>");
  assert.match(b.q(".topic-panel").textContent, /1 \/ 28/);
  b.act("map-check", "Introduction");
  assert.match(b.q(".topic-panel").textContent, /0 \/ 28/);
  b.act("map-all");
  b.act("map-open", "js");
  assert.equal(b.q("#route-note").value, "");
});
test("schedule a chapter, count time separately, and reopen that exact topic", (t) => {
  const a = page(t);
  a.act("map-all");
  a.act("map-open", "book");
  a.act("map-topic", "fetch");
  a.act("map-plan", "fetch");
  assert.equal(a.q("form select").value, "js");
  a.q("#edit").requestSubmit();
  a.q(".plan .taskinfo").click();
  a.q("[name=minutes]").value = "17";
  a.q("#edit").requestSubmit();
  a.q(".plan .map-day").click();
  assert.equal(a.q(".topic-panel h2").textContent, "Fetch");
  assert.equal(a.q("[data-path-time]").textContent, "00:17:00");
  assert.match(a.q(".topic-panel").textContent, /0 \/ 175/);
  a.act("map-check", "fetch");
  assert.match(a.q(".topic-panel").textContent, /1 \/ 175/);
});
test("custom course rejects unsafe links, keeps marks across reorder and removes only its own data", (t) => {
  const { act, q, read } = page(t);
  act("map-all");
  act("map-create");
  const form = q("#courseEdit");
  form.elements.title.value = "Docker";
  form.elements.topics.value = "Images\nContainers";
  form.elements.url.value = "javascript:foo()";
  form.requestSubmit();
  assert.match(q("#issue").textContent, /HTTP/);
  form.elements.url.value = "https://example.test";
  form.requestSubmit();
  act("map-check");
  act("map-edit");
  q("#courseEdit").elements.topics.value = "Containers\nImages\nStorage";
  q("#courseEdit").requestSubmit();
  assert.match(q(".topic-panel").textContent, /1 \/ 3/);
  assert.match(q(".route-row .route-title").textContent, /Containers/);
  act("map-edit");
  act("map-remove");
  assert.equal(read().maps.custom.length, 0);
  assert(q(".route-grid"));
});
test("recommendations match each subject and never expose an account to an external page", (t) => {
  const { q, w, act } = page(t);
  act("map-all");
  const links = [...w.document.querySelectorAll(".suggested a")];
  assert.equal(links.length, 6);
  for (const a of links) {
    assert.equal(a.protocol, "https:");
    assert.ok(a.relList.contains("noreferrer"));
    assert.ok(a.relList.contains("noopener"));
  }
  act("map-open", "py");
  assert.equal(q(".suggested a").hostname, "cs50.harvard.edu");
});

test("practice is independent from topic completion, survives reload and can be undone", (t) => {
  const a = page(t);
  a.act("map-all");
  a.act("map-open", "mdn");
  a.act("map-practice", "Introduction");
  assert.equal(a.q(".topic-practice").getAttribute("aria-pressed"), "true");
  assert.match(a.q(".topic-panel").textContent, /0 \/ 28/);
  const b = page(t, a.read());
  b.act("map-all");
  b.act("map-open", "mdn");
  assert.equal(b.q(".topic-practice").getAttribute("aria-pressed"), "true");
  b.act("map-check", "Introduction");
  b.act("map-topic", "Introduction");
  b.act("map-practice", "Introduction");
  assert.match(b.q(".topic-panel").textContent, /1 \/ 28/);
  assert.deepEqual(b.read().maps.practice.mdn, {});
});
test("custom course keeps practice by topic ID and removes orphan marks", (t) => {
  const { act, q, read } = page(t);
  act("map-all");
  act("map-create");
  q("#courseEdit").elements.title.value = "Docker";
  q("#courseEdit").elements.topics.value = "Images\nContainers";
  q("#courseEdit").requestSubmit();
  act("map-practice");
  const course = read().maps.custom[0];
  const dates = () => read().maps.practice[course.id];
  const first = dates();
  assert.ok(first[course.topics[0].id]);
  for (const topics of ["Containers\nImages", "Containers"]) {
    act("map-edit");
    q("#courseEdit").elements.topics.value = topics;
    q("#courseEdit").requestSubmit();
    assert.deepEqual(dates(), topics === "Containers" ? {} : first);
  }
  act("map-practice");
  act("map-edit");
  act("map-remove");
  assert.equal(dates(), undefined);
});
