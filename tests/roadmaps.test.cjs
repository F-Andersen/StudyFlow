const test = require("node:test");
const assert = require("node:assert/strict");
const { catalog, totals } = require("../src/roadmaps/topics.js");
const chapters = require("../src/roadmaps/chapters.json");
const paths = catalog(chapters);
test("five independent paths use stable topic ids and existing book anchors", () => {
  assert.deepEqual(
    paths.map((p) => p.topics.length),
    [16, 28, 175, 12, 12],
  );
  const anchors = new Set(chapters.map((row) => row[0]));
  for (const p of paths) {
    const ids = new Set();
    for (const item of p.topics) {
      assert.match(item.id, /^[a-z0-9_-]+$/i);
      assert.ok(!ids.has(item.id));
      ids.add(item.id);
      assert.ok(item.title.trim() && item.title !== "libs:");
      if (item.book) assert.ok(anchors.has(item.book), item.book);
      if (item.url) assert.equal(new URL(item.url).protocol, "https:");
    }
  }
});
test("the mapping starts at the basics and tracks completed topics independently of time", () => {
  const path = paths[1];
  assert.equal(path.topics[0].book, "intro");
  assert.ok(
    path.topics.findIndex((t) => t.book === "variables") <
      path.topics.findIndex((t) => t.book === "promise-basics"),
  );
  const marks = {
    Introduction: "2026-12-03",
    Functions: "2026-12-04",
    obsolete: "2026-12-04",
  };
  const s = totals(path, marks, "2026-12-04");
  assert.deepEqual(
    [s.count, s.today, s.pct, s.next.id],
    [2, 1, 7, "Grammar_and_types"],
  );
  const all = Object.fromEntries(path.topics.map((t) => [t.id, "2026-12-03"]));
  assert.equal(totals(path, all, "2026-12-04").pct, 100);
  assert.equal(totals(path, all, "2026-12-04").next, undefined);
});
