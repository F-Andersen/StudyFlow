// Keep local calendar arithmetic and reporting independent of the DOM and storage.
const ProgressMetrics = (({ add, monday, navigate }) => {
  const month = (s, n) => navigate(s, "month", n);
  const between = (s, from, until) => s >= from && s < until;
  const pct = (n, total) => (total ? (100 * n) / total : 0);
  const firstResult = (r) => r?.firstResult ?? r;

  // All intervals use an exclusive end. A six-month goal can start mid-month.
  function interval(anchor, mode, start) {
    if (mode === "goal") return { from: start, until: month(start, 6) };
    if (mode === "month") {
      const from = anchor.slice(0, 8) + "01";
      return { from, until: month(from, 1) };
    }
    if (mode === "week")
      return { from: monday(anchor), until: add(monday(anchor), 7) };
    return { from: anchor, until: add(anchor, 1) };
  }
  function buckets(period, mode) {
    const list = [];
    let from = period.from;
    while (from < period.until) {
      const next =
        mode === "goal"
          ? month(period.from, list.length + 1)
          : mode === "month"
            ? add(monday(from), 7)
            : add(from, 1);
      const until = next > period.until ? period.until : next;
      list.push({ from, until, planned: 0, spent: 0 });
      from = until;
    }
    return list;
  }

  // Merely viewing a report must not create a profile change or block guest import.
  function startDate(db, finished, today) {
    if (db.goalStart) return db.goalStart;
    let first = today;
    function include(s) {
      if (s && s < first) first = s;
    }
    for (const group of [db.maps?.marks, db.maps?.practice])
      for (const topics of Object.values(group || {}))
        for (const s of Object.values(topics)) include(s);
    for (const r of Object.values(finished)) include(firstResult(r)?.date);
    // The calendar freezes the dated plan on timer start, time edits and completion.
    for (const key of Object.keys(db)) {
      if (!key.startsWith("d.")) continue;
      const s = key.slice(2);
      if (s >= first) continue;
      for (const e of db[key]) {
        if (e.k === "gym") continue;
        const ref = s + "~" + e.id;
        if (
          db["seconds." + ref] ||
          db.active?.ref === ref ||
          db["done." + s + "." + e.id]
        )
          include(s);
      }
    }
    return first;
  }

  function report({
    db,
    paths,
    lessons,
    finished,
    today,
    anchor,
    mode,
    plan,
    seconds,
    done,
  }) {
    const start = startDate(db, finished, today);
    const goal = interval(start, "goal", start);
    const period = interval(anchor, mode, start);
    const inPeriod = (s) => between(s, period.from, period.until);
    const inGoal = (s) => between(s, goal.from, goal.until);
    const bars = buckets(period, mode);
    const groups = new Map();
    const total = {
      spent: 0,
      planned: 0,
      sessions: 0,
      done: 0,
      gained: 0,
      practice: 0,
      correct: 0,
      exercises: 0,
    };
    const activity = [];
    let live = null;
    const group = (id) => {
      if (!groups.has(id))
        groups.set(id, {
          id,
          spent: 0,
          planned: 0,
          goalMinutes: 0,
          periodMinutes: 0,
          rows: [],
        });
      return groups.get(id);
    };
    // A single JavaScript time budget is shared by the three alternative maps.
    const sources = [
      ...paths,
      { id: "en", k: "en", name: "Англійська A1", topics: lessons },
    ];
    for (const p of sources) group(p.custom ? p.id : p.k);
    function collect(s, bar) {
      for (const e of plan(s)) {
        if (e.k === "gym") continue;
        const id = e.k === "other" && groups.has(e.mapId) ? e.mapId : e.k;
        const g = group(id);
        if (inGoal(s)) {
          g.goalMinutes += e.len;
          if (bar) g.periodMinutes += e.len;
        }
        if (!bar) continue;
        const ref = s + "~" + e.id;
        const spent = seconds(ref);
        if (db.active?.ref === ref) live = { ref, spent, group: g, bar };
        for (const target of [total, g, bar]) {
          target.planned += e.len;
          target.spent += spent;
        }
        total.sessions++;
        if (done(s, e)) total.done++;
      }
    }
    for (const bar of bars)
      for (let s = bar.from; s < bar.until; s = add(s, 1)) collect(s, bar);
    // Avoid iterating over years between a historical report and the current goal.
    for (let s = goal.from; s < goal.until; s = add(s, 1))
      if (!inPeriod(s)) collect(s, null);

    for (const p of sources) {
      const g = group(p.custom ? p.id : p.k);
      const row = {
        id: p.id,
        name: p.name,
        k: p.k,
        count: 0,
        size: p.topics.length,
        gained: 0,
        practice: 0,
        correct: 0,
        exercises: 0,
      };
      let baseline = 0;
      for (const t of p.topics) {
        const english = p.id === "en";
        const result = english && firstResult(finished[t.id]);
        const marked = english ? result?.date : db.maps?.marks?.[p.id]?.[t.id];
        const practice = !english && db.maps?.practice?.[p.id]?.[t.id];
        const event = { id: p.id, name: p.name, topic: t.id, title: t.title };
        if (marked && marked < period.until) row.count++;
        if (marked && marked < goal.from) baseline++;
        if (inPeriod(marked)) {
          row.gained++;
          total.gained++;
          activity.push({
            ...event,
            date: marked,
            kind: english ? "lesson" : "topic",
          });
          if (english) {
            for (const target of [total, row]) {
              target.correct += result.correct || 0;
              target.exercises += result.total || 0;
            }
          }
        }
        if (inPeriod(practice)) {
          row.practice++;
          total.practice++;
          activity.push({ ...event, date: practice, kind: "practice" });
        }
      }
      row.pct = pct(row.count, row.size);
      row.gain = pct(row.gained, row.size);
      row.expected =
        g.goalMinutes && period.from < goal.until && period.until > goal.from
          ? pct(row.size - baseline, row.size) *
            (g.periodMinutes / g.goalMinutes)
          : null;
      g.rows.push(row);
    }
    activity.sort((a, b) => b.date.localeCompare(a.date));
    return {
      goal,
      period,
      bars,
      total,
      groups: [...groups.values()].filter(
        (g) => g.rows.length || g.planned || g.spent,
      ),
      activity,
      live,
    };
  }
  return { interval, report };
})(
  typeof module !== "undefined"
    ? require("../calendar")
    : { add, monday, navigate },
);
if (typeof module !== "undefined") module.exports = ProgressMetrics;
