const pad = (x) => String(x).padStart(2, "0"),
  range = (n) => Array.from({ length: n }, (_, i) => i),
  uid = () => Math.random().toString(36).slice(2, 11);
const day = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-"),
  today = () => day(new Date()),
  date = (s) => new Date(s + "T12:00:00"),
  week = (s) => (date(s).getDay() + 6) % 7;
function add(s, n) {
  let d = date(s);
  d.setDate(d.getDate() + n);
  return day(d);
}
const monday = (s) => add(s, -week(s)),
  longDay = (s) =>
    date(s).toLocaleDateString("uk-UA", { day: "numeric", month: "long" }),
  dnames = "Понеділок Вівторок Середа Четвер П’ятниця Субота Неділя".split(" "),
  months =
    "Січень Лютий Березень Квітень Травень Червень Липень Серпень Вересень Жовтень Листопад Грудень".split(
      " ",
    );
const fmt = (n) =>
    n >= 60
      ? Math.floor(n / 60) + " год" + (n % 60 ? " " + (n % 60) + " хв" : "")
      : n + " хв",
  min = (s) => +s.slice(0, 2) * 60 + +s.slice(3),
  hm = (n) => pad(Math.floor(n / 60) % 24) + ":" + pad(n % 60),
  end = (e) => hm(min(e.time) + e.len);
const shortdays = "Пн Вт Ср Чт Пт Сб Нд".split(" ");
const tracks = {
  js: "JavaScript",
  py: "Python",
  ai: "Нейромережі",
  en: "Англійська",
  gym: "Спортзал",
  other: "Інше",
};
const defaults = [
  "js,10:00,150 gym,17:00,60 en,20:00,25",
  "py,10:00,120 ai,14:00,60 en,20:00,25",
  "js,11:00,120 en,20:00,25",
  "py,10:00,120 gym,17:00,60 en,20:00,25",
  "js,10:00,120 ai,14:00,90 en,20:00,25",
  "py,11:00,90 js,14:00,60",
  "",
].map((s, i) =>
  s
    ? s.split(" ").map((r, j) => {
        let [k, time, m] = r.split(",");
        return { id: "w" + i + j, k, time, len: +m, title: "" };
      })
    : [],
);
function visibleDays(selected, mode) {
  const first = selected.slice(0, 8) + "01",
    d = date(selected);
  const monthDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const isMonth = mode === "month";
  const start = monday(isMonth ? first : selected);
  const count = isMonth ? Math.ceil((week(first) + monthDays) / 7) * 7 : 7;
  return range(count).map((i) => add(start, i));
}
function navigate(selected, mode, dir) {
  if (mode === "week") return add(selected, dir * 7);
  const d = date(selected),
    original = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + dir);
  d.setDate(
    Math.min(
      original,
      new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
    ),
  );
  return day(d);
}
function totalMinutes(list) {
  return list.reduce((n, e) => n + e.len, 0);
}
function collision(a, b) {
  return min(a.time) < min(b.time) + b.len && min(b.time) < min(a.time) + a.len;
}
function validate(entry, others) {
  if (
    !Object.hasOwn(tracks, entry.k) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time) ||
    !Number.isInteger(entry.len) ||
    entry.len < 5 ||
    entry.len > 600
  )
    return "Вкажи час і тривалість від 5 до 600 хвилин.";
  if (min(entry.time) + entry.len > 1440)
    return "Заняття має завершитися до опівночі.";
  const match = others.find((r) => collision(entry, r));
  return match
    ? "Час зайнятий з " +
        match.time +
        " до " +
        end(match) +
        ". Обери інший проміжок."
    : "";
}
if (typeof module !== "undefined")
  module.exports = {
    day,
    add,
    monday,
    week,
    visibleDays,
    navigate,
    totalMinutes,
    defaults,
    validate,
    collision,
    end,
  };
