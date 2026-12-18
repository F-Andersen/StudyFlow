const { test } = require("node:test");
const assert = require("node:assert/strict");
const { interval, report } = require("../src/progress/metrics");
const { week, defaults } = require("../src/calendar");
const today = "2026-12-18";
const topics = [
  { id: "x", title: "Variables" },
  { id: "y", title: "Types" },
];
const paths = ["js", "mdn", "book"].map((id) => ({
  id,
  k: "js",
  name: id,
  topics,
}));
const entry = (k, len, mapId) => ({ k, len, id: k + "-" + len, mapId });
function run(opts = {}) {
  const db = opts.db ?? {};
  return report({
    db,
    paths,
    today,
    anchor: today,
    mode: "day",
    lessons: [
      { id: 1, title: "Hello" },
      { id: 2, title: "Hi" },
    ],
    finished: {},
    plan: (s) => db["d." + s] || [],
    seconds: (ref) => db["seconds." + ref] || 0,
    done: (s, e) => !!db["done." + s + "." + e.id],
    ...opts,
  });
}
test("report boundaries are calendar dates across leap days, clock changes and year ends", () => {
  assert.deepEqual(interval("2027-01-01", "week"), {
    from: "2026-12-28",
    until: "2027-01-04",
  });
  assert.deepEqual(interval("2028-02-29", "month"), {
    from: "2028-02-01",
    until: "2028-03-01",
  });
  const r = run({
    mode: "goal",
    db: { goalStart: "2026-08-31" },
    plan: (s) => [entry("js", 10)],
  });
  assert.equal(r.bars.length, 6);
  assert.equal(r.goal.until, "2027-02-28");
  assert.equal(r.total.sessions, 181);
  assert.equal(r.groups[0].rows[0].expected, 100);
  const october = run({
    mode: "month",
    anchor: "2026-10-25",
    plan: (s) => [entry("js", 1)],
  });
  assert.deepEqual(
    october.bars.map((b) => b.planned),
    [4, 7, 7, 7, 6],
  );
});
test("one JS timer feeds three independent maps and gym time never counts as study", () => {
  const db = {
    ["d." + today]: [entry("js", 90, "book"), entry("gym", 50)],
    ["seconds." + today + "~js-90"]: 27,
    ["seconds." + today + "~gym-50"]: 3600,
    ["done." + today + ".js-90"]: true,
    maps: {
      marks: { book: { x: today, removed: today } },
      practice: { mdn: { x: today } },
    },
  };
  const r = run({ db });
  assert.equal(r.total.spent, 27);
  assert.equal(r.total.planned, 90);
  assert.equal(r.total.done, 1);
  assert.equal(r.total.sessions, 1);
  assert.equal(r.total.gained, 1);
  assert.equal(r.total.practice, 1);
  assert.deepEqual(
    r.groups[0].rows.map((row) => [row.gain, row.practice]),
    [
      [0, 0],
      [0, 1],
      [50, 0],
    ],
  );
  assert.equal(r.bars[0].spent, 27);
  assert.equal(r.activity.length, 2);
});
test("planned gain weights remaining topics by actual schedule including one-day exceptions", () => {
  const db = {
    goalStart: today,
    ["d." + today]: [entry("js", 30)],
    "d.2026-12-19": [entry("js", 90)],
    "d.2027-06-18": [entry("js", 80)],
    maps: { marks: { js: { y: "2026-10-01" } } },
  };
  const r = run({ db });
  const [web, mdn] = r.groups[0].rows;
  assert.equal(web.pct, 50);
  assert.equal(web.gain, 0);
  assert.equal(web.expected, 12.5);
  assert.equal(mdn.expected, 25);
  assert.equal(r.groups[1].rows[0].expected, null);
  assert.equal(run({ db, anchor: "2026-12-20" }).groups[0].rows[0].expected, 0);
  assert.equal(
    run({ db, anchor: "2027-06-18" }).groups[0].rows[0].expected,
    null,
  );
});
test("historical reports exclude later marks and keep English first results separate from manual practice", () => {
  const db = {
    maps: {
      marks: { js: { x: "2026-12-10", y: today } },
      practice: { js: { x: "2026-12-11" } },
    },
  };
  const finished = {
    1: {
      date: today,
      correct: 14,
      total: 14,
      firstResult: { date: "2026-12-10", correct: 9, total: 14 },
    },
    2: { date: today, total: 14, correct: 10 },
  };
  const r = run({ db, finished, mode: "week", anchor: "2026-12-08" });
  assert.equal(r.goal.from, "2026-12-10");
  assert.equal(r.groups[0].rows[0].count, 1);
  assert.equal(r.total.gained, 2);
  assert.equal(r.total.practice, 1);
  assert.equal(r.total.correct, 9);
  assert.equal(r.total.exercises, 14);
  assert.deepEqual(
    r.activity.map((a) => a.date),
    ["2026-12-11", "2026-12-10", "2026-12-10"],
  );
  const now = run({ db, finished });
  assert.equal(now.total.correct, 10);
  assert.equal(now.groups[1].rows[0].count, 2);
});
test("custom courses own only linked hours, deleted courses retain their time in other", () => {
  const db = {
    ["d." + today]: [
      entry("other", 10, "own-a"),
      entry("other", 30, "deleted"),
      entry("other", 50),
    ],
    maps: { marks: { "own-a": { x: today } } },
  };
  const r = run({
    db,
    paths: [{ id: "own-a", name: "Docker", k: "other", custom: true, topics }],
  });
  assert.deepEqual(
    r.groups.map((g) => [g.id, g.planned]),
    [
      ["own-a", 10],
      ["en", 0],
      ["other", 80],
    ],
  );
  assert.equal(r.total.planned, 90);
  assert.equal(r.groups[0].rows[0].gain, 50);
});
test("goal start uses first study activity, ignoring empty dates, gym, and unstarted templates", () => {
  const db = {
    "d.2026-10-01": [entry("gym", 10)],
    "seconds.2026-10-01~gym-10": 30,
    "d.2026-11-09": [],
    "d.2026-12-01": [entry("js", 5)],
    "seconds.2026-12-01~js-5": 45,
  };
  const r = run({ db });
  assert.equal(r.goal.from, "2026-12-01");
  const empty = Object.freeze({ blank: true });
  const blank = run({ db: empty });
  assert.equal(blank.goal.from, today);
  assert.equal(blank.total.spent, 0);
  assert.equal(blank.groups[0].rows[0].expected, null);
  const weekly = run({ plan: (s) => defaults[week(s)], mode: "week" });
  assert.equal(weekly.total.planned, 1055);
  assert.equal(weekly.total.gained, 0);
  assert.equal(weekly.total.spent, 0);
  assert.equal(weekly.bars.length, 7);
});
