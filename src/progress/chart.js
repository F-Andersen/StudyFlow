// All bars have one scale, in seconds. The table and chart read the same report.
const ProgressChart = (() => {
  function scale(bars) {
    const max = Math.max(...bars.map((b) => Math.max(b.spent, b.planned * 60)));
    const step =
      [
        300, 600, 900, 1800, 3600, 7200, 10800, 18000, 36000, 72000, 180000,
      ].find((n) => n * 4 >= max) ?? Math.ceil(max / 14400) * 3600;
    return step * 4;
  }
  function label(b, mode) {
    if (mode === "week") return shortdays[week(b.from)];
    if (mode === "goal") return b.from.slice(-2) + "." + b.from.slice(5, 7);
    const first = +b.from.slice(-2),
      last = +add(b.until, -1).slice(-2);
    return first === last ? first : first + "–" + last;
  }
  function caption(b, rangeLabel) {
    return (
      rangeLabel(b) +
      " · " +
      clock(b.spent) +
      " із " +
      fmt(b.planned) +
      " · Деталі"
    );
  }
  const height = (n, max) => (n ? Math.max(1, (100 * n) / max) + "%" : "0%");
  function render(bars, mode, rangeLabel) {
    const max = scale(bars);
    if (mode === "day") {
      const b = bars[0];
      const line = (name, value, kind) =>
        `<div><span>${name}</span><span class="time-rail"><i class="${kind}" style="width:${height(value, max)}"></i></span></div>`;
      return `<div class="daily-bars">${line("План", b.planned * 60, "budget")}${line("Факт", b.spent, "recorded")}${btn("progress-calendar", ic("cal", 16) + "До календаря", "plain")}</div>`;
    }
    const grid = [4, 3, 2, 1, 0]
      .map(
        (n) =>
          `<span style="top:${(4 - n) * 25}%"><small>${n ? fmt((max * n) / 240) : "0"}</small></span>`,
      )
      .join("");
    const columns = bars
      .map((b, i) => {
        const current = b.from <= today() && today() < b.until;
        return btn(
          "progress-bar",
          `<span class="time-columns"><i class="budget" style="height:${height(b.planned * 60, max)}"></i><i class="recorded" style="height:${height(b.spent, max)}"></i></span>
       <span class="axis-name">${label(b, mode)}</span><span class="bar-value" aria-hidden="true">${clock(b.spent)} / ${fmt(b.planned)}</span>`,
          "time-bar" + (current ? " present" : ""),
          i,
          caption(b, rangeLabel),
        );
      })
      .join("");
    return `<div class="study-chart"><div class="chart-grid" aria-hidden="true">${grid}</div>${columns}</div>`;
  }
  function details(bar, rangeLabel) {
    const list = [];
    for (let s = bar.from; s < bar.until; s = add(s, 1)) {
      const events = plan(s).filter((e) => e.k !== "gym");
      if (events.length || (s === bar.from && add(s, 1) === bar.until)) {
        const spent = events.reduce(
          (sum, e) => sum + seconds(s + "~" + e.id),
          0,
        );
        list.push(
          btn(
            "progress-day",
            `<span>${shortdays[week(s)]}, ${longDay(s)}</span><b>${clock(spent)}<small>План · ${fmt(totalMinutes(events))}</small></b>${ic("next", 16)}`,
            "chart-day",
            s,
          ),
        );
      }
    }
    pop(
      "Час навчання",
      `<p>${rangeLabel(bar)}</p>${list.join("") || "Навчальних занять не заплановано."}`,
    );
  }
  return { render, details };
})();
