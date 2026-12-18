const EnglishUI = (() => {
  const E = EnglishEngine,
    media = EnglishAudio,
    lessons = EnglishCourse,
    words = lessons.flatMap((l) => l.words);
  const storageKey = "studyflow.english.v1";
  let state,
    screen = "calendar",
    current = 1,
    linked = null,
    filter = "all",
    query = "",
    queue = null,
    retry = null,
    view = {};
  const sections = [
    ["course", "Курс"],
    ["dictionary", "Словник"],
    ["sounds", "Транскрипція"],
  ];
  const modules = [
    "Перші розмови",
    "Щоденні справи",
    "У місті",
    "Робота й плани",
  ];
  const icons = {
    layers: "M3 7l9-5 9 5-9 5zM3 12l9 5 9-5m-18 5 9 5 9-5",
    head: "M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v8H5q-2 0-2-2zm18 0h-4v8h2q2 0 2-2z",
    mic: "M9 5a3 3 0 1 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 1 0 14 0v-1M12 18v4",
    sound: "M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8m3-11q7 7 0 14",
    star: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  };
  Object.assign(paths, icons);
  const todayNumber = () =>
    Math.floor(Date.parse(today() + "T00:00:00Z") / 86400000);
  const due = () => E.dueWords(words, state.ratings, todayNumber());
  const active = () => E.activeLesson(lessons, state);
  const tasksFor = (lesson, attempt) => E.buildTasks(lesson, attempt.seed);
  const sound = (item, label = "", c = "pronounce") =>
    btn(
      "en-say",
      ic("sound", 20) + label,
      c,
      item.en,
      "Прослухати англійською",
    );
  const ipa = (item) =>
    `<span class="ipa" lang="en-GB">/${esc(item.ipa)}/</span>`;
  const phrase = (item) =>
    `<div class="speechline"><div><strong lang="en">${esc(item.en)}</strong> ${ipa(item)}<p>${esc(item.ua)}</p></div>${sound(item)}</div>`;
  const star = (w) =>
    ib(
      "en-star",
      "star",
      state.stars[w.id] ? "Прибрати з обраного" : "В обране",
      w.id,
      "icon fav " + (state.stars[w.id] ? "gold" : ""),
    );
  const speed = () =>
    btn(
      "en-speed",
      ic("time", 16) +
        (state.speed === 0.65
          ? "Повільно"
          : state.speed === 1
            ? "Звичайно"
            : "Помірно"),
      "soft speed",
      "",
      "Змінити швидкість вимови",
    );
  function restoreCourse() {
    try {
      return {
        ...E.blank(),
        ...JSON.parse(Accounts.read(storageKey) || "{}"),
      };
    } catch {
      return E.blank();
    }
  }
  function save() {
    try {
      Accounts.write(storageKey, state);
    } catch {
      storage = false;
      toast("У браузері неможливо зберегти результат. Не закривай сторінку.");
    }
  }
  function rate(w, known) {
    state.ratings[w.id] = E.schedule(state.ratings[w.id], known, todayNumber());
  }
  function show(page) {
    dlg.close();
    screen = page;
    view = {};
    if (page === "lesson" && !retry)
      view = { ...state.attempts[current]?.draft };
    render();
    document.documentElement.scrollTop = 0;
  }
  function nav() {
    return `<nav class="tabs" aria-label="Розділи">${btn("en-calendar", ic("cal") + "Календар", screen === "calendar" ? "active" : "")}${btn("en-course", ic("book") + "Англійська", !["calendar", "maps", "progress"].includes(screen) ? "active" : "")}${btn("map-all", ic("route") + "Дорожні карти", screen === "maps" ? "active" : "")}${btn("progress-open", ic("chart") + "Прогрес", screen === "progress" ? "active" : "")}</nav>`;
  }
  function catalog() {
    let l = active(),
      a = state.attempts[l.id],
      n = Object.keys(state.finished).length,
      unit = Math.floor((l.id - 1) / 7);
    const complete = n === lessons.length && !a;
    return `<div class="en-feature">
    <article class="hero language"><div class="kicker">${complete ? "КУРС ЗАВЕРШЕНО" : "УРОК " + pad(l.id) + " З 28"} · A1</div>
      <h2>${complete ? "Ти пройшов курс!" : esc(l.title)}</h2>
      <p>${complete ? "Повернися до першої теми або вибери урок для повторення." : esc(l.description)}</p>
      <div class="en-actions">${btn("en-learn", ic("play", 15) + (a ? "Продовжити" : complete ? "Повторити" : "Почати урок"), "primary", l.id)}
      <span class="estimate">${ic("time", 16)} 25 хв</span></div>${cat}
    </article>
    <aside class="card en-summary"><h2>Моя англійська</h2><div class="line"><strong>${n} з 28 уроків</strong><b>${Math.round((100 * n) / 28)}%</b></div>${meter(n, 28)}
    <div class="line"><p>Карток для повторення</p><b>${due().length}</b></div>
    ${due().length ? btn("en-review", ic("repeat") + "Повторити слова", "soft full", "due") : btn("en-dictionary", ic("book") + "Відкрити словник", "soft full")}
    </aside>
   </div>
   <div class="en-feature lower">
    <section class="card en-list"><h2>Програма курсу</h2>${modules
      .map((m, i) => {
        let group = lessons.slice(7 * i, 7 * i + 7);
        return `<details ${i === unit ? "open" : ""}><summary>${m}<span>${group.filter((l) => state.finished[l.id]).length} / 7 ${ic("next", 16)}</span></summary>${group.map(rowLesson).join("")}</details>`;
      })
      .join("")}</section>
    <aside><div class="card en-plan"><h2>Як проходить урок</h2>${E.stages.map((s, i) => `<div class="en-part"><i class="tile t${i}">${ic(s.icon)}</i>${s.name}<small>${s.minutes} хв</small></div>`).join("")}</div>
    <div class="card en-tip"><h3>Як читати транскрипцію?</h3><p>Знак ˈ стоїть перед наголошеним складом. Спробуй вимовити слово з першої картки.</p>${phrase(l.words[0])}${btn("en-sounds", "До звуків і прикладів", "plain")}</div></aside>
   </div>`;
  }
  function rowLesson(l) {
    const a = state.attempts[l.id],
      r = state.finished[l.id];
    return btn(
      r && !a ? "en-result" : "en-learn",
      `<i class="en-no ${r ? "passed" : ""}">${r ? ic("check", 19) : pad(l.id)}</i><span class="grow">${esc(l.title)}<small>${esc(l.grammar)}</small></span><span class="lesson-status">${a ? "Продовжити" : r ? r.correct + " / " + r.total : l.words.length + " карток"}</span>${ic("next")}`,
      "en-row",
      l.id,
    );
  }
  function dictionary() {
    return `<div class="card en-list"><div class="line wrap-en"><h2>Слова та фрази <span id="wordcount"></span></h2>${speed()}</div>
  <div class="find-line"><input id="findWords" type="search" value="${esc(query)}" placeholder="Слово або переклад" aria-label="Знайти у словнику">
   <div class="switch">${[
     ["all", "Усі"],
     ["stars", "Обрані"],
     ["due", "Повторити"],
   ]
     .map(([key, title]) =>
       btn("en-filter", title, filter === key ? "on" : "", key),
     )
     .join("")}</div>
   ${btn("en-review", ic("layers", 16) + "Картки", "primary", "filtered")}</div><div id="wordlist">${wordRows()}</div></div>`;
  }
  function filtered() {
    return (filter === "due" ? due() : words).filter(
      (w) =>
        (filter !== "stars" || state.stars[w.id]) &&
        E.normalize(w.en + " " + w.ua).includes(E.normalize(query)),
    );
  }
  function wordRows() {
    const list = filtered();
    return (
      list
        .map(
          (w) =>
            `<div class="wordrow">${star(w)}<span class="englishword" lang="en">${esc(w.en)}</span>${ipa(w)}<span class="ua">${esc(w.ua)}</span><small>Урок ${w.id.split(".")[0]}</small>${sound(w)}</div>`,
        )
        .join("") ||
      `<div class="empty">${query ? "Збігів немає. Спробуй інше слово." : filter === "stars" ? "Натисни зірочку біля слова, щоб додати його сюди." : "На сьогодні все повторено."}</div>`
    );
  }
  function sounds() {
    return `<div class="card en-list"><div class="line wrap-en"><h2>Британська вимова · IPA</h2>${speed()}</div><p>Між скісними рисками записані звуки. Кнопка динаміка відтворює слово цілком. Для озвучення потрібен англійський голос на пристрої. Акцент голосу може відрізнятися від транскрипції.</p><div class="phonics">${EnglishSounds.map((s) => `<div><div class="wordrow"><b class="symbol">${s.symbol}</b><div class="grow"><b lang="en">${s.en}</b> ${ipa(s)}<small>${s.ua}</small></div>${sound(s)}</div><p>${s.hint}</p></div>`).join("")}</div></div>`;
  }
  function page() {
    if (screen === "progress") return ProgressUI.page();
    if (screen === "maps") return Roadmaps.page();
    if (screen === "lesson") return lessonPage();
    if (screen === "finish") return summary();
    if (screen === "review") return reviewPage();
    return `<div class="toolbar englishBar"><h1>Англійська <span>A1</span></h1><div class="switch">${sections.map(([key, title]) => btn("en-" + key, title, screen === key ? "on" : "")).join("")}</div></div>${screen === "dictionary" ? dictionary() : screen === "sounds" ? sounds() : catalog()}`;
  }
  function front() {
    if (screen === "maps") return Roadmaps.attach();
    if (screen === "dictionary" && $("#wordcount"))
      $("#wordcount").textContent = filtered().length;
    if ($("#spellForm"))
      $("#spellForm").onsubmit = (ev) => {
        ev.preventDefault();
        const word = $("#spellInput").value.trim();
        if (word) grade(word);
      };
  }
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "findWords") {
      query = ev.target.value;
      $("#wordlist").innerHTML = wordRows();
      front();
    }
    if (ev.target.id === "spellInput") {
      view.text = ev.target.value;
      persistStep();
    }
  });

  function persistStep() {
    if (screen !== "lesson" || retry || !state.attempts[current]) return;
    state.attempts[current].draft = { ...view };
    save();
  }
  function practice() {
    const lesson = lessons[current - 1],
      attempt = retry ? state.finished[current] : state.attempts[current],
      tasks = tasksFor(lesson, attempt);
    const pos = retry ? retry.indices[retry.at] : attempt.index;
    return {
      lesson,
      attempt,
      tasks,
      pos,
      task: tasks[pos],
      record: retry ? retry.answer : attempt.responses[pos],
    };
  }
  function learn(n) {
    current = n;
    retry = null;
    queue = null;
    state.last = n;
    state.attempts[n] ??= E.newAttempt(Math.floor(Math.random() * 4294967296));
    save();
    show("lesson");
  }
  function card(item) {
    return `<div class="wordface"><div class="wordtitle"><strong lang="en">${esc(item.en)}</strong>${star(item)}</div>
     ${ipa(item)}${sound(item, "Послухати", "soft")}
     ${!view.reveal ? btn("en-flip", "Показати переклад", "primary") : `<h2>${esc(item.ua)}</h2><div class="en-actions">${btn("en-rate", "Ще повторити", "soft", "no")}${btn("en-rate", ic("check", 16) + "Знаю", "primary", "yes")}</div>`}</div>`;
  }
  function nextButton(label = "Далі") {
    return btn("en-next", label, "primary");
  }
  function exerciseBody({ task: t, record: r, lesson: l }) {
    const w = t.item;
    if (t.type === "card")
      return `<p>Промов слово вголос і спробуй згадати переклад.</p>${card(w)}`;
    if (t.type === "rule")
      return `<h2>${l.grammar}</h2><p class="rule">${l.rule}</p>${l.examples.map(phrase).join("")}<div class="en-actions">${nextButton("До вправ")}</div>`;
    if (t.type === "speak") {
      const canRecord =
        window.MediaRecorder && navigator.mediaDevices?.getUserMedia;
      return `<h2>Відповідай уголос</h2><p>Послухай запитання та дай власну відповідь. Потім звірся з прикладом.</p>
     <div class="bubble">${phrase(w)}</div>
     ${canRecord ? `<div class="record">${btn("en-record", ic("mic") + "Записати відповідь", "soft")}<small>До 30 секунд. Запис можна прослухати тут. Після переходу він зникне.</small><div id="playback"></div></div>` : ""}
     <div id="sample" ${view.reveal ? "" : "hidden"}><p>Один із варіантів відповіді</p>${phrase(t.sample)}<div class="en-actions">${nextButton(retry ? "Далі" : w === l.dialogue.at(-1).question ? "Завершити урок" : "Наступне запитання")}</div></div>
     ${view.reveal ? "" : btn("en-sample", "Показати приклад", "primary full")}`;
    }
    let body = "";
    if (t.type === "grammar")
      body = `<h2>Заповни пропуск</h2><div class="question"><strong lang="en">${esc(w.prompt)}</strong><p>${esc(w.ua)}</p></div>`;
    if (t.type === "listen")
      body = `<h2>Що ти почув?</h2><p>Послухай і вибери переклад українською.</p><div class="en-actions">${sound(w, "Послухати", "soft audio-btn")}${!r && !view.transcript ? `<button type="button" class="plain" id="showText" data-a="en-transcript">Показати текст</button>` : ""}</div>${view.transcript && !r ? `<div class="question">${esc(w.en)} ${ipa(w)}</div>` : ""}`;
    if (t.options)
      body += `<div class="options">${t.options
        .map((o, i) => {
          let css = "",
            label = esc(o);
          if (r) {
            if (o === t.answer) {
              css = "correct";
              label += ic("check");
            } else if (o === r.value) {
              css = "incorrect";
              label += ic("x");
            }
          }
          return `<button type="button" data-a="en-choice" data-id="${i}" class="soft ${css}" ${r ? "disabled" : ""}>${label}</button>`;
        })
        .join("")}</div>`;
    if (t.type === "spell") {
      body = `<h2>Напиши англійською</h2><p>Використай слово чи фразу з карток цього уроку.</p><div class="question"><strong>${esc(w.ua)}</strong></div>`;
      if (!r)
        body += `<form id="spellForm" class="en-actions"><input id="spellInput" placeholder="Твоя відповідь" aria-label="Твоя відповідь англійською" lang="en" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="160" required value="${esc(view.text)}"><button class="primary">Перевірити</button></form>
       <div class="line">${view.hint ? `<span class="hint">${esc(w.en[0])}… ${ipa(w)}</span>` : btn("en-hint", "Підказка", "plain")}${btn("en-skip", "Не пам’ятаю", "plain")}</div>`;
    }
    if (t.type === "order") {
      const order = view.order || [];
      body = `<h2>Склади речення</h2><p>Натискай слова в потрібному порядку. Повторний клік повертає слово.</p><div class="question">${esc(w.ua)}</div>`;
      if (!r)
        body += `<div class="wordbank picked">${order.map((n, i) => btn("en-undo", esc(t.pieces[n]), "soft", i)).join("") || "<span>Тут з’явиться речення</span>"}</div>
    <div class="wordbank">${t.pieces.map((p, n) => (order.includes(n) ? "" : btn("en-add", esc(p), "soft", n))).join("")}</div><div class="line">${btn("en-clear", "Очистити", "plain")}<button class="primary" data-a="en-order" ${order.length !== t.pieces.length ? "disabled" : ""}>Перевірити</button></div>`;
    }
    if (r) {
      const assisted =
        r.assisted && E.normalize(r.value) === E.normalize(t.answer);
      body += `<div aria-live="polite" class="feedback ${r.correct ? "correct" : assisted ? "assisted" : "incorrect"}">
      <b>${r.correct ? "Правильно!" : assisted ? "Правильно з підказкою" : "Варто повторити"}</b>
      ${!r.correct && r.value ? `<p>Твій варіант — ${esc(r.value)}</p>` : ""}${phrase(w)}
      ${!r.correct && ["order", "grammar"].includes(t.type) ? `<p>${esc(l.rule)}</p>` : ""}
    </div><div class="en-actions">${nextButton()}</div>`;
    }
    return body;
  }
  function lessonPage() {
    const context = practice(),
      { task, tasks, pos, lesson } = context;
    const sameStage = tasks.filter((q) => q.stage === task.stage);
    const n = retry ? retry.at : pos,
      N = retry ? retry.indices.length : tasks.length;
    return `<div class="toolbar englishBar">${btn("en-course", ic("book") + "До курсу", "soft")}<div class="en-actions">${speed()}${btn("en-help", ic("info", 17) + "Звуки", "soft")}</div></div>
   <div class="lesson-layout"><section class="card lesson">
   <div class="line"><span class="kicker">${retry ? "РОБОТА НАД ПОМИЛКАМИ" : E.stages[task.stage].name.toUpperCase()}</span><strong>${retry ? n + 1 : sameStage.indexOf(task) + 1} / ${retry ? N : sameStage.length}</strong></div>
   ${meter(n + 1, N)}
   <div class="exercise">${exerciseBody(context)}</div></section>
   <aside class="card en-plan"><div class="kicker">УРОК ${pad(current)} · A1</div><h2>${lesson.title}</h2>
   ${E.stages.map((s, i) => `<div class="en-part ${i === task.stage ? "here" : ""}"><i class="tile t${i}">${ic(i < task.stage && !retry ? "check" : s.icon)}</i>${s.name}<small>${s.minutes} хв</small></div>`).join("")}
   <p>${retry ? "Результат першої спроби збережено." : "Можна вийти й продовжити з цього кроку."}</p>
   ${linked ? btn("en-clock", ic(db.active?.ref === linked ? "pause" : "play", 16) + (db.active?.ref === linked ? "Пауза" : "Відновити таймер"), "soft full") : ""}</aside></div>`;
  }
  function grade(value, assisted = false) {
    const { attempt, record, task, pos } = practice();
    if (record) return;
    assisted = assisted || !!view.hint || !!view.transcript;
    const response = {
      correct: E.evaluate(task, value, assisted),
      value,
      assisted,
    };
    if (retry) retry.answer = response;
    else attempt.responses[pos] = response;
    if (!response.correct && task.item.id) rate(task.item, false);
    save();
    render();
  }
  function advance() {
    const { task, attempt, tasks, record, lesson } = practice();
    if (task.answer != null && !record) return;
    if (retry) {
      if (!record.correct) retry.remaining.push(retry.indices[retry.at]);
      retry.at++;
      // Keep misses and unattempted tasks if the user leaves mid-review.
      state.finished[current].remaining = [
        ...retry.remaining,
        ...retry.indices.slice(retry.at),
      ];
      retry.answer = null;
      if (retry.at >= retry.indices.length) {
        state.finished[current].remaining = retry.remaining;
        retry = null;
        save();
        show("finish");
        return;
      }
    } else {
      delete attempt.draft;
      attempt.index++;
      if (attempt.index === tasks.length) {
        const result = E.result(tasks, attempt);
        // Replaying a lesson updates its score, but cannot earn the same lesson twice.
        const previous = state.finished[current];
        const { date, correct, total } =
          previous?.firstResult ?? previous ?? {};
        state.finished[current] = {
          ...(date ? { firstResult: { date, correct, total } } : {}),
          ...result,
          remaining: result.missed,
          seed: attempt.seed,
          date: today(),
        };
        delete state.attempts[current];
        if (linked) finishCalendar(linked, lesson);
        linked = null;
        save();
        show("finish");
        return;
      }
    }
    save();
    show("lesson");
  }
  function summary() {
    const r = state.finished[current],
      l = lessons[current - 1];
    const n = lessons.find((x) => !state.finished[x.id]);
    const tasks = E.buildTasks(l, r.seed);
    return `<article class="card en-end"><span class="kicker">УРОК ${pad(current)} ЗАВЕРШЕНО</span><h1>${l.title}</h1>
   <h2>${r.correct} з ${r.total} без підказок з першої спроби</h2>
   ${meter(r.correct, r.total)}
   <p>У результат входять граматика, аудіювання та письмо. Діалог і картки ти оцінюєш сам.</p>
   ${r.remaining.length ? `<h3>Ще потренувати · ${r.remaining.length}</h3>${r.remaining.map((index) => phrase(tasks[index].item)).join("")}` : "<h3>Усі перевірені вправи виконано правильно.</h3>"}
   <div class="en-actions">${r.remaining.length ? btn("en-retry", "Повторити складне", "primary") : n ? btn("en-learn", "Наступний урок", "primary", n.id) : ""}${btn("en-learn", "Пройти ще раз", "soft", current)}${btn("en-course", "До курсу", "soft")}${btn("en-calendar", "Календар", "soft")}</div></article>`;
  }
  function reviewPage() {
    const w = queue.list[queue.i];
    return `<div class="en-end card"><div class="line">${btn("en-dictionary", "До словника", "soft")}${speed()}</div><h2>Повторення · ${Math.min(queue.i + 1, queue.list.length)} з ${queue.list.length}</h2>${meter(queue.i, queue.list.length)}
   ${w ? card(w) : `<p>Згадано самостійно — ${queue.known} із ${queue.list.length}. Складні слова залишилися у списку для повторення.</p>${btn("en-course", "До курсу", "primary")}`}</div>`;
  }

  function planned() {
    const current = plan(today());
    const session =
      current.find(
        (e) => e.k === "en" && db.active?.ref === today() + "~" + e.id,
      ) || current.find((e) => e.k === "en" && !done(today(), e));
    return session ? today() + "~" + session.id : null;
  }
  function startFrom(ref, id = active().id) {
    if (ref && db.active?.ref !== ref) toggleTimer(ref);
    linked = ref;
    learn(id);
  }
  function begin(id) {
    const running = db.active?.ref;
    const ref = running && item(running)[1]?.k === "en" ? running : planned();
    if (!db.active || db.active.ref === ref) startFrom(ref, id);
    else {
      linked = null;
      learn(id);
    }
  }
  function finishCalendar(ref, lesson) {
    const [s, e] = item(ref);
    if (!e || e.k !== "en") return;
    if (db.active?.ref === ref) pause();
    db["d." + s] = plan(s);
    db["studied." + ref] = lesson.title;
    set("done." + s + "." + e.id, true);
  }
  function leave(page) {
    if (linked && db.active?.ref === linked) pause();
    linked = null;
    retry = null;
    queue = null;
    show(page);
  }
  function action(a, id, b) {
    if (a === "en-calendar" || a === "en-course") return leave(a.slice(3));
    if (a === "en-dictionary" || a === "en-sounds") return show(a.slice(3));
    if (a === "en-learn") return begin(+id);
    if (a === "en-result") {
      current = +id;
      return show("finish");
    }
    if (a === "en-clock" && linked) return toggleTimer(linked);
    if (a === "en-speed") {
      state.speed =
        state.speed === 0.85 ? 0.65 : state.speed === 0.65 ? 1 : 0.85;
      save();
      b.outerHTML = speed();
      return;
    }
    if (a === "en-say") return media.say(id, state.speed, b);
    if (a === "en-record") return media.record(b);
    if (a === "en-star") {
      if (state.stars[id]) delete state.stars[id];
      else state.stars[id] = true;
      save();
      if (screen === "dictionary" && filter === "stars") {
        $("#wordlist").innerHTML = wordRows();
        front();
      } else b.outerHTML = star({ id });
      return;
    }
    if (a === "en-help")
      return pop(
        "Підказка до IPA",
        `<p>Знак ˈ показує наголос, а ː означає довший звук. У словнику звуків є приклади для тренування.</p>${EnglishSounds.filter(
          (s) => practice().task.item?.ipa.includes(s.symbol),
        )
          .map((s) => `<p><b class="ipa">${s.symbol}</b> · ${s.hint}</p>`)
          .join("")}${btn("close", "Зрозуміло", "primary full")}`,
      );
    if (a === "en-filter") {
      filter = id;
      return render();
    }
    if (a === "en-review") {
      const list = id === "due" ? due() : filtered();
      if (!list.length) {
        toast("У цьому списку поки немає слів.");
        return;
      }
      // Keep due words first. Rotate fresh cards so repeated dictionary sessions cover all lessons.
      const ordered =
        id === "due" || filter === "due"
          ? list
          : E.shuffled(list, Math.floor(Math.random() * 4294967296)).sort(
              (a, b) =>
                (state.ratings[a.id]?.due ?? todayNumber()) -
                (state.ratings[b.id]?.due ?? todayNumber()),
            );
      queue = { list: ordered.slice(0, 12), i: 0, known: 0 };
      show("review");
      return;
    }
    if (a === "en-rate") {
      let known = id === "yes";
      if (screen === "review") {
        rate(queue.list[queue.i++], known);
        if (known) queue.known++;
        save();
        show("review");
        return;
      }
      rate(practice().task.item, known);
      return advance();
    }
    if (a === "en-flip") view.reveal = true;
    if (a === "en-choice") return grade(practice().task.options[+id]);
    if (a === "en-hint") view.hint = true;
    if (a === "en-skip") return grade("", true);
    if (a === "en-transcript") view.transcript = true;
    if (a === "en-add") (view.order ??= []).push(+id);
    if (a === "en-undo") view.order.splice(+id, 1);
    if (a === "en-clear") view.order = [];
    if (
      [
        "en-hint",
        "en-transcript",
        "en-add",
        "en-undo",
        "en-clear",
        "en-flip",
      ].includes(a)
    )
      persistStep();
    if (a === "en-order")
      return grade(view.order.map((i) => practice().task.pieces[i]).join(" "));
    if (a === "en-sample") {
      view.reveal = true;
      b.hidden = true;
      $("#sample").hidden = false;
      return;
    }
    if (a === "en-next") return advance();
    if (a === "en-retry") {
      const r = state.finished[current];
      retry = { indices: [...r.remaining], at: 0, remaining: [], answer: null };
      return show("lesson");
    }
    render();
  }
  window.addEventListener("pagehide", media.cleanup);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) media.cleanup();
  });
  window.addEventListener("storage", (event) => {
    if (!Accounts.authenticated() && event.key === storageKey) {
      state = restoreCourse();
      if (screen === "progress" || screen === "maps") return render();
      if (screen !== "calendar") {
        linked = null;
        retry = null;
        queue = null;
        show("course");
      }
    }
  });
  return {
    load: () => {
      state = restoreCourse();
    },
    beforeRender: media.cleanup,
    nav,
    page,
    front,
    action,
    startFrom,
    leave,
    isOpen: () => screen !== "calendar",
    topic: () => active().title,
    finished: () => state.finished,
    completeCount: () => Object.keys(state.finished).length,
  };
})();
