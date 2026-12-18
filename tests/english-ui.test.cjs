const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const E = require("../src/english/engine.js");
const course = require("../src/english/course.json");
const { monday, day } = require("../src/calendar");
const englishKey = "studyflow.english.v1";
const calKey = "studyflow.calendar.v1";
let html;
before(async () => {
  html = (await import("../scripts/build.mjs")).build();
});
function load(t, saved = {}, setup = () => {}) {
  const errors = [];
  const dom = new JSDOM(html, {
    url: "https://test.studyflow.local/",
    runScripts: "dangerously",
    virtualConsole: new VirtualConsole().on("jsdomError", (e) =>
      errors.push(e.cause || e.detail || e),
    ),
    beforeParse(w) {
      for (const [k, v] of Object.entries(saved))
        w.localStorage.setItem(k, JSON.stringify(v));
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      setup(w);
    },
  });
  const w = dom.window,
    doc = w.document;
  const q = (s) => doc.querySelector(s);
  const click = (s) => {
    const el = q(s);
    assert.ok(
      el,
      s +
        " is missing at " +
        doc.querySelector("main").textContent.trim().slice(0, 100),
    );
    el.click();
    assert.deepEqual(errors, []);
  };
  const act = (n, id) =>
    click(
      '[data-a="en-' + n + '"]' + (id == null ? "" : '[data-id="' + id + '"]'),
    );
  const read = (k = englishKey) => JSON.parse(w.localStorage.getItem(k));
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  return { w, q, click, act, read };
}
test("English folder opens from calendar. Interrupted lesson reloads without losing scheduled time", (t) => {
  const a = load(t);
  a.click('[data-a="pick"][data-id="' + monday(day(new Date())) + '"]');
  a.click(".plan .task:has(.en) .round");
  assert.match(a.q(".wordface").textContent, /Hello/);
  a.act("flip");
  a.act("rate", "no");
  const s = a.read(),
    c = a.read(calKey);
  assert.equal(s.attempts[1].index, 1);
  assert.equal(s.ratings["1.1"].level, -1);
  assert.ok(c.active.ref);
  const b = load(t, { [englishKey]: s, [calKey]: c });
  b.act("course");
  b.act("learn", 1);
  assert.match(b.q(".wordface").textContent, /Good morning/);
  assert.equal(b.read(calKey).active.ref, c.active.ref);
});
test("finish a full lesson, retry a mistake and keep its original score and calendar entry", (t) => {
  const { q, click, act, read } = load(t);
  const s = monday(day(new Date()));
  click('[data-a="pick"][data-id="' + s + '"]');
  click(".plan .task:has(.en) .round");
  const ref = read(calKey).active.ref;
  const tasks = E.buildTasks(course[0], read().attempts[1].seed);
  for (const [idx, task] of tasks.entries()) {
    assert.equal(read().attempts[1].index, idx);
    if (task.type === "card") {
      act("flip");
      act("rate", "yes");
      continue;
    }
    if (task.options) {
      const n = task.options.indexOf(task.answer);
      act("choice", idx === 9 ? (n + 1) % 3 : n);
    }
    if (task.type === "spell") {
      q("#spellInput").value = task.answer.toLowerCase();
      q("#spellForm").requestSubmit();
    }
    if (task.type === "order") {
      for (const word of task.answer.split(" "))
        act("add", task.pieces.indexOf(word));
      act("order");
    }
    if (task.type === "speak") act("sample");
    act("next");
  }
  assert.equal(read().finished[1].correct, 13);
  assert.equal(read().finished[1].total, 14);
  assert.equal(read(calKey).active, undefined);
  assert.equal(read(calKey)["done." + ref.replace("~", ".")], true);
  act("retry");
  act("choice", tasks[9].options.indexOf(tasks[9].answer));
  act("next");
  assert.equal(read().finished[1].remaining.length, 0);
  assert.equal(read().finished[1].correct, 13);
  act("calendar");
  assert.ok(q(".checked .en"));
});
test("saved words, filters and review are interactive", (t) => {
  const { w, q, act, read } = load(t);
  act("course");
  act("dictionary");
  q("#findWords").value = "привіт";
  q("#findWords").dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal(q("#wordcount").textContent, "1");
  act("star", "1.1");
  act("filter", "stars");
  act("review");
  act("flip");
  act("rate", "no");
  assert.equal(read().ratings["1.1"].level, -1);
  act("course");
  act("review", "due");
  act("flip");
  act("rate", "yes");
  assert.equal(read().ratings["1.1"].level, 0);
  act("course");
  act("sounds");
  assert.ok(
    q(".phonics").textContent.includes("Наголос") ||
      q(".phonics").textContent.includes("наголос"),
  );
});
test("no local voice reveals a text alternative without counting it as unaided listening", (t) => {
  const state = E.blank();
  state.attempts[1] = { ...E.newAttempt(30), index: 11 };
  const { q, act, read } = load(t, { [englishKey]: state });
  act("course");
  act("learn", 1);
  act("say");
  assert.ok(q(".question"));
  const task = E.buildTasks(course[0], 30)[11];
  act("choice", task.options.indexOf(task.answer));
  assert.ok(q(".feedback.assisted"));
  assert.equal(read().attempts[1].responses[11].correct, false);
});
test("playback prioritizes local UK voice, respects selected rate, no microphone on load", (t) => {
  let voice,
    utterances = 0;
  const { act } = load(t, {}, (w) => {
    w.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    w.speechSynthesis = {
      cancel() {},
      getVoices() {
        return [
          { lang: "en-US", localService: true },
          { lang: "en-GB", localService: false },
          { lang: "en-GB", localService: true },
        ];
      },
      speak(u) {
        voice = u;
        utterances++;
      },
    };
  });
  act("course");
  act("learn", 1);
  act("speed");
  assert.equal(utterances, 0);
  act("say");
  assert.equal(voice.lang, "en-GB");
  assert.equal(voice.voice.localService, true);
  assert.equal(voice.text, "Hello");
  assert.equal(voice.rate, 0.65);
});
test("a spelling draft and requested hint survive work interruptions", (t) => {
  const state = E.blank();
  const tasks = E.buildTasks(course[0], 14);
  const i = tasks.findIndex((t) => t.type === "spell");
  state.attempts[1] = { ...E.newAttempt(14), index: i };
  const a = load(t, { [englishKey]: state });
  a.act("course");
  a.act("learn", 1);
  a.q("#spellInput").value = "in progress";
  a.q("#spellInput").dispatchEvent(new a.w.Event("input", { bubbles: true }));
  a.act("hint");
  const b = load(t, { [englishKey]: a.read() });
  b.act("course");
  b.act("learn", 1);
  assert.equal(b.q("#spellInput").value, "in progress");
  b.q("#spellInput").value = tasks[i].answer;
  b.q("#spellForm").requestSubmit();
  assert.ok(b.q(".feedback.assisted"));
});
test("completed lessons open the saved result, remaining mistakes persist during retry", (t) => {
  const state = E.blank(),
    seed = 7;
  state.finished[1] = { correct: 12, total: 14, seed, remaining: [9, 10] };
  const a = load(t, { [englishKey]: state });
  a.act("course");
  a.act("result", 1);
  a.act("retry");
  const task = E.buildTasks(course[0], seed)[9];
  a.act("choice", task.options.indexOf(task.answer));
  a.act("next");
  a.act("course");
  a.act("result", 1);
  assert.deepEqual(a.read().finished[1].remaining, [10]);
  assert.equal(a.read().finished[1].correct, 12);
  a.act("learn", 1);
  assert.equal(a.q(".wordtitle strong").textContent, "Hello");
});

