const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { day, add } = require("../src/calendar");
const calendarKey = "studyflow.calendar.v1",
  englishKey = "studyflow.english.v1";
const now = day(new Date());
const session = { k: "js", id: "a", len: 90, time: "11:00", title: "" };
let html;
before(async () => {
  html = (await import("../scripts/build.mjs")).build();
});
function open(t, calendar = { blank: true }, english = {}) {
  const errors = [];
  const dom = new JSDOM(html, {
    url: "http://localhost:8734/",
    runScripts: "dangerously",
    virtualConsole: new VirtualConsole().on("jsdomError", (e) =>
      errors.push(e.cause || e.message),
    ),
    beforeParse(w) {
      w.localStorage.setItem(calendarKey, JSON.stringify(calendar));
      w.localStorage.setItem(englishKey, JSON.stringify(english));
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    },
  });
  const w = dom.window;
  const q = (s) => w.document.querySelector(s);
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  const click = (s) => {
    const el = q(s);
    assert.ok(el, s);
    el.click();
    assert.deepEqual(errors, []);
  };
  const act = (a, id) =>
    click(
      '[data-a="progress-' + a + '"]' + (id ? '[data-id="' + id + '"]' : ""),
    );
  act("open");
  return {
    q,
    click,
    act,
    w,
    read: () => JSON.parse(w.localStorage.getItem(calendarKey)),
  };
}
test("viewing an empty report is read-only and date controls return to the calendar", (t) => {
  const { q, click, act, read } = open(t);
  assert.equal(q(".tabs .active").textContent, "Прогрес");
  assert.equal(q(".time-number b").textContent, "00:00:00");
  assert.equal(q('[data-course="book"] td:last-child').textContent, "—");
  act("mode", "day");
  act("prev");
  assert.ok(q("[data-a=progress-now]"));
  act("now");
  act("mode", "month");
  act("next");
  act("mode", "goal");
  assert.equal(q("[data-a=progress-prev]"), null);
  assert.deepEqual(read(), { blank: true });
  act("calendar");
  assert.ok(q(".plan"));
  click("[data-a=progress-open]");
  click('[data-course="en"] button');
  assert.ok(q(".language"));
});
test("plan changes are saved, reversible, and never overwrite existing time or marks", (t) => {
  const calendar = {
    blank: true,
    ["d." + now]: [session],
    ["seconds." + now + "~a"]: 600,
    maps: { marks: { book: { fetch: now } } },
  };
  const { q, act, read } = open(t, calendar);
  act("mode", "day");
  assert.equal(q('[data-group="js"] th b').textContent, "00:10:00");
  assert.equal(q('[data-course="book"] .has-gain').textContent, "+0,57%");
  assert.equal(q('[data-course="book"] td:last-child').textContent, "+100%");
  act("goal");
  q("#progressGoal input").value = add(now, 1);
  q("#progressGoal").requestSubmit();
  assert.equal(q('[data-course="book"] td:last-child').textContent, "—");
  assert.deepEqual(read(), { ...calendar, goalStart: add(now, 1) });
  const b = open(t, read());
  b.act("goal");
  assert.equal(b.q("#progressGoal input").value, add(now, 1));
  b.act("reset");
  assert.deepEqual(b.read(), calendar);
});
test("activity links open the exact topic and count practice independently", (t) => {
  const { q, act, click } = open(t, {
    blank: true,
    maps: { practice: { book: { closure: now } } },
  });
  assert.equal(
    q('[data-course="book"] [data-label="Практика"]').textContent,
    "1",
  );
  assert.equal(
    q('[data-course="book"] [data-label="Приріст"]').textContent,
    "0%",
  );
  act("log");
  assert.match(q(".progress-item").textContent, /Практика/);
  act("item");
  assert.ok(q('[data-a="map-practice"][data-id="closure"]'));
  click(".topic-panel [data-a=map-check]");
  act("open");
  assert.equal(q("[data-course=book] .has-gain").textContent, "+0,57%");
  act("log");
  assert.equal(q("dialog").querySelectorAll(".progress-item").length, 2);
});
test("English lesson results come from the current profile and respond to guest tab updates", (t) => {
  const english = {
    finished: {
      1: { date: now, total: 14, correct: 13, seed: 7, remaining: [] },
    },
  };
  const { w, q, act } = open(t, undefined, english);
  assert.equal(
    q('[data-course=en] [data-label="Практика"]').textContent,
    "13 / 14",
  );
  w.dispatchEvent(new w.StorageEvent("storage", { key: englishKey }));
  assert.ok(q(".progress-page"));
  act("log");
  act("item");
  assert.match(q(".en-end h2").textContent, /13 з 14/);
});
test("active clock updates both total and subject without counting paused time twice", (t) => {
  const start = new Date(now + "T12:00:00").valueOf();
  const { w, q, click, act } = open(t, {
    blank: true,
    ["d." + now]: [session],
    ["seconds." + now + "~a"]: 10,
    active: { ref: now + "~a", start },
  });
  w.Date.now = () => start + 30000;
  act("mode", "day");
  w.Date.now = () => start + 35000;
  w.eval("tick()");
  for (const selector of [".time-number b", "[data-group=js] th b"])
    assert.equal(q(selector).textContent, "00:00:45");
  click(".tools .running");
  assert.equal(q(".time-number b").textContent, "00:00:45");
  act("prev");
  assert.equal(q(".time-number b").textContent, "00:00:00");
});

