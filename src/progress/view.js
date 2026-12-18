const ProgressUI = (() => {
  let mode = "week",
    anchor = null,
    report;
  const options = {
    day: "День",
    week: "Тиждень",
    month: "Місяць",
    goal: "Пів року",
  };
  const percent = (n) =>
    n === null
      ? "—"
      : (n > 0 && n < 0.01
          ? "<0,01"
          : n.toLocaleString("uk-UA", { maximumFractionDigits: 2 })) + "%";
  const gain = (n) => (n > 0 ? "+" + percent(n) : percent(n));
  const stamp = (s) =>
    date(s).toLocaleDateString("uk-UA", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  function rangeLabel({ from, until }) {
    const last = add(until, -1);
    if (from === last) return stamp(from);
    const start =
      from.slice(0, 7) === last.slice(0, 7)
        ? +from.slice(-2)
        : from.slice(0, 4) === last.slice(0, 4)
          ? date(from).toLocaleDateString("uk-UA", {
              day: "numeric",
              month: "short",
            })
          : stamp(from);
    return start + " – " + stamp(last);
  }
  function toolbar() {
    const current =
      report.period.from <= today() && today() < report.period.until;
    const range =
      mode === "month"
        ? months[date(report.period.from).getMonth()] +
          " " +
          report.period.from.slice(0, 4)
        : rangeLabel(report.period);
    return `<div class="toolbar progress-head"><h1>Прогрес</h1>
    <div class="row progress-dates">${mode === "goal" ? `<b>${range}</b>` : `<div class="prevnext">${ib("progress-prev", "back", "Попередній період")}<b>${range}</b>${ib("progress-next", "next", "Наступний період")}</div>${current ? "" : btn("progress-now", "Сьогодні", "plain")}`}</div>
    <div class="switch">${Object.entries(options)
      .map(([id, label]) =>
        btn("progress-mode", label, id === mode ? "on" : "", id),
      )
      .join("")}</div>
    </div>`;
  }
  function timeText(group) {
    const live = report.live;
    const running = live && (group === report.total || group === live.group);
    return `<b ${running ? 'data-live-offset="' + (group.spent - live.spent) + '"' : ""}>${clock(group.spent)}</b>`;
  }
  function overview() {
    const t = report.total;
    const metric = (icon, label, value) =>
      `<div class="result-line">${ic(icon, 18)}<span>${label}</span><b>${value}</b></div>`;
    return `<div class="progress-top">
       <section class="card progress-time"><div class="line"><h2>Час навчання</h2>
       ${t.sessions && mode !== "day" ? '<span class="chart-key"><i class="budget"></i>План <i class="recorded"></i>Факт</span>' : ""}</div>
       <div class="time-number">${timeText(t)} ${t.sessions ? `<span>із ${fmt(t.planned)} у плані</span>` : ""}</div>
       ${t.sessions ? `<div id="progressChart">${ProgressChart.render(report.bars, mode, rangeLabel)}</div>` : `<p>На цей період немає навчальних занять. Додай заняття до календаря, щоб порівнювати план із фактичним часом.</p><div class="progress-empty">${btn("progress-calendar", ic("cal", 16) + "Відкрити календар", "soft")}${btn("template", "Налаштувати тиждень", "plain")}</div>`}
       </section>
       <section class="card progress-results"><div class="line"><h2>Результати</h2>${btn("progress-log", "Деталі" + ic("next", 16), "plain")}</div>
       ${metric("cal", "Виконано занять", t.done + " / " + t.sessions)}
       ${metric("book", "Нові теми й уроки", t.gained)}
       ${metric("practice", "Практичні завдання", t.practice)}
       ${metric("en", "Правильні відповіді A1", t.exercises ? t.correct + " / " + t.exercises : "—")}
       </section>
    </div>`;
  }
  function courseRow(r) {
    const label = r.id === "en" ? "en-course" : "map-open";
    return `<td class="progress-course">${btn(label, badge(r.k) + `<span>${esc(r.name)}</span>` + ic("next", 15), "", r.id)}</td>
    <td class="progress-completed"><div class="line"><span>${r.count} / ${r.size}</span><strong>${percent(r.pct)}</strong></div>${meter(r.count, r.size)}</td>
    <td data-label="Практика">${r.id === "en" ? (r.exercises ? r.correct + " / " + r.exercises : "—") : r.practice}</td>
    <td data-label="Приріст" class="${r.gained ? "has-gain" : ""}">${gain(r.gain)}</td>
    <td data-label="За планом">${gain(r.expected)}</td>`;
  }
  function groupRows(g) {
    const time = `<th scope="rowgroup" rowspan="${g.rows.length || 1}">${timeText(g)}<small>План · ${fmt(g.planned)}</small>${g.id === "js" ? "<small>Спільний час JS</small>" : ""}</th>`;
    return `<tbody data-group="${esc(g.id)}">${g.rows.length ? g.rows.map((r, i) => `<tr data-course="${esc(r.id)}">${i === 0 ? time : ""}${courseRow(r)}</tr>`).join("") : `<tr>${time}<td class="progress-other" colspan="5">Інші заняття без карти</td></tr>`}</tbody>`;
  }
  function calculate(calendar, period) {
    return ProgressMetrics.report({
      db: calendar,
      paths: Roadmaps.paths(),
      lessons: EnglishCourse,
      finished: EnglishUI.finished(),
      today: today(),
      anchor: anchor || today(),
      mode: period,
      plan,
      seconds,
      done,
    });
  }
  function page() {
    report = calculate(db, mode);
    return `<div class="progress-page">${toolbar()}${overview()}
      <section class="card progress-details"><div class="line progress-heading"><h2>За дорожніми картами</h2>
      ${btn("progress-goal", ic("target", 17) + "План на пів року" + ic("edit", 15), "soft")}</div>
      <table class="progress-table" aria-label="Час і результати за дорожніми картами">
      <thead><tr><th>Час навчання</th><th>Карта</th><th>Пройдено загалом</th><th>Практика</th><th>Приріст</th><th>За планом</th></tr></thead>
      ${report.groups.map(groupRows).join("")}
      </table>
      <details class="progress-help"><summary>Як рахуються показники?</summary>
      <p>Час береться з таймера й ручних записів календаря за датою заняття. Спортзал пропускаємо. Три карти JavaScript використовують спільний час.</p>
      <p>«Пройдено загалом» показує результат до кінця вибраного періоду. «Приріст» — частка всієї карти, яку ти закрив саме за цей період. Практику позначай окремо в темі. Для англійської бачиш правильні відповіді з першої спроби в нових уроках.</p>
      <p>На пів року від ${stamp(report.goal.from)} розподіляємо решту кожної карти пропорційно запланованим хвилинам її напряму. Наприклад, для нової карти 2 години з 100 дають орієнтир +2%. Якщо розклад зміниться, орієнтир оновиться. Риска означає, що немає плану або вибрані дати поза ціллю.</p>
      </details></section></div>`;
  }
  function preview(input) {
    const el = $("#goalDates");
    if (!input.validity.valid) {
      el.textContent = "";
      return;
    }
    const model = calculate({ ...db, goalStart: input.value }, "goal");
    const hours = model.groups
      .filter((g) => g.goalMinutes > 0)
      .map((g) => {
        const name = tracks[g.id] || g.rows[0].name;
        return `<div class="line"><span>${esc(name)}</span><b>${fmt(g.goalMinutes)}</b></div>`;
      })
      .join("");
    el.innerHTML = `<strong>${rangeLabel(model.goal)}</strong>${hours || "<p>Додай заняття в календарі, щоб побачити план за напрямами.</p>"}`;
  }
  function configure() {
    pop(
      "План на пів року",
      `<form id="progressGoal"><p>Вибери перший день. Уже пройдені до цієї дати теми врахуємо як стартовий результат.</p>
       <label>Початок плану<input type="date" required min="2020-01-01" max="2099-12-31" name="start" value="${esc(report.goal.from)}"></label>
       <div id="goalDates" aria-live="polite"></div><p class="goal-note">Плановий приріст залежить від частки годин у розкладі. Якщо за пів року є лише одне заняття з предмета, на нього припаде весь залишок карти. Для рівномірного темпу налаштуй тижневий шаблон.</p><div class="line actions">${db.goalStart ? btn("progress-reset", "Від першого заняття", "plain") : "<span></span>"}<button class="primary">Зберегти</button></div></form>`,
    );
    const f = $("#progressGoal");
    const input = f.elements.start;
    input.oninput = () => preview(input);
    input.oninput();
    f.onsubmit = (ev) => {
      ev.preventDefault();
      set("goalStart", input.value);
      dlg.close();
      render();
    };
  }
  function log() {
    const kinds = {
      topic: "Завершена тема",
      lesson: "Урок A1",
      practice: "Практика",
    };
    const links = report.activity
      .map((e, i) =>
        btn(
          "progress-item",
          `<span><small>${stamp(e.date)} · ${kinds[e.kind]}</small>${esc(e.title)}<small>${esc(e.name)}</small></span>${ic("next")}`,
          "progress-item",
          i,
        ),
      )
      .join("");
    pop(
      "Теми та практика",
      `<p>${rangeLabel(report.period)}</p>${links || '<p class="empty">Тут з’являться завершені теми, практичні завдання й пройдені уроки англійської.</p>'}`,
    );
  }
  function action(a, id) {
    if (a === "progress-open") {
      anchor = null;
      return EnglishUI.leave("progress");
    }
    if (a === "progress-log") return log();
    if (a === "progress-bar")
      return ProgressChart.details(report.bars[+id], rangeLabel);
    if (a === "progress-day") {
      anchor = id;
      mode = "day";
      dlg.close();
    }
    if (a === "progress-item") {
      const e = report.activity[+id];
      if (e.kind === "lesson") return EnglishUI.action("en-result", e.topic);
      return Roadmaps.change(e.id, e.topic);
    }
    if (a === "progress-goal") return configure();
    if (a === "progress-reset") {
      set("goalStart", null);
      dlg.close();
    }
    if (a === "progress-calendar") {
      sel =
        report.period.from <= today() && today() < report.period.until
          ? today()
          : report.period.from;
      return EnglishUI.leave("calendar");
    }
    if (a === "progress-now") anchor = null;
    if (a === "progress-mode") mode = id;
    if (a === "progress-prev" || a === "progress-next") {
      const step = a === "progress-next" ? 1 : -1;
      anchor =
        mode === "day"
          ? add(anchor || today(), step)
          : navigate(anchor || today(), mode, step);
    }
    render();
  }
  function tick() {
    if (!report?.live || !$(".progress-page")) return;
    const value = seconds(report.live.ref);
    // Don't replace a focused button on each timer tick.
    const chart = $("#progressChart");
    const live = report.live;
    if (chart && Math.floor(value / 60) !== Math.floor(live.spent / 60)) {
      live.bar.spent += value - live.spent;
      live.spent = value;
      const focus =
        chart.contains(document.activeElement) &&
        document.activeElement.dataset.id;
      chart.innerHTML = ProgressChart.render(report.bars, mode, rangeLabel);
      if (focus !== false)
        chart
          .querySelector('[data-id="' + focus + '"]')
          ?.focus({ preventScroll: true });
    }
    document
      .querySelectorAll("[data-live-offset]")
      .forEach(
        (n) => (n.textContent = clock(value + Number(n.dataset.liveOffset))),
      );
  }
  return { page, action, tick };
})();
