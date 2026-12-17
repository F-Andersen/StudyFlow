const test = require("node:test");
const assert = require("node:assert/strict");
const course = require("../src/english/course.json");
const E = require("../src/english/engine.js");
test("all lessons cover five stages and offer a single answer for each closed task", () => {
  assert.equal(
    E.stages.reduce((n, a) => n + a.minutes, 0),
    25,
  );
  for (const lesson of course) {
    const tasks = E.buildTasks(lesson, 78);
    assert.deepEqual([...new Set(tasks.map((x) => x.stage))], [0, 1, 2, 3, 4]);
    assert.deepEqual(tasks, E.buildTasks(lesson, 78));
    assert.equal(tasks.filter((t) => t.type === "listen").length, 6);
    for (const t of tasks) {
      if (t.options)
        assert.equal(t.options.filter((s) => E.evaluate(t, s)).length, 1);
      if (t.pieces) {
        assert.notEqual(t.pieces.join(" "), t.answer);
        assert.deepEqual(t.pieces.slice().sort(), t.answer.split(" ").sort());
      }
    }
  }
});
test("input tolerates typography without hiding spelling errors or hints", () => {
  const task = { answer: "I’m fine, thank you." };
  assert.equal(E.evaluate(task, "  I'M   fine thank you!"), true);
  assert.equal(E.evaluate(task, "I'm fin thank you"), false);
  assert.equal(E.evaluate(task, task.answer, true), false);
  assert.equal(E.evaluate({ type: "card" }, "anything"), null);
});
test("a missed word becomes due now and then in one, three and seven days", () => {
  const [w, b] = course[0].words;
  let rec = E.schedule(null, false, 1);
  assert.deepEqual(E.dueWords([b, w], { [w.id]: rec }, 1), [w]);
  for (const due of [2, 5, 12, 26, 56, 86]) {
    rec = E.schedule(rec, true, rec.due);
    assert.equal(rec.due, due);
  }
  assert.equal(E.schedule(rec, false, 30).level, -1);
});
test("a saved attempt resumes by lesson id and ignores self-assessments in scoring", () => {
  const state = E.blank();
  state.finished[1] = { date: "2026-01-01" };
  assert.equal(E.activeLesson(course, state).id, 2);
  state.last = 4;
  state.attempts[4] = E.newAttempt(5);
  assert.equal(E.activeLesson(course, state).id, 4);
  const tasks = E.buildTasks(course[3], 5);
  const a = state.attempts[4];
  a.responses = {
    0: { correct: true },
    9: { correct: true },
    10: { correct: false },
  };
  assert.deepEqual(E.result(tasks, a), { correct: 1, total: 2, missed: [10] });
});