function speakingLesson(t) {
  const state = E.blank();
  const index = E.buildTasks(course[0], 7).findIndex((q) => q.type === "speak");
  state.attempts[1] = { ...E.newAttempt(7), index };
  const mic = { active: false, revoked: [] };
  const page = load(t, { [englishKey]: state }, (w) => {
    w.navigator.mediaDevices = {
      async getUserMedia() {
        mic.active = true;
        return {
          getTracks: () => [
            {
              stop() {
                mic.active = false;
              },
            },
          ],
        };
      },
    };
    w.MediaRecorder = class {
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable({ data: new w.Blob(["audio"]) });
        w.queueMicrotask(() => this.onstop());
      }
    };
    w.URL.createObjectURL = () => "blob:recording";
    w.URL.revokeObjectURL = (url) => mic.revoked.push(url);
    w.HTMLMediaElement.prototype.pause = () => {};
  });
  page.click('[data-a="pick"][data-id="' + monday(day(new Date())) + '"]');
  page.click(".plan .task:has(.en) .round");
  return { ...page, mic };
}

test("pausing the calendar timer during a dialogue releases the microphone", async (t) => {
  const { mic, act, q, click } = speakingLesson(t);
  assert.equal(mic.active, false);
  act("record");
  await new Promise(setImmediate);
  assert.equal(mic.active, true);
  click('header [data-a="start"]');
  assert.equal(mic.active, false);
  await new Promise(setImmediate);
  assert.equal(q("#playback audio"), null);
  assert.equal(q('[data-a="en-record"]').disabled, false);
});

test("a voice sample is available only for the current question", async (t) => {
  const { mic, act, q } = speakingLesson(t);
  act("record");
  await new Promise(setImmediate);
  act("record");
  await new Promise(setImmediate);
  assert.equal(mic.active, false);
  assert.equal(q("#playback audio").src, "blob:recording");
  act("sample");
  act("next");
  assert.deepEqual(mic.revoked, ["blob:recording"]);
  assert.equal(q("#playback audio"), null);
});
test("replays preserve the date and graded score of the original completed lesson", (t) => {
  const state = E.blank(),
    seed = 7;
  const first = { date: "2021-01-02", correct: 9, total: 14 };
  state.finished[1] = { ...first, seed, remaining: [] };
  for (let i = 0; i < 2; i++) {
    const tasks = E.buildTasks(course[0], seed);
    assert.equal(tasks.at(-1).type, "speak");
    state.attempts[1] = { ...E.newAttempt(seed), index: tasks.length - 1 };
    const a = load(t, { [englishKey]: state, [calKey]: { blank: true } });
    a.act("course");
    a.act("learn", 1);
    a.act("sample");
    a.act("next");
    state.finished = a.read().finished;
    assert.equal(state.finished[1].date, day(new Date()));
    assert.deepEqual(state.finished[1].firstResult, first);
  }
});
