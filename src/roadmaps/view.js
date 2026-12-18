const Roadmaps = (() => {
  const catalog = StudyPaths.catalog(BookChapters);
  let selected = "",
    focus = "",
    query = "",
    status = "all";
  const state = () => db.maps || {};
  const paths = () => [...catalog, ...(state().custom || [])];
  const path = (id) => paths().find((p) => p.id === id);
  const marks = (id) => state().marks?.[id] || {};
  const summary = (p) => StudyPaths.totals(p, marks(p.id), today());
  const findTopic = (p, id) => p.topics.find((t) => t.id === id);
  const active = (p) =>
    findTopic(p, state().pins?.[p.id]) || summary(p).next || p.topics[0];
  const route = (e) => path(e?.mapId) || path(e?.k);
  function store(changes) {
    set("maps", { ...state(), ...changes });
  }
  function change(id, topic = "") {
    selected = id;
    focus = topic;
    query = "";
    status = "all";
    EnglishUI.leave("maps");
  }
  function card(p) {
    const s = summary(p),
      current = active(p);
    return btn(
      "map-open",
      `<span class="line">${badge(p.k)}<span class="route-source">${esc(p.source)}</span>${ic("next")}</span>
      <strong>${esc(p.name)}</strong><span class="route-current">${s.next ? "Далі · " + esc(current.title) : "Усі теми завершено"}</span>
      ${meter(s.count, p.topics.length)}<span class="line"><span>${s.count} з ${p.topics.length} тем</span><b>${s.pct}%</b></span>`,
      "card route",
      p.id,
    );
  }
  const recommendations = {
    js: [
      "Основи веброзробки · MDN",
      "https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started",
      "Створи просту сторінку. Знайди її запит у Network і поясни, які файли завантажив браузер.",
    ],
    mdn: [
      "Практика JavaScript · MDN",
      "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting",
      "Почни зі змінних і типів. Зміни значення у прикладі й перед запуском передбач результат.",
    ],
    book: [
      "Сучасний підручник з JavaScript",
      "https://uk.javascript.info/",
      "Прочитай перший розділ українською. У читальні відкрий редактор і самостійно відтвори приклад.",
    ],
    py: [
      "CS50P · Harvard",
      "https://cs50.harvard.edu/python/",
      "Почни з функцій і змінних. Напиши програму, яка вітає тебе на ім’я.",
    ],
    ai: [
      "Learn the Basics · PyTorch",
      "https://docs.pytorch.org/tutorials/beginner/basics/intro.html",
      "Після основ Python і масивів NumPy створи перший тензор і перевір його форму.",
    ],
    en: [
      "Аудіювання A1 · British Council",
      "https://learnenglish.britishcouncil.org/free-resources/listening/a1",
      "Послухай короткий діалог двічі. Запиши три знайомі слова та повтори одну репліку вголос.",
    ],
  };
  function guide(key) {
    const [label, url, hint] = recommendations[key];
    return `<article>${link(url, label)}<p>${esc(hint)}</p></article>`;
  }
  function suggested(id) {
    if (id && !recommendations[id]) return "";
    return `<details class="suggested ${id ? "" : "card"}"><summary>${id ? "Рекомендований курс" : "З чого почати · рекомендовані курси"}</summary><div>${(id ? [id] : Object.keys(recommendations)).map(guide).join("")}</div></details>`;
  }
  function home() {
    const n = EnglishUI.completeCount();
    return `<div class="toolbar"><h1>Дорожні карти</h1>${btn("map-create", ic("plus") + "Свій курс", "primary")}</div>
      <section class="route-grid">${paths().map(card).join("")}
      ${btn(
        "en-course",
        `<span class="line">${badge("en")}<span class="route-source">Курс A1</span>${ic("next")}</span><strong>Англійська</strong><span class="route-current">${n === 28 ? "Усі уроки завершено" : "Далі · " + esc(EnglishUI.topic())}</span>
      ${meter(n, 28)}<span class="line"><span>${n} з 28 уроків</span><b>${Math.round((n / 28) * 100)}%</b></span>`,
        "card route",
      )}</section>${suggested()}`;
  }
  function link(url, label) {
    if (!/^(?:https?:\/\/|\/book#|JavaScript-offline\.html#)/i.test(url))
      return "";
    return `<a class="soft" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)} ↗</a>`;
  }
  function resources(p, t) {
    const site =
      p.id === "mdn" ? "MDN" : p.k === "other" ? "Матеріал" : "Документація";
    let result = t.url ? link(t.url, site) : "";
    if (t.book) {
      const hash = "#" + encodeURIComponent(t.book);
      const local = document.documentElement.hasAttribute("data-reader");
      if (local || location.protocol === "file:")
        result += link(
          (local ? "/book" : "JavaScript-offline.html") + hash,
          "Книжка офлайн",
        );
      result += link("https://uk.javascript.info/" + t.book, "Читати онлайн");
    }
    if (
      p.id === "js" &&
      Accounts.authenticated() &&
      document.documentElement.hasAttribute("data-harness")
    )
      result += btn("map-harness", "Відкрити LearnHarness", "soft");
    return result;
  }
  function rows(p, t) {
    const done = marks(p.id);
    const search = query.trim().toLowerCase();
    return (
      p.topics
        .map((item, i) => {
          const ok = !!done[item.id];
          if (
            (status === "todo" && ok) ||
            (status === "done" && !ok) ||
            ![item.title, item.id, item.goal]
              .join(" ")
              .toLowerCase()
              .includes(search)
          )
            return "";
          return `<div class="route-row ${item.id === t.id ? "chosen" : ""}">${btn("map-check", ok ? ic("check", 16) : "", "checkbox " + (ok ? "yes" : ""), item.id, (ok ? "Скасувати · " : "Завершити · ") + item.title)}
        ${btn("map-topic", `<span>${pad(i + 1)}</span><b>${esc(item.title)}</b>${item.minutes ? "<small>" + item.minutes + " хв</small>" : ""}${ic("next", 16)}`, "route-title", item.id)}</div>`;
        })
        .join("") || '<p class="empty">Немає тем за цим фільтром.</p>'
    );
  }
  function page() {
    const p = path(selected);
    if (!p) return home();
    const s = summary(p),
      t = findTopic(p, focus) || active(p),
      ok = !!marks(p.id)[t.id],
      practiced = !!state().practice?.[p.id]?.[t.id];
    const sessions = plan(today()).filter((e) =>
      p.k === "other" ? e.mapId === p.id : e.k === p.k,
    );
    const spent = sessions.reduce(
      (n, e) => n + seconds(today() + "~" + e.id),
      0,
    );
    const gain = ((100 * s.today) / p.topics.length).toLocaleString("uk-UA", {
      maximumFractionDigits: 2,
    });
    return `<div class="toolbar route-header">${btn("map-all", ic("back") + "Усі карти", "soft")}<h1>${esc(p.name)}</h1>${p.custom ? btn("map-edit", "Редагувати курс", "soft") : ""}</div>
    <div class="route-layout"><section class="card topic-panel"><div class="line">${badge(p.k)}<span>${esc(p.source)}</span><b>${s.count} / ${p.topics.length} · ${s.pct}%</b></div>
      ${meter(s.count, p.topics.length)}
      <div class="route-stats"><span>Час за сьогодні<b data-path-time>${clock(spent)}</b></span><span>План на день<b>${fmt(totalMinutes(sessions))}</b></span><span>За сьогодні<b>+${gain}%</b></span></div>
      <p class="route-info">Час за напрямом «${esc(p.custom ? p.name : tracks[p.k])}». Приріст за темами цієї карти.</p>
      <div class="kicker">ТЕМА ${p.topics.indexOf(t) + 1} · ${ok ? "ЗАВЕРШЕНО" : active(p).id === t.id ? "ПОТОЧНА" : "ДЛЯ ВИВЧЕННЯ"}</div>
      <h2>${esc(t.title)}</h2>
      <p>${esc(t.goal || "Прочитай матеріал, відтвори приклад самостійно й поясни результат своїми словами.")}</p>
      <button type="button" class="topic-practice" data-a="map-practice" data-id="${esc(t.id)}" aria-pressed="${practiced}"><span>${practiced ? ic("check", 15) : ""}</span>Практичне завдання виконано</button>
      <div class="route-actions">${resources(p, t)}</div>
      <label>На чому зупинився<textarea id="route-note" maxlength="1000" rows="2" placeholder="Що варто повторити?">${esc(state().notes?.[p.id]?.[t.id])}</textarea></label>
      <div class="route-actions">${btn("map-note", "Зберегти нотатку", "plain", t.id)}${!ok && active(p).id !== t.id ? btn("map-pin", "Вчити далі", "plain", t.id) : ""}</div>
      <div class="route-actions">${btn("map-check", ok ? "Скасувати відмітку" : ic("check") + "Завершити тему", ok ? "soft" : "primary", t.id)}
      ${btn("map-plan", ic("cal") + "До плану", "soft", t.id)}</div>
      ${p.id === "js" ? '<p class="route-info">Теми з LearnHarness позначай вручну. Відповіді з чату сюди не копіюються.</p>' : ""}
      ${suggested(p.id)}
    </section><section class="card topic-list"><div class="route-filter"><input type="search" id="route-search" aria-label="Пошук тем" placeholder="Знайти тему" value="${esc(query)}">
      <select id="route-status" aria-label="Статус теми">${[
        ["all", "Усі теми"],
        ["todo", "Залишилось"],
        ["done", "Пройдено"],
      ]
        .map(
          ([k, v]) =>
            `<option value="${k}" ${k === status ? "selected" : ""}>${v}</option>`,
        )
        .join("")}</select></div>
      <div id="route-rows">${rows(p, t)}</div></section></div>`;
  }
  function attach() {
    const p = path(selected);
    if (!p || !$("#route-search")) return;
    function filter() {
      status = $("#route-status").value;
      query = $("#route-search").value;
      $("#route-rows").innerHTML = rows(p, findTopic(p, focus) || active(p));
    }
    $("#route-note").oninput = () => updateNote(false);
    $("#route-search").oninput = filter;
    $("#route-status").onchange = filter;
  }
  function updateNote(show) {
    const p = path(selected),
      input = $("#route-note");
    if (!p || !input) return;
    const t = findTopic(p, focus) || active(p);
    const notes = { ...state().notes },
      byTopic = { ...notes[p.id] };
    const value = input.value.trim();
    if ((byTopic[t.id] || "") !== value) {
      if (value) byTopic[t.id] = value;
      else delete byTopic[t.id];
      notes[p.id] = byTopic;
      store({ notes });
    }
    if (show) toast("Нотатку оновлено.");
  }
  function action(a, id) {
    if (a === "map-all") return change("");
    if (a === "map-open") return change(id);
    if (a === "map-day") {
      const e = item(id)[1];
      return change(route(e)?.id || "", e?.topicId);
    }
    if (a === "map-create") return custom();
    const p = path(selected);
    if (!p) return change("");
    if (a === "map-edit") return custom(p);
    if (a === "map-note") return updateNote(true);
    if (a === "map-harness") return Accounts.openHarness();
    const t = findTopic(p, id);
    if (!t) return;
    const selectedTopic = findTopic(p, focus) || active(p);
    if (a === "map-plan") {
      sel = today();
      EnglishUI.leave("calendar");
      return editEvent(sel, null, undefined, {
        k: p.k,
        title: p.custom ? p.name : "",
        note: t.title.slice(0, 120),
        mapId: p.id,
        topicId: t.id,
      });
    }
    if (a === "map-topic") focus = id;
    if (a === "map-pin") {
      store({ pins: { ...state().pins, [p.id]: id } });
      focus = id;
    }
    if (a === "map-practice") {
      const practice = { ...state().practice };
      const dates = { ...practice[p.id] };
      if (dates[id]) delete dates[id];
      else dates[id] = today();
      store({ practice: { ...practice, [p.id]: dates } });
      render();
      $(".topic-practice")?.focus({ preventScroll: true });
      return;
    }
    if (a === "map-check") {
      const next = { ...marks(p.id) },
        pins = { ...state().pins };
      if (next[id]) delete next[id];
      else next[id] = today();
      if (pins[p.id] === id) delete pins[p.id];
      store({ marks: { ...state().marks, [p.id]: next }, pins });
      focus = id === selectedTopic.id && next[id] ? "" : selectedTopic.id;
    }
    render();
    if (a === "map-topic" && window.innerWidth <= 820)
      $(".topic-panel").scrollIntoView?.({ block: "start" });
  }
  function custom(p) {
    const prior = p?.topics || [];
    pop(
      p ? "Редагувати курс" : "Свій курс",
      `<form id="courseEdit">
      <label>Назва курсу<input name="title" required maxlength="60" placeholder="Наприклад, Docker" value="${esc(p?.name)}"></label>
      <label>Посилання на курс<input name="url" type="url" placeholder="https://" maxlength="500" value="${esc(prior[0]?.url)}"></label>
      <label>Теми, кожна з нового рядка<textarea name="topics" rows="6" maxlength="12000" required>${esc(prior.map((x) => x.title).join("\n"))}</textarea></label>
      <small>Відмітки й нотатки зберігаються для тем із тими самими назвами.</small>
      <p id="issue" role="alert"></p><div class="line">${p ? btn("map-remove", "Видалити курс", "danger") : "<span></span>"}<button class="primary">Зберегти</button></div></form>`,
    );
    if (p)
      $('[data-a="map-remove"]').onclick = () => {
        if (
          !confirm(
            "Видалити курс із його відмітками та нотатками? Додані заняття залишаться в календарі.",
          )
        )
          return;
        const result = {
          ...state(),
          custom: state().custom.filter((r) => r.id !== p.id),
        };
        for (const k of ["marks", "notes", "practice", "pins"])
          if (result[k]) delete result[k][p.id];
        set("maps", result);
        change("");
      };
    $("#courseEdit").onsubmit = (ev) => {
      ev.preventDefault();
      const form = new FormData(ev.currentTarget);
      const name = form.get("title").trim(),
        url = form.get("url").trim();
      const topics = form
        .get("topics")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (
        !name ||
        !topics.length ||
        topics.length > 100 ||
        new Set(topics).size !== topics.length ||
        topics.some((s) => s.length > 120)
      )
        return ($("#issue").textContent =
          "Введи назву й від 1 до 100 різних тем до 120 символів кожна.");
      if (url && !/^https?:\/\//i.test(url))
        return ($("#issue").textContent =
          "Дозволено посилання HTTP або HTTPS.");
      const existing = prior.filter((t) => topics.includes(t.title));
      if (
        existing.length < prior.length &&
        !confirm(
          "Прибрати відмітки й нотатки видалених або перейменованих тем?",
        )
      )
        return;
      const course = {
        id: p?.id || "own-" + uid(),
        k: "other",
        custom: true,
        source: "Власний курс",
        name,
        topics: topics.map((title) => ({
          title,
          id: prior.find((x) => x.title === title)?.id || uid(),
          url,
        })),
      };
      const list = state().custom || [];
      const next = {
        custom: p
          ? list.map((r) => (r.id === p.id ? course : r))
          : [...list, course],
      };
      if (p) {
        const ids = new Set(existing.map((t) => t.id));
        for (const k of ["marks", "notes", "practice"])
          next[k] = {
            ...state()[k],
            [p.id]: Object.fromEntries(
              Object.entries(state()[k]?.[p.id] || {}).filter(([id]) =>
                ids.has(id),
              ),
            ),
          };
        if (!ids.has(state().pins?.[p.id])) {
          next.pins = { ...state().pins };
          delete next.pins[p.id];
        }
      }
      store(next);
      change(course.id);
    };
  }
  return {
    page,
    paths,
    change,
    attach,
    action,
    route,
    title: (e) => {
      const p = route(e);
      return p ? active(p).title : null;
    },
    tick: () => {
      const p = path(selected),
        n = $("[data-path-time]");
      if (p && n)
        n.textContent = clock(
          plan(today())
            .filter((e) => (p.custom ? e.mapId === p.id : e.k === p.k))
            .reduce((a, e) => a + seconds(today() + "~" + e.id), 0),
        );
    },
  };
})();