test("chart buckets drill down to the selected day and its calendar, including time above plan", (t) => {
  const { act, q, w } = open(t, {
    blank: true,
    ["d." + now]: [session],
    ["seconds." + now + "~a"]: 10800,
  });
  const count = () => w.document.querySelectorAll(".time-bar").length;
  assert.equal(count(), 7);
  const col = q(".time-bar.present");
  assert.match(col.title, /03:00:00/);
  assert.ok(
    parseFloat(col.querySelector(".recorded").style.height) >
      parseFloat(col.querySelector(".budget").style.height),
  );
  act("mode", "goal");
  assert.equal(count(), 6);
  act("mode", "month");
  assert.ok(count() >= 4 && count() <= 6);
  q(".time-bar.present").click();
  act("day", now);
  assert.equal(q(".time-number b").textContent, "03:00:00");
  assert.ok(q(".daily-bars"));
  act("calendar");
  assert.equal(q(".taskinfo").dataset.id, now + "~a");
});
test("the chart catches up after a minute tick and leaves keyboard focus intact", (t) => {
  const start = new Date(now + "T00:00:00").valueOf();
  const { q, w, act } = open(t, {
    blank: true,
    ["d." + now]: [session],
    active: { ref: now + "~a", start },
  });
  w.Date.now = () => start + 55000;
  act("mode", "week");
  q(".time-bar.present").focus();
  w.Date.now = () => start + 135000;
  w.eval("tick()");
  w.eval("tick()");
  assert.match(q(".time-bar.present").title, /00:02:15/);
  assert.equal(w.document.activeElement, q(".time-bar.present"));
});
test("preview shows the full time budget without saving and excludes gym", (t) => {
  const { act, q, read, w } = open(t, {
    blank: true,
    ["d." + now]: [session, { ...session, id: "g", k: "gym", len: 50 }],
  });
  act("goal");
  assert.match(q("#goalDates").textContent, /JavaScript1 год 30 хв/);
  assert.doesNotMatch(q("#goalDates").textContent, /Спортзал/);
  q("#progressGoal input").value = add(now, 1);
  q("#progressGoal input").dispatchEvent(
    new w.Event("input", { bubbles: true }),
  );
  assert.match(q("#goalDates").textContent, /Додай заняття/);
  q("dialog [data-a=close]").click();
  assert.equal(read().goalStart, undefined);
});
test("an empty profile can set a recurring schedule from progress", (t) => {
  const { q, click } = open(t);
  click("[data-a=template]");
  click("[data-a=tmplAdd]");
  q("#edit").requestSubmit();
  click(".actions [data-a=close]");
  assert.ok(q(".time-bar"));
  assert.match(q(".time-number").textContent, /1 год/);
});
