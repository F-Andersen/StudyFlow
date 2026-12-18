const $ = (q) => document.querySelector(q),
  main = $("main"),
  dlg = $("dialog"),
  root = $("header");
const esc = (v) =>
  String(v ?? "").replace(
    /[<>"'&]/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;" })[
        c
      ],
  );
const btn = (a, t, c = "soft", data = "", tip = "") =>
  `<button type="button" class="${c}" data-a="${a}" data-id="${esc(data)}" ${tip ? 'title="' + esc(tip) + '" aria-label="' + esc(tip) + '"' : ""}>${t}</button>`;
const ib = (a, i, t, id = "", c = "icon") => btn(a, ic(i), c, id, t);
const meter = (v, n) =>
  `<div class="meter"><div style="width:${n ? Math.min((v / n) * 100, 100) : 0}%"></div></div>`;
function pop(title, body) {
  if (dlg.open) dlg.close();
  dlg.innerHTML = `<div class="line"><h2 id="modal-heading">${esc(title)}</h2>${ib("close", "x", "Закрити")}</div>${body}`;
  dlg.showModal();
  dlg.scrollTop = 0;
}
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").className = ""), 3700);
}
function label(e) {
  return e.title || tracks[e.k];
}
function badge(k) {
  return `<span class="badge ${k}">${ico(k)}</span>`;
}
let sel = today(),
  mode = "week",
  toastTimer,
  storage = true;
const key = "studyflow.calendar.v1";
function restore() {
  try {
    const saved = Accounts.read(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      return Accounts.authenticated() && !Object.keys(parsed).length
        ? { blank: true }
        : parsed;
    }
    // Keep edits made in the first local preview.
    const old = JSON.parse(Accounts.read("studyflow.v2") || "{}");
    if (Accounts.enabled && !old.data) return { blank: true };
    return Object.fromEntries(
      Object.entries(old.data || {})
        .filter(([k]) => /^[dw]\./.test(k))
        .map(([k, r]) => [k, r.v]),
    );
  } catch {
    storage = false;
    return {};
  }
}
let db;
const get = (k, f = null) => db[k] ?? f;
function persist() {
  try {
    Accounts.write(key, db);
    storage = true;
  } catch {
    storage = false;
    toast("Браузер заборонив збереження. Зміни діють до закриття сторінки.");
  }
}
function set(k, v) {
  if (v === null) delete db[k];
  else db[k] = v;
  persist();
}
function render() {
  // A timer pause or a calendar update also replaces the lesson controls.
  EnglishUI.beforeRender();
  root.innerHTML = `<div class="wrap top">${btn("now", brand + "StudyFlow", "brand")}${EnglishUI.nav()}<div class="tools">${db.active ? btn("start", ic("pause", 16) + '<b data-counter="' + esc(db.active.ref) + '">' + clock(seconds(db.active.ref)) + "</b>", "soft running", db.active.ref, "Призупинити таймер") : " "}${Accounts.enabled ? Accounts.badge() : `<span class="local">${ic("folder", 17)}${storage ? "На пристрої" : "Без збереження"}</span>`}</div></div>`;
  main.innerHTML = EnglishUI.isOpen() ? EnglishUI.page() : calendar();
  if (EnglishUI.isOpen()) EnglishUI.front();
  Accounts.attach();
}
function template(i, when = today()) {
  const versions = get("rules." + i, []);
  return (
    versions.findLast((entry) => entry.from <= when)?.slots ??
    get("w." + i, db.blank ? [] : defaults[i])
  );
}
function updateTemplate(i, slots) {
  const previous = get("rules." + i, []).filter((rule) => rule.from < today());
  set("rules." + i, [...previous, { from: today(), slots }]);
}
const plan = (s) =>
    get("d." + s, template(week(s), s))
      .slice()
      .sort((a, b) => a.time.localeCompare(b.time)),
  done = (s, e) => !!get("done." + s + "." + e.id);
const topic = (e, s) =>
  e.note ||
  Roadmaps.title(e) ||
  {
    js: "Веб і JavaScript",
    en: get("studied." + s + "~" + e.id, EnglishUI.topic()),
    py: "Теорія та практика",
    ai: "Машинне навчання",
    gym: "Тренування",
    other: "Власний план",
  }[e.k];
