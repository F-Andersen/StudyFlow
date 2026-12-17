const { test } = require("node:test");
const assert = require("node:assert/strict");
const course = require("../src/english/course.json");
const sounds = require("../src/english/sounds.json");
test("every lesson has vocabulary, two unambiguous exercises and two complete exchanges", () => {
  assert.equal(course.length, 28);
  const ids = new Set();
  course.forEach((l, i) => {
    assert.equal(l.id, i + 1);
    assert.ok(l.words.length >= 8);
    assert.equal(l.examples.length, 2);
    assert.equal(l.dialogue.length, 2);
    assert.ok(l.rule && l.description && l.grammar && l.title);
    for (const w of l.words) {
      assert.ok(!ids.has(w.id));
      ids.add(w.id);
    }
    for (const ex of l.examples) {
      assert.equal(new Set(ex.options).size, 3);
      assert.equal(ex.prompt.replace("___", ex.options[0]), ex.en);
    }
  });
  assert.equal(ids.size, 226);
});
test("all spoken content has a British transcription and Ukrainian translation", () => {
  for (const item of [
    ...sounds,
    ...course.flatMap((l) => [
      ...l.words,
      ...l.examples,
      ...l.dialogue.flatMap((d) => [d.question, d.answer]),
    ]),
  ]) {
    assert.match(item.ipa, /[a-zəæɑʃɪʊ]/u);
    assert.match(item.ua, /[А-Яа-яєієїґІ]/u);
    assert.match(item.en, /[a-z]/i);
    assert.doesNotMatch(item.en, /[[\]<>]/);
  }
  for (const s of sounds) assert.ok(s.ipa.includes(s.symbol), s.en);
});
