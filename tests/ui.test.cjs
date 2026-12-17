const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { monday, add, day } = require("../src/calendar.js");
const thisMonday = monday(day(new Date()));
let html;
before(async () => {
  html = (await import("../scripts/build.mjs")).build();
});
function load(t, saved) {
  let errors = [];
  const console = new VirtualConsole();
  console.on("jsdomError", (e) => errors.push(e.cause || e.detail || e));
  const dom = new JSDOM(html, {
    url: "https://calendar.test",
    runScripts: "dangerously",
    virtualConsole: console,
    beforeParse(w) {
      w.confirm = () => true;
      if (saved) w.localStorage.setItem("studyflow.calendar.v1", saved);
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    },
  });
  t.after(() => {
    dom.window.close();
    assert.deepEqual(errors, []);
  });
  const doc = dom.window.document;
  const q = (s) => doc.querySelector(s);
  function click(s) {
    const el = q(s);
    assert.ok(el, s);
    el.click();
  }
  function act(action, id) {
    click(
      '[data-a="' +
        action +
        '"]' +
        (id === undefined ? "" : '[data-id="' + id + '"]'),
    );
  }
  function submit(fields = {}) {
    const form = q("dialog form");
    for (const [k, v] of Object.entries(fields))
      form.elements.namedItem(k).value = v;
    form.requestSubmit();
  }
  function snapshot() {
    return dom.window.localStorage.getItem("studyflow.calendar.v1");
  }
  return { q, click, act, submit, snapshot, w: dom.window };
}
test("offline build renders, switches month and keeps the selected day", (t) => {
  const { q, act } = load(t);
  assert.ok(q(".week"));
  act("pick", thisMonday);
  act("mode", "month");
  assert.equal(q(".month .selected").dataset.id, thisMonday);
  act("mode", "week");
  act("next");
  assert.equal(q(".selected").dataset.id, add(thisMonday, 7));
  act("prev");
  assert.equal(q(".selected").dataset.id, thisMonday);
  assert.ok(!q("script[src],link[rel=stylesheet]"));
});
test("new lesson persists as text only and can be edited, moved and deleted", (t) => {
  const s = add(thisMonday, 6),
    to = add(s, 7);
  const { act, submit, q, snapshot } = load(t);
  act("add", s);
  submit({ title: "<img src=x>", time: "09:45", len: "35", note: "Тема №1" });
  assert.equal(q(".plan .task .grow b").textContent, "<img src=x>");
  assert.equal(q(".plan img"), null);
  let restored = load(t, snapshot());
  restored.act("pick", s);
  restored.click(".taskinfo");
  restored.submit({ title: "Зміна плану", s: to });
  assert.equal(restored.q(".selected").dataset.id, to);
  assert.match(restored.q(".taskinfo").textContent, /Зміна плану/);
  restored.click(".taskinfo");
  restored.act("del");
  assert.equal(restored.q(".taskinfo"), null);
  restored.act("prev");
  assert.equal(restored.q(".taskinfo"), null);
});
test("overlapping dates leave both the old plan and the pending input intact", (t) => {
  const { act, click, submit, q } = load(t);
  act("pick", thisMonday);
  click(".taskinfo");
  submit({ s: add(thisMonday, 1), time: "10:00" });
  assert.match(q("#issue").textContent, /зайнятий/);
  assert.ok(q("dialog").open);
  act("close");
  assert.match(q(".taskinfo").textContent, /JavaScript/);
});
test("checking a lesson affects only its own date and can be undone", (t) => {
  const { act, click, q } = load(t);
  act("pick", thisMonday);
  click(".task .checkbox");
  assert.ok(q(".task.checked"));
  act("next");
  assert.equal(q(".task.checked"), null);
  act("prev");
  click(".task .checkbox");
  assert.equal(q(".task.checked"), null);
});

test("weekly changes affect future instances but not past or customized days", (t) => {
  const { q, click, act, submit } = load(t);
  const future = add(thisMonday, 7),
    custom = add(thisMonday, 14),
    past = add(thisMonday, -7);
  act("next");
  act("next");
  act("pick", custom);
  click(".taskinfo");
  submit({ title: "Одна дата" });
  act("template");
  act("weekday", "0");
  act("tmplEdit", "0~0");
  submit({ title: "Новий шаблон" });
  act("close");
  act("prev");
  assert.match(q(".taskinfo").textContent, /Новий шаблон/);
  act("next");
  assert.match(q(".taskinfo").textContent, /Одна дата/);
  act("prev");
  act("prev");
  act("prev");
  assert.equal(q(".selected").dataset.id, past);
  assert.doesNotMatch(q(".taskinfo").textContent, /Новий шаблон/);
});
test("rest and reduced schedules keep completed events; template can be restored", (t) => {
  const { q, click, act } = load(t);
  act("pick", thisMonday);
  click(".task .checkbox");
  act("daymenu");
  act("light");
  assert.match(q(".plan").textContent, /30 хв/);
  assert.match(q(".checked").textContent, /2 год 30 хв/);
  act("daymenu");
  act("rest");
  assert.ok(q(".checked"));
  assert.equal(q(".task:not(.checked)"), null);
  act("daymenu");
  act("restore");
  assert.ok(q(".checked"));
  assert.match(q(".plan").textContent, /Спортзал/);
});

test("timer survives a reload, switches between tasks and stops on completion", (t) => {
  const { w, act, click, snapshot } = load(t);
  const initial = Date.now();
  w.Date.now = () => initial;
  act("pick", thisMonday);
  click(".task .round");
  const b = load(t, snapshot());
  b.w.Date.now = () => initial + 65000;
  b.act("pick", thisMonday);
  assert.equal(b.q(".spent").textContent, "00:01:05");
  b.click(".task + .task .round");
  b.w.Date.now = () => initial + 125000;
  b.click(".task + .task .checkbox");
  assert.equal(b.q(".tools .running"), null);
  assert.equal(b.q("#total").textContent, "00:02:05");
  assert.equal(b.q(".spent").textContent, "00:01:05");
});
test("moving an appointment preserves manual time, notes and completion", (t) => {
  const { q, click, act, submit } = load(t);
  act("pick", thisMonday);
  click(".task .checkbox");
  click(".taskinfo");
  submit({
    s: add(thisMonday, 6),
    minutes: "43",
    memo: "Наступного разу — DOM",
  });
  assert.equal(q(".checked .spent").textContent, "00:43:00");
  assert.equal(q("#total").textContent, "00:43:00");
  click(".taskinfo");
  assert.equal(q("textarea").value, "Наступного разу — DOM");
  act("close");
  act("pick", thisMonday);
  assert.equal(q("#total").textContent, "00:00:00");
});
test("changing a day to rest preserves any notes or tracked time", (t) => {
  const { q, click, act, submit } = load(t);
  act("pick", thisMonday);
  click(".taskinfo");
  submit({ memo: "Ще практика" });
  act("daymenu");
  act("rest");
  assert.match(q(".taskinfo").textContent, /JavaScript/);
  assert.equal(q(".task + .task"), null);
});