function needsPlan() {
  return db.blank && !Object.keys(db).some((k) => /^(d|w|rules)\./.test(k));
}
function hero() {
  if (needsPlan())
    return `<section class="hero setupHero"><div class="kicker">ПЕРШИЙ КРОК</div><h2>Склади свій тиждень</h2><p>Для регулярних занять налаштуй шаблон.</p>${btn("template", "Редагувати шаблон", "soft")}${cat}</section>`;

  const a = plan(sel),
    c = a.filter((e) => done(sel, e)).length,
    spent = a.reduce((n, e) => n + seconds(sel + "~" + e.id), 0);
  return `<section class="hero"><div class="kicker">${a.length ? "ПЛАН НА ДЕНЬ" : "ЧАС ДЛЯ СЕБЕ"}</div><h2>${a.length ? fmt(totalMinutes(a)) : "Вихідний"}</h2><p>${a.length ? "Виконано " + c + " з " + a.length : "Сьогодні можна відпочити."}</p>${a.length ? meter(c, a.length) : ""}${a.length ? '<div class="total">Фактично <b id="total">' + clock(spent) + "</b></div>" : ""}${cat}</section>`;
}

function slot(s, e, mini = false) {
  let ok = done(s, e);
  return btn(
    "open",
    mini
      ? esc(label(e))
      : `<span class="evtitle">${ok ? ic("check", 17) : ico(e.k)}<strong>${esc(label(e))}</strong></span><time>${e.time} – ${end(e)}</time>`,
    `event ${e.k} ${ok ? "completed" : ""}`,
    s + "~" + e.id,
    label(e) + " · " + e.time + " – " + end(e),
  );
}
function dateCell(s, mini = false) {
  const list = plan(s),
    i = week(s),
    selc = s === sel ? " selected" : "",
    now = s === today() ? " current" : "",
    outside = mini && s.slice(0, 7) !== sel.slice(0, 7);
  return `<div class="day${selc + now} ${outside ? "dim" : ""}" data-a="pick" data-id="${s}">${btn("pick", `${mini ? "" : `<span>${shortdays[i]}</span>`}<b>${+s.slice(-2)}</b>`, "dayhead", s, dnames[i] + ", " + longDay(s))}<div class="dots">${list
    .slice(0, 4)
    .map((e) => `<i class="${e.k}"></i>`)
    .join("")}</div><div class="events">${list
    .slice(0, mini ? 3 : Infinity)
    .map((e) => slot(s, e, mini))
    .join(
      "",
    )}${mini && list.length > 3 ? "<small>Ще " + (list.length - 3) + "</small>" : ""}${!list.length && !mini ? `<div class="rest">${sleepy}<strong>Відпочинок</strong></div>` : ""}</div>${mini ? "" : `<div class="dayfoot">${list.length ? ic("time", 14) + fmt(list.reduce((a, e) => a + e.len, 0)) : "Вихідний"}${ib("add", "plus", "Додати на " + longDay(s), s)}</div>`}</div>`;
}
function calendar() {
  let mini = mode === "month",
    d = date(sel),
    dates = visibleDays(sel, mode),
    start = dates[0],
    list = plan(sel);
  let weekly = dates
    .filter((s) => !mini || s.slice(0, 7) === sel.slice(0, 7))
    .flatMap((s) => plan(s).map((e) => ({ ...e, ok: done(s, e) })));
  const firstDay = date(start),
    last = date(dates.at(-1));
  const acrossYears = !mini && firstDay.getFullYear() !== last.getFullYear();
  const heading = acrossYears
    ? "Гру – Січ"
    : !mini && last.getMonth() !== firstDay.getMonth()
      ? months[firstDay.getMonth()] + " – " + months[last.getMonth()]
      : months[d.getMonth()];
  const year = acrossYears
    ? firstDay.getFullYear() + " / " + String(last.getFullYear()).slice(-2)
    : d.getFullYear();
  return `<div class="toolbar"><div class="row heading"><h1>${heading} <span>${year}</span></h1><div class="prevnext">${ib("prev", "back", "Назад")}${ib("next", "next", "Далі")}</div>${btn("now", "Сьогодні", "soft todaybtn")}</div><div class="row controls"><div class="switch">${btn("mode", "Тиждень", !mini ? "on" : "", "week")}${btn("mode", "Місяць", mini ? "on" : "", "month")}</div>${btn("add", ic("plus") + "Додати заняття", "primary", sel)}</div></div>
 <section class="gridbox card"><div class="grid ${mode}">${mini ? shortdays.map((n) => '<div class="dw">' + n + "</div>").join("") : ""}${dates.map((s) => dateCell(s, mini)).join("")}</div>
 <div class="summary"><div class="row"><strong>${mini ? "За місяць" : "За тиждень"}</strong><span>${weekly.filter((e) => e.ok).length} з ${weekly.length} виконано</span>${meter(weekly.filter((e) => e.ok).length, weekly.length)}<span class="sumTime">${fmt(weekly.reduce((a, e) => a + e.len, 0))} у плані</span></div>${btn("template", ic("edit", 16) + "Редагувати шаблон", "plain")}</div></section>
 <div class="below"><section class="card plan"><div class="line"><div><h2>${sel === today() ? "План на сьогодні" : dnames[week(sel)]}<span class="date">${longDay(sel)}</span></h2></div>${btn("daymenu", ic("dots", 22), "icon", "", "Змінити навантаження")}</div>
 ${list.length ? list.map((e) => daily(e, sel)).join("") : `<div class="empty">${sleepy}${needsPlan() ? "<h3>Поки немає занять</h3><p>Обери дату й додай перше заняття.</p>" : "<h3>Вільний день</h3><p>Можна відпочити або додати коротке заняття.</p>"}${btn("add", "Додати заняття", "soft", sel)}</div>`}</section>${hero()}</div>`;
}
function daily(e, s) {
  let id = s + "~" + e.id,
    ok = done(s, e);
  return `<div class="task ${ok ? "checked" : ""}">${btn("done", ok ? ic("check", 15) : "", "checkbox " + (ok ? "yes" : ""), id, ok ? "Зняти відмітку" : "Позначити виконаним")}${btn("open", badge(e.k) + `<span class="grow"><b>${esc(label(e))}</b><small>${esc(topic(e, s))}</small>${seconds(id) || db.active?.ref === id ? `<small class="spent" data-counter="${id}">${clock(seconds(id))}</small>` : ""}</span><span class="duration">${fmt(e.len)}<small>${e.time} – ${end(e)}</small></span>`, "taskinfo", id)}${Roadmaps.route(e) ? ib("map-day", "route", "Дорожня карта · " + label(e), id, "icon map-day") : ""}${ib("start", db.active?.ref === id ? "pause" : ok ? "repeat" : "play", db.active?.ref === id ? "Пауза" : ok ? "Знову розпочати заняття" : "Розпочати", id, "round" + (db.active?.ref === id ? " running" : ""))}</div>`;
}
function item(ref) {
  let [s, id] = ref.split("~");
  return [s, plan(s).find((e) => e.id === id)];
}
function editEvent(s, e, idx, initial = {}) {
  let rec = idx !== undefined,
    t = e || { k: "js", time: "18:00", len: 60, ...initial };
  pop(
    (rec ? dnames[idx] + " · " : "") +
      (e ? "Змінити заняття" : "Додати заняття"),
    `<form id="edit"><label>Напрям<select name="k">${Object.entries(tracks)
      .map(
        ([k, n]) =>
          `<option value="${k}" ${k === t.k ? "selected" : ""}>${n}</option>`,
      )
      .join("")}</select></label>
 <label>Назва або курс<input name="title" maxlength="60" placeholder="Наприклад, курс Docker" value="${esc(t.title)}"></label><label>Тема<input name="note" maxlength="120" placeholder="Наприклад, змінні та типи даних" value="${esc(t.note)}"></label>
 ${rec ? "" : `<label>Дата<input name="s" type="date" min="2020-01-01" max="2099-12-31" required value="${s}"></label>`}<div class="pair"><label>Початок<input type="time" name="time" value="${t.time}" required></label><label>Тривалість, хв<input type="number" min="5" max="600" step="1" name="len" required value="${t.len}"></label></div>
 ${e && !rec ? timeFields(s, e) : ""}<div id="issue" role="alert"></div><div class="line actions">${e ? btn("del", "Видалити", "danger") : "<span></span>"}<button class="primary">Зберегти</button></div></form>`,
  );
  let f = $("#edit");
  if (!e)
    f.elements.k.onchange = () =>
      (f.elements.len.value = {
        en: 25,
        gym: 60,
        js: 120,
        py: 120,
        ai: 90,
        other: 60,
      }[f.elements.k.value]);
  const finish = () => {
    dlg.close();
    render();
    if (rec) templateView(idx);
  };
  const source = e && !rec ? s + "~" + e.id : null;
  const remove = () => {
    if (rec)
      updateTemplate(
        idx,
        template(idx).filter((r) => r.id !== e.id),
      );
    else {
      if (db.active?.ref === source) pause();
      delete db["seconds." + source];
      delete db["note." + source];
      delete db["studied." + source];
      set("done." + s + "." + e.id, null);
      set(
        "d." + s,
        plan(s).filter((r) => r.id !== e.id),
      );
    }
  };
  if (e)
    $('[data-a="del"]').onclick = () => {
      if (
        !confirm(
          rec
            ? "Прибрати це заняття з щотижневого шаблону?"
            : "Видалити заняття, його час і нотатки?",
        )
      )
        return;
      remove();
      finish();
    };
  f.onsubmit = (ev) => {
    ev.preventDefault();
    let data = Object.fromEntries(new FormData(f)),
      dest = data.s;
    delete data.s;
    const { minutes, memo } = data;
    delete data.minutes;
    delete data.memo;
    data.len = +data.len;
    data.title = data.title.trim();
    data.note = data.note.trim();
    if (t.mapId && data.k === t.k && data.note === t.note) {
      data.mapId = t.mapId;
      data.topicId = t.topicId;
    }
    let same = rec || s === dest;
    let a = (rec ? template(idx) : plan(dest)).filter(
      (r) => !e || !same || r.id !== e.id,
    );
    const err = validate(data, a);
    if (err) {
      $("#issue").textContent = err;
      return;
    }
    data.id = same && e ? e.id : uid();
    if (source) {
      const manual = String(minutes) !== f.elements.minutes.defaultValue;
      if (db.active?.ref === source && (manual || !same)) pause();
      const savedSeconds = manual ? Number(minutes) * 60 : seconds(source);
      if (!same) {
        const ok = done(s, e);
        const studied = get("studied." + source);
        if (studied && data.k === "en")
          db["studied." + dest + "~" + data.id] = studied;
        remove();
        if (ok) set("done." + dest + "." + data.id, true);
      }
      const target = dest + "~" + data.id;
      if (manual || !same) db["seconds." + target] = savedSeconds;
      db["note." + target] = memo.trim();
    }
    if (!rec) sel = dest;
    const sorted = [...a, data].sort((a, b) => a.time.localeCompare(b.time));
    if (rec) updateTemplate(idx, sorted);
    else set("d." + dest, sorted);
    finish();
  };
}
function boot() {
  db = restore();
  EnglishUI.load();
  document.addEventListener("click", (ev) => {
    let b = ev.target.closest("[data-a]");
    if (!b) return;
    const a = b.dataset.a,
      id = b.dataset.id;
    if (a.startsWith("progress-")) return ProgressUI.action(a, id);
    if (a.startsWith("map-")) return Roadmaps.action(a, id);
    if (a.startsWith("en-")) return EnglishUI.action(a, id, b);
    if (a === "now" && EnglishUI.isOpen()) {
      sel = today();
      return EnglishUI.leave("calendar");
    }
    if (a === "pick") sel = id;
    else if (a === "now") sel = today();
    else if (a === "mode") mode = id;
    else if (a === "prev" || a === "next")
      sel = navigate(sel, mode, a === "prev" ? -1 : 1);
    else if (a === "add") return editEvent(id);
    else if (a === "template") return templateView();
    else if (a === "daymenu") return daymenu();
    else if (["light", "rest", "restore"].includes(a)) return changeDay(a);
    else if (a === "weekday") return templateView(+id);
    else if (a === "tmplAdd") return editEvent(null, null, +id);
    else if (a === "tmplEdit") {
      let [i, j] = id.split("~");
      return editEvent(null, template(+i)[j], +i);
    } else if (a === "close") return dlg.close();
    else if (a === "open") return editEvent(...item(id));
    else if (a === "start") {
      if (item(id)[1]?.k === "en" && db.active?.ref !== id)
        return EnglishUI.startFrom(id);
      return toggleTimer(id);
    } else if (a === "done") {
      if (db.active?.ref === id) pause();
      const [s, e] = item(id);
      set("d." + s, plan(s));
      set("done." + s + "." + e.id, !done(s, e));
    } else return;
    render();
  });
  let lastDay = today();
  setInterval(() => {
    tick();
    const now = today();
    if (now !== lastDay && !dlg.open) {
      if (sel === lastDay) sel = now;
      lastDay = now;
      render();
    }
  }, 1000);
  window.addEventListener("storage", (e) => {
    if (!Accounts.authenticated() && e.key === key) {
      if (dlg.open) {
        dlg.close();
        toast("Календар оновлено в іншій вкладці. Перевір зміни.");
      }
      db = restore();
      render();
    }
  });
  render();
}
function templateView(i = week(sel)) {
  const a = template(i);
  pop(
    "Шаблон тижня",
    `<p>Зміни діятимуть від сьогодні щотижня. Минулі дні та дати з власним планом або відмітками залишаться без змін.</p><div class="weekbar">${shortdays.map((n, j) => btn("weekday", n, i === j ? "primary" : "soft", j)).join("")}</div><h3>${dnames[i]} · ${fmt(a.reduce((n, e) => n + e.len, 0))}</h3>
 ${a.map((e, j) => btn("tmplEdit", badge(e.k) + `<b>${esc(label(e))}</b><span>${e.time} – ${end(e)}</span>` + ic("edit", 16), "listbtn", i + "~" + j)).join("") || "<p>Вихідний</p>"}
 <div class="line actions">${btn("tmplAdd", ic("plus", 17) + "Заняття", "soft", i)}${btn("close", "Готово", "primary")}</div>`,
  );
}

