const { test, before } = require("node:test");
const assert = require("node:assert/strict");
let merge;
before(async () => {
  merge = (await import("../sync/merge.mjs")).mergeProgress;
});
const empty = { calendar: {}, english: {} };
const snap = (calendar, english = {}) => ({ calendar, english });
const day = "2026-12-19",
  key = "d." + day;
const slot = (k, time, id = "w51") => ({ id, k, time, len: 60 });
test("web on the Mac and Python and AI on the PC join under independent topic IDs without losing notes", () => {
  const mac = snap(
    {
      blank: true,
      maps: { marks: { js: { git: day } }, notes: { mdn: { intro: "JS" } } },
    },
    { finished: { 1: { date: day } } },
  );
  const pc = snap(
    {
      blank: true,
      maps: {
        marks: { py: { first: day }, ai: { vectors: day } },
        practice: { py: { first: day } },
      },
    },
    { finished: { 2: { date: day } } },
  );
  const { progress, conflicts } = merge(empty, mac, pc);
  assert.deepEqual(conflicts, []);
  assert.deepEqual(Object.keys(progress.calendar.maps.marks).sort(), [
    "ai",
    "js",
    "py",
  ]);
  assert.deepEqual(progress.calendar.maps.practice, pc.calendar.maps.practice);
  assert.deepEqual(progress.calendar.maps.notes, mac.calendar.maps.notes);
  assert.deepEqual(Object.keys(progress.english.finished), ["1", "2"]);
  assert.deepEqual(merge(progress, progress, progress), {
    progress,
    conflicts: [],
  });
});
test("a shared slot ID on two devices keeps times, note, completion and active timer attached to the original subject", () => {
  const ref = day + "~w51";
  const a = snap({ [key]: [slot("js", "10:00")], ["seconds." + ref]: 600 });
  const b = snap({
    [key]: [slot("py", "14:00")],
    ["seconds." + ref]: 900,
    ["note." + ref]: "API",
    ["done." + day + ".w51"]: true,
    active: { ref, start: 5 },
  });
  const result = merge(empty, a, b);
  const c = result.progress.calendar;
  assert.deepEqual(result.conflicts, []);
  assert.equal(c[key].length, 2);
  assert.equal(c["seconds." + ref], 600);
  assert.equal(c["seconds." + ref + "-py"], 900);
  assert.equal(c["note." + ref + "-py"], "API");
  assert.equal(c["done." + day + ".w51-py"], true);
  assert.equal(c.active.ref, ref + "-py");
  assert.equal(b.calendar[key][0].id, "w51");
});
test("same note requires a choice and resolution keeps unrelated edits on both sides", () => {
  const base = snap({ maps: { notes: { mdn: { intro: "before" } } } });
  const a = snap({ maps: { notes: { mdn: { intro: "mac", x: "one" } } } });
  const b = snap({ maps: { notes: { mdn: { intro: "pc", y: "two" } } } });
  const result = merge(base, a, b);
  assert.deepEqual(result.conflicts, [
    {
      path: ["calendar", "maps", "notes", "mdn", "intro"],
      local: "mac",
      remote: "pc",
    },
  ]);
  for (const choice of ["local", "remote"]) {
    assert.deepEqual(
      merge(base, a, b, choice).progress.calendar.maps.notes.mdn,
      { x: "one", y: "two", intro: choice === "local" ? "mac" : "pc" },
    );
  }
});
test("a deletion stays deleted when the other device only adds a different mark", () => {
  const base = snap({ maps: { marks: { js: { git: day } } } });
  const a = snap({ maps: { marks: { js: {} } } });
  const b = snap({ maps: { marks: { js: { git: day, dom: day } } } });
  assert.deepEqual(merge(base, a, b).progress.calendar.maps.marks.js, {
    dom: day,
  });
});
test("different lessons and non-overlapping subjects merge but collisions and competing timers are explicit", () => {
  const a = snap({
    [key]: [slot("js", "10:00", "a")],
    active: { ref: "a", start: 1 },
  });
  const b = snap({
    [key]: [slot("py", "10:20", "b")],
    active: { ref: "b", start: 2 },
  });
  const result = merge(empty, a, b);
  assert.equal(result.conflicts.length, 2);
  assert.deepEqual(result.progress.calendar[key], a.calendar[key]);
  const c = snap({
    "rules.1": [{ from: day, slots: [slot("js", "10:00", "1")] }],
  });
  const d = snap({
    "rules.1": [{ from: day, slots: [slot("ai", "17:00", "2")] }],
  });
  assert.equal(
    merge(empty, c, d).progress.calendar["rules.1"][0].slots.length,
    2,
  );
});
test("deleting a session while the other machine added time requires review; no orphan timer is left", () => {
  const ref = day + "~w51",
    base = snap({ [key]: [slot("js", "10:00")] });
  const a = snap({ [key]: [] });
  const b = snap({
    ...base.calendar,
    ["seconds." + ref]: 401,
    ["note." + ref]: "DOM",
    active: { ref, start: 8 },
  });
  assert.equal(merge(base, a, b).conflicts.length, 1);
  assert.deepEqual(merge(base, a, b, "remote").progress, b);
  assert.deepEqual(merge(base, a, b, "local").progress, a);
  assert.equal(b.calendar[key][0].tracking, undefined);
});
test("choosing an overlapping session keeps independent appointments on the same day", () => {
  const a = snap({ [key]: [slot("js", "10:00", "first")] });
  const b = snap({
    [key]: [slot("ai", "10:30", "second"), slot("py", "18:00", "last")],
    ["seconds." + day + "~second"]: 300,
    ["seconds." + day + "~last"]: 1200,
  });
  const c = merge(empty, a, b, "local").progress.calendar;
  assert.deepEqual(
    c[key].map((e) => e.id),
    ["first", "last"],
  );
  assert.equal(c["seconds." + day + "~second"], undefined);
  assert.equal(c["seconds." + day + "~last"], 1200);
});
test("notes and time for the same appointment can be edited independently", () => {
  const ref = day + "~w51",
    base = snap({ [key]: [slot("js", "10:00")] });
  const a = snap({ ...base.calendar, ["seconds." + ref]: 201 });
  const b = snap({ ...base.calendar, ["note." + ref]: "Functions" });
  const merged = merge(base, a, b);
  assert.equal(merged.conflicts.length, 0);
  assert.deepEqual(merged.progress, snap({ ...a.calendar, ...b.calendar }));
});
