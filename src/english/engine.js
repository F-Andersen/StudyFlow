// Pure course logic. Browser and native clients supply dates, storage and media.
const EnglishEngine = (() => {
  const stages = [
    { name: "Слова й вимова", minutes: 6, icon: "layers" },
    { name: "Граматика", minutes: 4, icon: "book" },
    { name: "Аудіювання", minutes: 4, icon: "head" },
    { name: "Практика письма", minutes: 6, icon: "edit" },
    { name: "Розмова", minutes: 5, icon: "mic" },
  ];
  function normalize(s) {
    return String(s)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[ʼ’‘]/g, "'")
      .replace(/[.!?,:;]/g, "")
      .trim()
      .replace(/\s+/g, " ");
  }
  function shuffled(input, seed) {
    let a = input.slice();
    for (let j = a.length - 1; j > 0; j--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      let pos = seed % (j + 1);
      [a[pos], a[j]] = [a[j], a[pos]];
    }
    return a;
  }
  function listenTask(item, choices, seed) {
    const others = shuffled(
      choices.filter((x) => x.ua !== item.ua),
      seed,
    ).slice(0, 3);
    return {
      type: "listen",
      item,
      options: shuffled([item.ua, ...others.map((w) => w.ua)], seed + 117),
      answer: item.ua,
      stage: 2,
    };
  }
  function arrange(item, seed) {
    const original = item.en.split(" ");
    const pieces = shuffled(original, seed);
    if (pieces.join(" ") === item.en) pieces.push(pieces.shift());
    return { type: "order", stage: 3, item, pieces, answer: item.en };
  }
  function buildTasks(lesson, seed) {
    const words = shuffled(lesson.words, seed);
    return [
      ...lesson.words.map((item) => ({ stage: 0, type: "card", item })),
      { stage: 1, type: "rule" },
      ...lesson.examples.map((item, i) => ({
        stage: 1,
        type: "grammar",
        item,
        answer: item.options[0],
        options: shuffled(item.options, seed + i * 5),
      })),
      ...words.slice(0, 4).map((w, i) => listenTask(w, words, seed + i)),
      ...lesson.dialogue.map((d, i) =>
        listenTask(
          d.question,
          lesson.dialogue.flatMap((x) => [x.answer, x.question]),
          seed + 11 + i,
        ),
      ),
      ...words
        .slice(4)
        .map((item) => ({ type: "spell", stage: 3, item, answer: item.en })),
      ...lesson.examples.map((item, i) => arrange(item, seed + 21 + i)),
      ...lesson.dialogue.map(({ question, answer }) => ({
        stage: 4,
        type: "speak",
        item: question,
        sample: answer,
      })),
    ];
  }
  function newAttempt(seed) {
    return { seed, index: 0, responses: {} };
  }
  function evaluate(task, value, hint = false) {
    if (task.answer == null) return null;
    return !hint && normalize(value) === normalize(task.answer);
  }
  function result(tasks, attempt) {
    let correct = 0,
      total = 0;
    const missed = [];
    tasks.forEach((task, i) => {
      if (task.answer == null) return;
      const record = attempt.responses[i];
      if (!record) return;
      total++;
      if (record.correct) correct++;
      else missed.push(i);
    });
    return { correct, total, missed };
  }
  function schedule(prior, known, day) {
    const intervals = [1, 3, 7, 14, 30];
    const level = known
      ? Math.min((prior?.level ?? -1) + 1, intervals.length - 1)
      : -1;
    return { level, due: known ? day + intervals[level] : day };
  }
  function dueWords(words, ratings, day) {
    return words
      .filter((w) => ratings[w.id]?.due <= day)
      .sort(
        (a, b) =>
          ratings[a.id].level - ratings[b.id].level ||
          ratings[a.id].due - ratings[b.id].due,
      );
  }
  function activeLesson(lessons, state) {
    const a = lessons.find((l) => l.id === state.last && state.attempts[l.id]);
    return a || lessons.find((l) => !state.finished[l.id]) || lessons[0];
  }
  function blank() {
    return {
      attempts: {},
      finished: {},
      stars: {},
      ratings: {},
      last: 1,
      speed: 0.85,
    };
  }
  return {
    stages,
    normalize,
    shuffled,
    buildTasks,
    newAttempt,
    evaluate,
    result,
    schedule,
    dueWords,
    activeLesson,
    blank,
  };
})();
if (typeof module !== "undefined") module.exports = EnglishEngine;
