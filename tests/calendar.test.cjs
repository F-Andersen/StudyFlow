const test = require("node:test");
const assert = require("node:assert/strict");
const {
  add,
  monday,
  week,
  visibleDays,
  navigate,
  totalMinutes,
  defaults,
  validate,
  end,
} = require("../src/calendar.js");
test("Monday through Sunday across year boundaries", () => {
  const days = visibleDays("2027-01-03", "week");
  assert.equal(days[0], "2026-12-28");
  assert.equal(days[6], "2027-01-03");
  assert.equal(monday("2026-12-17"), "2026-12-14");
  assert.equal(week(days[0]), 0);
});
test("month covers a leap day and fills complete weeks", () => {
  const days = visibleDays("2028-02-13", "month");
  assert.ok(days.includes("2028-02-29"));
  assert.equal(days.length % 7, 0);
  assert.equal(week(days.at(-1)), 6);
  assert.equal(visibleDays("2026-11-30", "month").length, 42);
});
test("navigation clamps month ends and uses local dates across clock changes", () => {
  assert.equal(navigate("2027-01-31", "month", 1), "2027-02-28");
  assert.equal(navigate("2026-01-31", "month", -1), "2025-12-31");
  assert.equal(navigate("2026-10-25", "week", 1), "2026-11-01");
  assert.equal(add("2026-03-29", 1), "2026-03-30");
});
test("editable defaults include two workouts and a rest day without conflicts", () => {
  assert.equal(defaults.flat().filter((e) => e.k === "gym").length, 2);
  assert.equal(totalMinutes(defaults[6]), 0);
  for (const list of defaults)
    for (const entry of list)
      assert.equal(
        validate(
          entry,
          list.filter((e) => e !== entry),
        ),
        "",
      );
});
test("adjacent appointments are valid, overlaps, invalid lengths and overflow are rejected", () => {
  const entry = (time, len = 60) => ({ time, len, k: "js" });
  const list = [entry("14:00")];
  for (const t of ["13:01", "14:00", "14:59"])
    assert.ok(validate(entry(t), list));
  for (const t of ["13:00", "15:00", "23:00"])
    assert.equal(validate(entry(t), list), "");
  for (const e of [
    entry("00:00", -3),
    entry("22:65"),
    entry("23:45"),
    entry("24:00"),
    entry("10:00", 0),
  ])
    assert.ok(validate(e, []));
  assert.equal(end(entry("23:00")), "00:00");
});