function daymenu() {
  pop(
    "План на " + longDay(sel),
    `<p>Зміни на одну дату. Завершені заняття й записи з часом або нотатками збережуться.</p>${btn("light", "Скоротити заняття до 30 хв", "soft full")}${btn("rest", "Взяти вихідний", "soft full")}${btn("restore", "Повернути розклад із шаблону", "soft full")}`,
  );
}
function changeDay(a) {
  const list = plan(sel),
    fixed = list.filter((e) => keep(sel, e));
  if (a === "restore") {
    if (
      !confirm(
        "Повернути шаблон? Разові зміни та невиконані додаткові заняття буде скасовано.",
      )
    )
      return;
    const base = template(week(sel), sel).filter(
      (t) => !fixed.some((f) => f.id === t.id || collision(t, f)),
    );
    set("d." + sel, fixed.length ? [...fixed, ...base] : null);
  } else if (a === "rest") {
    if (
      !confirm("Звільнити день? Нерозпочаті заняття без нотаток буде прибрано.")
    )
      return;
    set("d." + sel, fixed);
  } else
    set(
      "d." + sel,
      list.map((e) =>
        fixed.includes(e) ? e : { ...e, len: Math.min(e.len, 30) },
      ),
    );
  dlg.close();
  render();
}

function clock(seconds) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map(pad)
    .join(":");
}
function seconds(ref) {
  const active = db.active;
  const current =
    active?.ref === ref
      ? Math.max(0, Math.floor((Date.now() - active.start) / 1000))
      : 0;
  return get("seconds." + ref, 0) + current;
}
function pause() {
  if (!db.active) return;
  const { ref } = db.active;
  db["seconds." + ref] = seconds(ref);
  delete db.active;
  persist();
}
function toggleTimer(ref) {
  const [s, e] = item(ref);
  if (!e) return;
  const running = db.active?.ref === ref;
  pause();
  if (!running) {
    db["d." + s] = plan(s);
    db["done." + s + "." + e.id] = false;
    db.active = { ref, start: Date.now() };
    persist();
  }
  render();
}
function tick() {
  if (!db.active) return;
  Roadmaps.tick();
  ProgressUI.tick();
  const ref = db.active.ref;
  const value = clock(seconds(ref));
  document.querySelectorAll("[data-counter]").forEach((n) => {
    if (n.dataset.counter === ref) n.textContent = value;
  });
  if ($("#total"))
    $("#total").textContent = clock(
      plan(sel).reduce((n, e) => n + seconds(sel + "~" + e.id), 0),
    );
}
function timeFields(s, e) {
  const ref = s + "~" + e.id;
  return `<label>Фактичний час, хв<input name="minutes" type="number" min="0" max="99999" value="${Math.floor(seconds(ref) / 60)}" required></label>
 <label>На чому зупинився<textarea name="memo" rows="2" maxlength="1200" placeholder="Що повторити наступного разу?">${esc(get("note." + ref, ""))}</textarea></label>`;
}
function keep(s, e) {
  return (
    done(s, e) ||
    seconds(s + "~" + e.id) > 0 ||
    !!get("note." + s + "~" + e.id) ||
    db.active?.ref === s + "~" + e.id
  );
}
