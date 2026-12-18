import { isDeepStrictEqual as same } from "node:util";
import calendar from "../src/calendar.js";
const { collision } = calendar;
const record = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const asMap = (rows, key = "id") =>
  Object.fromEntries((rows || []).map((row) => [row[key], row]));
const byTime = (a, b) =>
  a.time.localeCompare(b.time) || a.id.localeCompare(b.id);
const overlaps = (items) =>
  items.some((item, i) =>
    items.slice(0, i).some((other) => collision(item, other)),
  );
const uniqueKeys = (...items) => [
  ...new Set(items.flatMap((item) => Object.keys(item ?? {}))),
];

// The same weekly slot ID can mean different subjects on independently set up devices.
// Preserve references when assigning the incoming dated slot a separate ID.
function separateSlots(base, left, right) {
  for (const [key, list] of Object.entries(right)) {
    if (!key.startsWith("d.") || !left[key]) continue;
    const date = key.slice(2);
    for (const event of list) {
      const id = event.id;
      if (
        base[key]?.some((e) => e.id === id) ||
        !left[key].some((e) => e.id === id && e.k !== event.k)
      )
        continue;
      let next = id + "-" + event.k;
      while ([...list, ...left[key]].some((e) => e.id === next)) next += "-2";
      event.id = next;
      const prior = date + "~" + id;
      const updated = date + "~" + next;
      if (right.active?.ref === prior) right.active.ref = updated;
      for (const prefix of [
        "done." + date + ".",
        "note." + date + "~",
        "seconds." + date + "~",
        "studied." + date + "~",
      ]) {
        if (Object.hasOwn(right, prefix + id)) {
          right[prefix + next] = right[prefix + id];
          delete right[prefix + id];
        }
      }
    }
  }
}

// Compare each field to the last mutually accepted snapshot. Absence is a deletion.
export function mergeProgress(base, local, remote, prefer = null) {
  const incoming = structuredClone(remote);
  separateSlots(base.calendar, local.calendar, incoming.calendar);
  const conflicts = [];
  function conflict(path, a, b) {
    conflicts.push({ path, local: a ?? null, remote: b ?? null });
    return prefer === "remote" ? b : a;
  }
  function fields(path, prior, a, b, merge = visit) {
    const result = [];
    for (const key of uniqueKeys(prior, a, b)) {
      const get = (obj) =>
        obj && Object.hasOwn(obj, key) ? obj[key] : undefined;
      const value = merge([...path, key], get(prior), get(a), get(b));
      if (value !== undefined) result.push([key, value]);
    }
    return Object.fromEntries(result);
  }
  function visit(path, prior, a, b) {
    if (same(a, b) || same(b, prior)) return a;
    if (same(a, prior)) return b;
    const key = path.at(-1) || "";
    const location = path.join("/");
    if (
      location === "calendar/active" ||
      /^english\/(attempts|finished|ratings)\/[^/]+$/.test(location)
    )
      return conflict(path, a, b);
    if (Array.isArray(a) && Array.isArray(b)) {
      if (location === "calendar/maps/custom") {
        return Object.values(fields(path, asMap(prior), asMap(a), asMap(b)));
      }
      if (/^calendar\/rules\.\d$/.test(location)) {
        return Object.values(
          fields(
            path,
            asMap(prior, "from"),
            asMap(a, "from"),
            asMap(b, "from"),
          ),
        ).sort((x, y) => x.from.localeCompare(y.from));
      }
      if (/^calendar\/[dw]\./.test(location) || key === "slots") {
        const items = Object.values(
          fields(path, asMap(prior), asMap(a), asMap(b), (p, old, x, y) => {
            if (same(x, y) || same(y, old)) return x;
            if (same(x, old)) return y;
            return conflict(p, x, y);
          }),
        ).sort(byTime);
        if (overlaps(items)) return conflict(path, a, b);
        return items;
      }
    }
    if (record(a) && record(b) && (prior === undefined || record(prior)))
      return fields(path, prior, a, b);
    if (
      /^calendar\/maps\/(marks|practice)\//.test(location) &&
      typeof a === "string" &&
      typeof b === "string"
    )
      return a < b ? a : b;
    return conflict(path, a, b);
  }
  const progress = visit([], base, local, incoming);
  return { progress, conflicts };
}
